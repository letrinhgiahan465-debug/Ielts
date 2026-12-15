import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ADMIN_URL, as, asService, createTestDb, createUser, type TestDb } from "../../progress/db/harness";

const suite = ADMIN_URL ? describe : describe.skip;

suite("vocabulary and spaced repetition (real PostgreSQL, Supabase roles)", () => {
  let db: TestDb;
  beforeAll(async () => {
    db = await createTestDb();
  }, 60_000);
  afterAll(async () => {
    await db?.drop();
  });

  const learner = <T>(u: string, fn: Parameters<typeof as<T>>[3]) => as(db.pool, "authenticated", u, fn);
  const dayStart = () => new Date(Date.now() - 3600_000).toISOString();
  const queue = (u: string) =>
    learner(u, async (c) => (await c.query("select * from public.get_review_queue($1, $2, $3)",
      [dayStart(), new Date(Date.now() + 86_400_000).toISOString(), new Date(Date.now() + 1200_000).toISOString()])).rows);

  it("publishes four topics of twelve words", async () => {
    const u = await createUser(db.pool);
    const topics = await learner(u, async (c) => (await c.query("select key, words, queued from public.vocabulary_topic_list()")).rows);
    expect(topics).toHaveLength(4);
    expect(topics.every((t) => t.words === 12 && t.queued === 0)).toBe(true);
  });

  it("adds a topic to the learner's queue once and serves at most 10 new words a day", async () => {
    const u = await createUser(db.pool);
    const added = await learner(u, async (c) => (await c.query("select public.add_topic_to_review('describing-trends') as n")).rows[0].n);
    expect(added).toBe(12);
    const again = await learner(u, async (c) => (await c.query("select public.add_topic_to_review('describing-trends') as n")).rows[0].n);
    expect(again).toBe(0);
    const rows = await queue(u);
    expect(rows).toHaveLength(10);
    expect(rows[0]).toMatchObject({ queue: "new", headword: "fluctuate", ipa: "/ˈflʌktʃueɪt/" });
  });

  it("lets only the server record a review, and records XP and history", async () => {
    const u = await createUser(db.pool);
    await learner(u, (c) => c.query("select public.add_topic_to_review('environment')"));
    const [first] = await queue(u);
    const args = [u, randomUUID(), first.vocabulary_id, 0, 3, "learning", 2.3, 5.1, new Date(Date.now() + 600_000).toISOString(), 1, 0, 0, 0, null, 1500, 3000, new Date().toISOString(), new Date().toISOString().slice(0, 10)];
    const sql = "select public.record_review($1,$2,$3,$4,$5::smallint,$6::public.srs_card_state,$7,$8,$9,$10::smallint,$11,$12,$13,$14,$15,$16,$17,$18) as r";
    await expect(learner(u, (c) => c.query(sql, args))).rejects.toThrow(/permission denied/);
    await expect(learner(u, (c) => c.query("update public.vocabulary_reviews set stability = 99"))).rejects.toThrow(/permission denied/);
    const r = await asService(db.pool)(async (c) => (await c.query(sql, args)).rows[0].r);
    expect(r).toMatchObject({ status: "recorded", state: "learning", mastery: "learning" });
    const dup = await asService(db.pool)(async (c) => (await c.query(sql, args)).rows[0].r);
    expect(dup.status).toBe("duplicate");
    const events = await db.pool.query("select count(*)::int n from public.learning_events where user_id = $1 and event_type = 'vocab_reviewed'", [u]);
    expect(events.rows[0].n).toBe(1);
    const words = await learner(u, async (c) => (await c.query("select mastery from public.vocabulary_topic_words('environment') where id = $1", [first.vocabulary_id])).rows);
    expect(words[0].mastery).toBe("learning");
  });

  it("keeps each learner's queue private", async () => {
    const a = await createUser(db.pool);
    const b = await createUser(db.pool);
    await learner(a, (c) => c.query("select public.add_topic_to_review('education')"));
    const seen = await learner(b, async (c) => (await c.query("select * from public.vocabulary_reviews")).rows);
    expect(seen).toEqual([]);
    await expect(as(db.pool, "anon", null, (c) => c.query("select * from public.vocabulary_topic_list()"))).rejects.toThrow(/permission denied/);
  });
});
