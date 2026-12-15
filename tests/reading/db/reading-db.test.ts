import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { attemptResultSchema, testGetSchema } from "@/domain/reading/schema";
import { pencilPassage } from "@/content/reading/pencil";

import { ADMIN_URL, as, createTestDb, createUser, type TestDb } from "../../progress/db/harness";

const suite = ADMIN_URL ? describe : describe.skip;
const SLUG = pencilPassage.slug;

suite("reading database (real PostgreSQL, Supabase roles)", () => {
  let db: TestDb;

  beforeAll(async () => {
    db = await createTestDb();
  }, 60_000);

  afterAll(async () => {
    await db?.drop();
  });

  const learner = <T>(userId: string, fn: Parameters<typeof as<T>>[3]) => as(db.pool, "authenticated", userId, fn);
  const rpc = async (userId: string, sql: string, params: unknown[] = []) =>
    learner(userId, async (c) => (await c.query(sql, params)).rows[0]);
  const start = async (u: string) => (await rpc(u, "select public.reading_attempt_start($1) as id", [SLUG])).id as string;
  const save = (u: string, attempt: string, q: string, r: string) =>
    rpc(u, "select public.reading_answer_save($1, $2, $3)", [attempt, q, r]);
  const finish = (u: string, attempt: string) => rpc(u, "select public.reading_attempt_finish($1)", [attempt]);
  const result = async (u: string, attempt: string) =>
    (await rpc(u, "select public.reading_attempt_result($1) as r", [attempt])).r;

  it("publishes the authored passage through the content migration", async () => {
    const { rows } = await db.pool.query("select status, source_type, jsonb_array_length(body -> 'groups') as groups from public.reading_tests where slug = $1", [SLUG]);
    expect(rows).toEqual([{ status: "published", source_type: "original", groups: 4 }]);
  });

  it("never lets a learner read the answer key", async () => {
    const u = await createUser(db.pool);
    await expect(learner(u, (c) => c.query("select answer_key from public.reading_tests"))).rejects.toThrow(/permission denied/);
    // Without a staff role, direct reads of the table return nothing.
    const direct = await learner(u, (c) => c.query("select slug from public.reading_tests"));
    expect(direct.rows).toEqual([]);
    const got = (await rpc(u, "select public.reading_test_get($1) as g", [SLUG])).g;
    expect(JSON.stringify(got)).not.toContain("explanation");
    expect(JSON.stringify(got)).not.toContain("accept");
    expect(testGetSchema.parse(got).attempt).toBeNull();
  });

  it("scores on the server, stores a band estimate and pays XP once", async () => {
    const u = await createUser(db.pool);
    const id = await start(u);
    expect(await start(u)).toBe(id); // resuming returns the open attempt
    // 10 of 13 right: q1-q4, q5-q8 right, q9 wrong, q10 right, q11 wrong, q12 right (case and spaces), q13 wrong (over limit).
    const answers: Record<string, string> = {
      q1: "i", q2: "II", q3: "iii", q4: "iv", q5: "FALSE", q6: "TRUE", q7: "NOT GIVEN", q8: "FALSE",
      q9: "TRUE", q10: "B", q11: "A", q12: "  Kiln. ", q13: "the sheep flock",
    };
    for (const [q, r] of Object.entries(answers)) await save(u, id, q, r);
    await save(u, id, "q13", "the sheep flock"); // saving again overwrites
    const before = await result(u, id);
    expect(before).toBeNull(); // no review until finished

    const open = testGetSchema.parse((await rpc(u, "select public.reading_test_get($1) as g", [SLUG])).g);
    expect(open.attempt?.answers.q12).toBe("Kiln.");

    await finish(u, id);
    await finish(u, id); // idempotent
    const r = attemptResultSchema.parse(await result(u, id));
    expect(r.attempt.raw_score).toBe(10);
    expect(r.attempt.question_count).toBe(13);
    expect(r.attempt.band_estimate).toBe(7); // 10/13 scaled to 31/40
    expect(r.attempt.breakdown).toEqual({
      matching: { correct: 4, total: 4 }, tfng: { correct: 4, total: 5 }, mcq: { correct: 1, total: 2 }, completion: { correct: 1, total: 2 },
    });
    expect(r.review.q13).toMatchObject({ correct: false, accept: ["sheep"] });
    expect(r.review.q12?.correct).toBe(true);
    expect(r.attempt.xp_awarded).toBe(5 + Math.round(5 * (10 / 13)));

    const events = await db.pool.query(
      "select event_type, count(*)::int as n from public.learning_events where user_id = $1 group by 1 order by 1", [u]);
    expect(events.rows).toEqual([{ event_type: "exercise_answered", n: 13 }, { event_type: "reading_completed", n: 1 }]);
    const xp = await db.pool.query("select coalesce(sum(amount), 0)::int as s from public.xp_ledger where user_id = $1 and reason = 'skill_practice'", [u]);
    expect(xp.rows[0].s).toBe(r.attempt.xp_awarded);

    await expect(save(u, id, "q1", "ii")).rejects.toThrow(/already finished/);
    // A second attempt on the same day earns no extra section XP.
    const second = await start(u);
    expect(second).not.toBe(id);
    await finish(u, second);
    expect(attemptResultSchema.parse(await result(u, second)).attempt).toMatchObject({ raw_score: 0, band_estimate: 0, xp_awarded: 0 });
  });

  it("keeps learners out of each other's attempts", async () => {
    const owner = await createUser(db.pool);
    const other = await createUser(db.pool);
    const id = await start(owner);
    await save(owner, id, "q1", "i");
    await expect(save(other, id, "q1", "ii")).rejects.toThrow(/not found/);
    await expect(finish(other, id)).rejects.toThrow(/not found/);
    const seen = await learner(other, (c) => c.query("select * from public.reading_answers"));
    expect(seen.rows).toEqual([]);
    await expect(learner(owner, (c) => c.query("update public.reading_answers set is_correct = true"))).rejects.toThrow(/permission denied/);
    await expect(learner(owner, (c) => c.query("update public.reading_attempts set raw_score = 13"))).rejects.toThrow(/permission denied/);
  });

  it("enforces the timer and finishes an expired attempt as time up", async () => {
    const u = await createUser(db.pool);
    const id = await start(u);
    await save(u, id, "q6", "true");
    await db.pool.query("update public.reading_attempts set started_at = now() - interval '30 minutes', deadline_at = now() - interval '5 minutes' where id = $1", [id]);
    await expect(save(u, id, "q1", "i")).rejects.toThrow(/Time is up/);
    const got = testGetSchema.parse((await rpc(u, "select public.reading_test_get($1) as g", [SLUG])).g);
    expect(got.attempt).toBeNull();
    const r = attemptResultSchema.parse(await result(u, id));
    expect(r.attempt).toMatchObject({ finish_reason: "time_up", raw_score: 1 });
  });

  it("rejects unknown questions and anonymous callers", async () => {
    const u = await createUser(db.pool);
    const id = await start(u);
    await expect(save(u, id, "q99", "x")).rejects.toThrow(/Unknown question/);
    await expect(as(db.pool, "anon", null, (c) => c.query("select * from public.reading_test_list()"))).rejects.toThrow(/permission denied/);
    await expect(as(db.pool, "authenticated", u, (c) => c.query("select public.reading_finish_internal($1, 'submitted')", [id]))).rejects.toThrow(/permission denied/);
  });

  it("lists published tests with the learner's best result", async () => {
    const u = await createUser(db.pool);
    const id = await start(u);
    await save(u, id, "q1", "i");
    let list = (await learner(u, (c) => c.query("select * from public.reading_test_list()"))).rows;
    expect(list[0]).toMatchObject({ slug: SLUG, question_count: 13, attempts: 0, open_attempt: true });
    await finish(u, id);
    list = (await learner(u, (c) => c.query("select * from public.reading_test_list()"))).rows;
    expect(list[0]).toMatchObject({ attempts: 1, best_raw: 1, open_attempt: false });
  });

  it("converts raw scores to band estimates", async () => {
    const band = async (raw: number, total: number) =>
      Number((await db.pool.query("select public.ielts_reading_band($1, $2) as b", [raw, total])).rows[0].b);
    expect(await band(40, 40)).toBe(9);
    expect(await band(35, 40)).toBe(8);
    expect(await band(30, 40)).toBe(7);
    expect(await band(23, 40)).toBe(6);
    expect(await band(15, 40)).toBe(5);
    expect(await band(13, 13)).toBe(9);
    expect(await band(0, 13)).toBe(0);
  });

  it("refuses content whose answer key does not match its questions", async () => {
    const body = JSON.stringify(pencilPassage.body);
    const key = JSON.parse(JSON.stringify(pencilPassage.answerKey));
    key.q10.accept = ["E"];
    await expect(db.pool.query(
      "insert into public.reading_tests (slug, title, duration_seconds, body, answer_key) values ('bad-test', 'Bad', 600, $1, $2)",
      [body, JSON.stringify(key)])).rejects.toThrow(/valid answer/);
    delete key.q10;
    await expect(db.pool.query(
      "insert into public.reading_tests (slug, title, duration_seconds, body, answer_key) values ('bad-test', 'Bad', 600, $1, $2)",
      [body, JSON.stringify(key)])).rejects.toThrow(/valid answer/);
  });
});
