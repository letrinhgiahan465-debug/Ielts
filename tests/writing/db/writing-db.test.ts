import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ADMIN_URL, as, asService, createTestDb, createUser, type TestDb } from "../../progress/db/harness";

const suite = ADMIN_URL ? describe : describe.skip;
const T2 = "t2-private-cars";
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");

suite("writing database (real PostgreSQL, Supabase roles)", () => {
  let db: TestDb;

  beforeAll(async () => {
    db = await createTestDb();
  }, 60_000);

  afterAll(async () => {
    await db?.drop();
  });

  const learner = <T>(u: string, fn: Parameters<typeof as<T>>[3]) => as(db.pool, "authenticated", u, fn);
  const submit = async (u: string, essay: string, slug = T2) =>
    (await learner(u, (c) => c.query("select public.writing_submit($1, $2) as id", [slug, essay]))).rows[0].id as string;
  const feedback = (id: string, bands: [number, number, number, number]) =>
    asService(db.pool)((c) => c.query("select public.writing_record_feedback($1, '{}'::jsonb, $2, $3, $4, $5, 'test') as r", [id, ...bands]));

  it("publishes five original prompts", async () => {
    const list = await learner(await createUser(db.pool), (c) => c.query("select slug, task from public.writing_prompt_list()"));
    expect(list.rows).toHaveLength(5);
  });

  it("rejects essays that are too short, and unknown prompts", async () => {
    const u = await createUser(db.pool);
    await expect(submit(u, words(20))).rejects.toThrow(/essay_too_short/);
    await expect(submit(u, words(300), "no-such-prompt")).rejects.toThrow(/prompt_not_found/);
  });

  it("only the server can record feedback; it computes the band and pays XP once", async () => {
    const u = await createUser(db.pool);
    const id = await submit(u, words(260));
    await expect(learner(u, (c) => c.query("select public.writing_record_feedback($1, '{}'::jsonb, 9, 9, 9, 9, 'x')", [id]))).rejects.toThrow(/permission denied/);
    await expect(learner(u, (c) => c.query("update public.writing_submissions set band_overall = 9 where id = $1", [id]))).rejects.toThrow(/permission denied/);
    await expect(submit(u, words(260))).rejects.toThrow(/submission_in_progress/);

    const r = (await feedback(id, [7, 7, 6, 6])).rows[0].r;
    expect(r).toMatchObject({ status: "scored", band_overall: 6.5, xp_awarded: 15 });
    const again = (await feedback(id, [9, 9, 9, 9])).rows[0].r;
    expect(again).toMatchObject({ status: "scored", band_overall: 6.5, xp_awarded: 15 });

    const own = await learner(u, (c) => c.query("select status, band_overall::float from public.writing_submissions"));
    expect(own.rows).toEqual([{ status: "scored", band_overall: 6.5 }]);
    const other = await learner(await createUser(db.pool), (c) => c.query("select id from public.writing_submissions"));
    expect(other.rows).toEqual([]);
  });

  it("gives no XP below the task minimum, and caps submissions at six a day", async () => {
    const u = await createUser(db.pool);
    const short = await submit(u, words(120));
    expect((await feedback(short, [5, 5, 5, 5])).rows[0].r.xp_awarded).toBe(0);
    for (let i = 0; i < 5; i += 1) await feedback(await submit(u, words(260)), [6, 6, 6, 6]);
    await expect(submit(u, words(260))).rejects.toThrow(/daily_limit/);
    const left = await learner(u, (c) => c.query("select public.writing_quota_left() as n"));
    expect(left.rows[0].n).toBe(0);
  });

  it("marks failed submissions and does not count them against the quota", async () => {
    const u = await createUser(db.pool);
    const id = await submit(u, words(260));
    await asService(db.pool)((c) => c.query("select public.writing_mark_failed($1, 'boom')", [id]));
    const left = await learner(u, (c) => c.query("select public.writing_quota_left() as n"));
    expect(left.rows[0].n).toBe(6);
    await submit(u, words(260)); // no longer blocked by the pending one
  });
});
