import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { parseProgressSnapshot } from "@/domain/progress/snapshot";
import { toLocalDate } from "@/domain/progress/time";

import { ADMIN_URL, as, asService, createTestDb, createUser, recordEvent, type TestDb } from "./harness";

const suite = ADMIN_URL ? describe : describe.skip;

suite("progress database (real PostgreSQL, Supabase roles)", () => {
  let db: TestDb;
  let service: ReturnType<typeof asService>;

  beforeAll(async () => {
    db = await createTestDb();
    service = asService(db.pool);
  }, 60_000);

  afterAll(async () => {
    await db?.drop();
  });

  const xpOf = async (userId: string) =>
    Number((await db.pool.query("select coalesce(sum(amount),0) as s from public.xp_ledger where user_id = $1", [userId])).rows[0].s);

  // ------------------------------------------------------------------------
  describe("recording events and local dates", () => {
    it("stores the learner's local date using their profile timezone", async () => {
      const bkk = await createUser(db.pool, "Asia/Bangkok");
      const ny = await createUser(db.pool, "America/New_York");
      const at = new Date(Date.now() - 3600_000).toISOString();
      await service((c) => recordEvent(c, bkk, { type: "vocab_reviewed", key: "k1", skill: "vocabulary", sourceId: "w1", isCorrect: true, occurredAt: at }));
      await service((c) => recordEvent(c, ny, { type: "vocab_reviewed", key: "k1", skill: "vocabulary", sourceId: "w1", isCorrect: true, occurredAt: at }));
      const row = async (u: string) => (await db.pool.query("select local_date::text, time_zone from public.learning_events where user_id = $1", [u])).rows[0];
      expect(await row(bkk)).toEqual({ local_date: toLocalDate(at, "Asia/Bangkok"), time_zone: "Asia/Bangkok" });
      expect(await row(ny)).toEqual({ local_date: toLocalDate(at, "America/New_York"), time_zone: "America/New_York" });
    });

    it("falls back to Asia/Ho_Chi_Minh for a missing profile or invalid timezone", async () => {
      const noProfile = await createUser(db.pool, null);
      const badTz = await createUser(db.pool, "Mars/Olympus");
      for (const u of [noProfile, badTz]) {
        await service((c) => recordEvent(c, u, { type: "listening_completed", key: "x", sourceId: "l1" }));
        const { rows } = await db.pool.query("select time_zone from public.learning_events where user_id = $1", [u]);
        expect(rows[0].time_zone).toBe("Asia/Ho_Chi_Minh");
      }
    });

    it("clamps duration per event type and future timestamps to now", async () => {
      const u = await createUser(db.pool);
      const future = new Date(Date.now() + 86_400_000).toISOString();
      await service((c) => recordEvent(c, u, { type: "exercise_answered", key: "a", skill: "grammar", sourceId: "e1", isCorrect: true, duration: 99_999, occurredAt: future }));
      const { rows } = await db.pool.query("select duration_seconds, occurred_at <= now() as not_future from public.learning_events where user_id = $1", [u]);
      expect(rows[0]).toEqual({ duration_seconds: 300, not_future: true });
    });

    it("rejects events older than the 7-day offline window", async () => {
      const u = await createUser(db.pool);
      const old = new Date(Date.now() - 8 * 86_400_000).toISOString();
      await expect(service((c) => recordEvent(c, u, { type: "reading_completed", key: "old", sourceId: "r", occurredAt: old }))).rejects.toThrow(/older than 7 days/);
    });

    it("rejects a score or correctness on speaking and writing submissions", async () => {
      const u = await createUser(db.pool);
      await expect(service((c) => recordEvent(c, u, { type: "speaking_attempt", key: "s", skill: "speaking", sourceId: "p", isCorrect: true, duration: 5 }))).rejects.toThrow(/speaking_ungraded/);
      await expect(service((c) => recordEvent(c, u, { type: "writing_submitted", key: "w", skill: "writing", sourceId: "c", score: 1 }))).rejects.toThrow(/writing_ungraded/);
      await expect(service((c) => recordEvent(c, u, { type: "lesson_completed", key: "l", sourceId: "x" }))).rejects.toThrow(/event_type/);
    });

    it("rejects unknown event types and skills", async () => {
      const u = await createUser(db.pool);
      await expect(service((c) => recordEvent(c, u, { type: "xp_granted", key: "z" }))).rejects.toThrow(/event_type/);
      await expect(service((c) => recordEvent(c, u, { type: "exercise_answered", key: "z", skill: "magic" }))).rejects.toThrow(/skill/);
    });
  });

  // ------------------------------------------------------------------------
  describe("XP rules and duplicate prevention", () => {
    it("records an event only once per idempotency key and pays once", async () => {
      const u = await createUser(db.pool);
      const e = { type: "listening_completed", key: "listening_completed:attempt-1", sourceId: "set-1:listening", score: 0.8 };
      const first = await service((c) => recordEvent(c, u, e));
      const second = await service((c) => recordEvent(c, u, e));
      // 5 + 5 * 0.8 = 9
      expect(first).toMatchObject({ inserted: true, xp_awarded: 9 });
      expect(second).toEqual({ event_id: first.event_id, inserted: false, xp_awarded: 0 });
      expect(await xpOf(u)).toBe(9);
    });

    it("pays a section once per local day however many attempts, and ignores the XP hint", async () => {
      const u = await createUser(db.pool);
      const a = await service((c) => recordEvent(c, u, { type: "reading_completed", key: "a1", sourceId: "set-9:reading", score: 1, xpHint: 5000 }));
      const retry = await service((c) => recordEvent(c, u, { type: "reading_completed", key: "a2", sourceId: "set-9:reading", score: 1 }));
      expect([a.xp_awarded, retry.xp_awarded]).toEqual([10, 0]);
      expect(await xpOf(u)).toBe(10);
    });

    it("pays a writing task once per prompt per day and caps writing XP per day", async () => {
      const u = await createUser(db.pool);
      const r = [];
      for (const [key, prompt] of [["w1", "p1"], ["w2", "p1"], ["w3", "p2"], ["w4", "p3"], ["w5", "p4"], ["w6", "p5"]] as const) {
        r.push((await service((c) => recordEvent(c, u, { type: "writing_submitted", key, skill: "writing", sourceId: prompt, duration: 2400 }))).xp_awarded);
      }
      expect(r).toEqual([15, 0, 15, 15, 15, 0]);
    });

    it("pays standalone exercises once per exercise and answers inside a timed section through the section only", async () => {
      const u = await createUser(db.pool);
      const inLesson = await service((c) => recordEvent(c, u, { type: "exercise_answered", key: "x1", skill: "grammar", sourceId: "ex-1", isCorrect: true, metadata: { attempt_id: "a1" } }));
      const wrong = await service((c) => recordEvent(c, u, { type: "exercise_answered", key: "x2", skill: "grammar", sourceId: "ex-2", isCorrect: false }));
      const right = await service((c) => recordEvent(c, u, { type: "exercise_answered", key: "x3", skill: "grammar", sourceId: "ex-2", isCorrect: true }));
      const again = await service((c) => recordEvent(c, u, { type: "exercise_answered", key: "x4", skill: "grammar", sourceId: "ex-2", isCorrect: true }));
      expect([inLesson.xp_awarded, wrong.xp_awarded, right.xp_awarded, again.xp_awarded]).toEqual([0, 0, 2, 0]);
    });

    it("pays a vocabulary review at most once per word per local day", async () => {
      const u = await createUser(db.pool);
      const a = await service((c) => recordEvent(c, u, { type: "vocab_reviewed", key: "r1", skill: "vocabulary", sourceId: "w-1", isCorrect: false }));
      const b = await service((c) => recordEvent(c, u, { type: "vocab_reviewed", key: "r2", skill: "vocabulary", sourceId: "w-1", isCorrect: true }));
      const other = await service((c) => recordEvent(c, u, { type: "vocab_reviewed", key: "r3", skill: "vocabulary", sourceId: "w-2", isCorrect: true }));
      expect([a.xp_awarded, b.xp_awarded, other.xp_awarded]).toEqual([1, 0, 2]);
    });

    it("rewards speaking effort only for real recordings and caps it per day", async () => {
      const u = await createUser(db.pool);
      const tooShort = await service((c) => recordEvent(c, u, { type: "speaking_attempt", key: "s0", skill: "speaking", sourceId: "p0", duration: 9 }));
      expect(tooShort.xp_awarded).toBe(0);
      for (let i = 1; i <= 30; i++) {
        await service((c) => recordEvent(c, u, { type: "speaking_attempt", key: `s${i}`, skill: "speaking", sourceId: `p${i}`, duration: 12 }));
      }
      expect(await xpOf(u)).toBe(40);
    });

    it("keeps the daily cap under concurrent requests", async () => {
      const u = await createUser(db.pool);
      await Promise.all(
        Array.from({ length: 40 }, (_, i) =>
          service((c) => recordEvent(c, u, { type: "speaking_attempt", key: `c${i}`, skill: "speaking", sourceId: `cp${i}`, duration: 12 })),
        ),
      );
      expect(await xpOf(u)).toBe(40);
    });

    it("pays exactly once when the same event is submitted concurrently", async () => {
      const u = await createUser(db.pool);
      const results = await Promise.all(
        Array.from({ length: 10 }, () =>
          service((c) => recordEvent(c, u, { type: "exam_completed", key: "dup", sourceId: "mock-x", score: 0 })),
        ),
      );
      expect(results.filter((r) => r.inserted)).toHaveLength(1);
      expect(await xpOf(u)).toBe(20);
    });
  });

  // ------------------------------------------------------------------------
  describe("quests and achievements", () => {
    it("keeps the first quest assignment of the day and pays a quest once", async () => {
      const u = await createUser(db.pool);
      const q1 = [{ code: "earn_xp", params: { target: 30 }, xp_reward: 10 }];
      const q2 = [{ code: "review_vocab", params: { target: 5 }, xp_reward: 10 }];
      await service((c) => c.query("select * from public.assign_daily_quests($1, '2026-12-09', $2)", [u, JSON.stringify(q1)]));
      const { rows } = await service((c) => c.query("select quest_code from public.assign_daily_quests($1, '2026-12-09', $2)", [u, JSON.stringify(q2)]));
      expect(rows.map((r) => r.quest_code)).toEqual(["earn_xp"]);

      const complete = () => service((c) => c.query("select * from public.complete_daily_quest($1, '2026-12-09', 'earn_xp')", [u]));
      expect((await complete()).rows[0]).toEqual({ completed: true, xp_awarded: 10 });
      expect((await complete()).rows[0]).toEqual({ completed: false, xp_awarded: 0 });
      expect(await xpOf(u)).toBe(10);
    });

    it("unlocks an achievement once and pays its reward once", async () => {
      const u = await createUser(db.pool);
      const unlock = () => service((c) => c.query("select * from public.unlock_achievement($1, 'streak_7')", [u]));
      expect((await unlock()).rows[0]).toEqual({ unlocked: true, xp_awarded: 25 });
      expect((await unlock()).rows[0]).toEqual({ unlocked: false, xp_awarded: 0 });
      expect(await xpOf(u)).toBe(25);
      await expect(service((c) => c.query("select * from public.unlock_achievement($1, 'no_such_badge')", [u]))).rejects.toThrow(/unknown or inactive/);
    });

    it("seeds only achievement conditions the domain can parse", async () => {
      const { parseCondition } = await import("@/domain/progress/achievements");
      const { rows } = await db.pool.query("select code, condition from public.achievements");
      expect(rows.length).toBeGreaterThan(10);
      for (const r of rows) expect(() => parseCondition(r.condition), r.code).not.toThrow();
    });
  });

  // ------------------------------------------------------------------------
  describe("security", () => {
    it("learners cannot write events or XP, directly or via functions", async () => {
      const u = await createUser(db.pool);
      const attempts: [string, string, unknown[]][] = [
        ["insert event", "insert into public.learning_events (user_id, event_type, idempotency_key, occurred_at, local_date, time_zone) values ($1, 'listening_completed', 'h', now(), current_date, 'UTC')", [u]],
        ["insert xp", "insert into public.xp_ledger (user_id, amount, reason, source_key, local_date) values ($1, 999, 'exam', 'hack', current_date)", [u]],
        ["record fn", "select * from public.record_learning_event($1, 'exam_completed', 'h', p_source_id => 'l', p_score => 1)", [u]],
        ["unlock fn", "select * from public.unlock_achievement($1, 'streak_30')", [u]],
        ["quest fn", "select * from public.assign_daily_quests($1, current_date, '[]')", [u]],
        ["complete fn", "select * from public.complete_daily_quest($1, current_date, 'earn_xp')", [u]],
        ["private fn", "select progress_private.insert_xp($1, 999, 'exam', 'hack', null, current_date)", [u]],
        ["other user's timezone", "select progress_private.user_time_zone($1)", [u]],
        ["insert unlock", "insert into public.user_achievements (user_id, achievement_code) values ($1, 'streak_30')", [u]],
        ["edit achievements", "update public.achievements set xp_reward = 500", []],
      ];
      for (const [label, sql, params] of attempts) {
        await expect(as(db.pool, "authenticated", u, (c) => c.query(sql, params)), label).rejects.toThrow(/permission denied/);
      }
      expect(await xpOf(u)).toBe(0);
    });

    it("anonymous users cannot read activity or call the snapshot", async () => {
      await expect(as(db.pool, "anon", null, (c) => c.query("select * from public.learning_events"))).rejects.toThrow(/permission denied/);
      await expect(as(db.pool, "anon", null, (c) => c.query("select public.progress_snapshot()"))).rejects.toThrow(/permission denied/);
    });

    it("learners read only their own data, including through views and the snapshot", async () => {
      const me = await createUser(db.pool);
      const other = await createUser(db.pool);
      await service((c) => recordEvent(c, other, { type: "exam_completed", key: "o", sourceId: "mock-1", score: 1 }));
      await service((c) => recordEvent(c, me, { type: "exam_completed", key: "m", sourceId: "mock-1", score: 0 }));

      await as(db.pool, "authenticated", me, async (c) => {
        const ev = await c.query("select distinct user_id from public.learning_events");
        expect(ev.rows).toEqual([{ user_id: me }]);
        const xp = await c.query("select sum(amount)::int as s from public.xp_ledger");
        expect(xp.rows[0].s).toBe(20);
        const daily = await c.query("select distinct user_id from public.daily_activity");
        expect(daily.rows).toEqual([{ user_id: me }]);
        const other_ = await c.query("select * from public.learning_events where user_id = $1", [other]);
        expect(other_.rowCount).toBe(0);
        const snap = parseProgressSnapshot((await c.query("select public.progress_snapshot() as s")).rows[0].s);
        expect(snap.totalXp).toBe(20);
      });
    });

    it("learners cannot change or delete their history", async () => {
      const u = await createUser(db.pool);
      await service((c) => recordEvent(c, u, { type: "listening_completed", key: "k", sourceId: "l", score: 1 }));
      await expect(as(db.pool, "authenticated", u, (c) => c.query("update public.xp_ledger set amount = 999"))).rejects.toThrow(/permission denied/);
      await expect(as(db.pool, "authenticated", u, (c) => c.query("delete from public.learning_events"))).rejects.toThrow(/permission denied/);
    });

    it("events and XP cannot be changed, even by the service role", async () => {
      const u = await createUser(db.pool);
      await service((c) => recordEvent(c, u, { type: "listening_completed", key: "k", sourceId: "l", score: 1 }));
      await expect(service((c) => c.query("update public.xp_ledger set amount = 999 where user_id = $1", [u]))).rejects.toThrow(/append-only|permission denied/);
      await expect(service((c) => c.query("update public.learning_events set score = 1 where user_id = $1", [u]))).rejects.toThrow(/append-only|permission denied/);
    });

    it("learners may change only their own daily goal, within bounds", async () => {
      const me = await createUser(db.pool);
      const other = await createUser(db.pool);
      await as(db.pool, "authenticated", me, (c) => c.query("insert into public.progress_settings (user_id, daily_goal_xp) values ($1, 50)", [me]));
      await expect(as(db.pool, "authenticated", me, (c) => c.query("insert into public.progress_settings (user_id) values ($1)", [other]))).rejects.toThrow(/row-level security/);
      await expect(as(db.pool, "authenticated", me, (c) => c.query("update public.progress_settings set user_id = $1", [other]))).rejects.toThrow(/permission denied/);
      await expect(as(db.pool, "authenticated", me, (c) => c.query("update public.progress_settings set daily_goal_xp = 5"))).rejects.toThrow(/check constraint/);
      await as(db.pool, "authenticated", me, (c) => c.query("update public.progress_settings set daily_goal_xp = 60"));
      const { rows } = await db.pool.query("select daily_goal_xp from public.progress_settings where user_id = $1", [me]);
      expect(rows[0].daily_goal_xp).toBe(60);
    });

    it("profiles accept only IELTS half-step bands and learners cannot change their role", async () => {
      const u = await createUser(db.pool);
      const upd = (sql: string) => as(db.pool, "authenticated", u, (c) => c.query(sql, [u]));
      await upd("update public.profiles set target_band = 8.5, current_band = 6.5, exam_type = 'academic', exam_date = '2027-05-01' where id = $1");
      await expect(upd("update public.profiles set target_band = 8.25 where id = $1")).rejects.toThrow(/check constraint/);
      await expect(upd("update public.profiles set target_band = 3.5 where id = $1")).rejects.toThrow(/check constraint/);
      await expect(upd("update public.profiles set current_band = 9.5 where id = $1")).rejects.toThrow(/check constraint/);
      await expect(upd("update public.profiles set exam_type = 'ukvi' where id = $1")).rejects.toThrow(/invalid input value/);
      await expect(upd("update public.profiles set role = 'admin' where id = $1")).rejects.toThrow(/permission denied/);
      const { rows } = await db.pool.query("select target_band::text, current_band::text, role::text from public.profiles where id = $1", [u]);
      expect(rows[0]).toEqual({ target_band: "8.5", current_band: "6.5", role: "learner" });
    });

    it("deleting an account removes all of its progress data", async () => {
      const u = await createUser(db.pool);
      await service((c) => recordEvent(c, u, { type: "listening_completed", key: "k", sourceId: "l", score: 1 }));
      await service((c) => c.query("select * from public.unlock_achievement($1, 'streak_3')", [u]));
      await db.pool.query("delete from auth.users where id = $1", [u]);
      for (const t of ["learning_events", "xp_ledger", "user_achievements"]) {
        const { rows } = await db.pool.query(`select count(*)::int as n from public.${t} where user_id = $1`, [u]);
        expect(rows[0].n, t).toBe(0);
      }
    });
  });

  // ------------------------------------------------------------------------
  describe("snapshot calculations from persisted activity", () => {
    it("aggregates practice per skill, vocabulary mastery, tags and study time", async () => {
      const u = await createUser(db.pool, "Asia/Bangkok");
      const ev = (e: Parameters<typeof recordEvent>[2]) => service((c) => recordEvent(c, u, e));
      await ev({ type: "listening_completed", key: "lc1", skill: "listening", sourceId: "L1", score: 0.6, duration: 600 });
      await ev({ type: "listening_completed", key: "lc2", skill: "listening", sourceId: "L1", score: 1, duration: 300 });
      await ev({ type: "reading_completed", key: "rc1", skill: "reading", sourceId: "R1", score: 0.5, duration: 400 });
      for (let i = 0; i < 6; i++) {
        await ev({ type: "exercise_answered", key: `g${i}`, skill: "grammar", sourceId: `ge${i}`, isCorrect: i < 2, score: i < 2 ? 1 : 0, tags: ["present_perfect"], metadata: { attempt_id: "R1" } });
      }
      await ev({ type: "vocab_reviewed", key: "v1", skill: "vocabulary", sourceId: "w1", isCorrect: true, metadata: { state: "review", mastery: "familiar" } });
      await ev({ type: "vocab_reviewed", key: "v2", skill: "vocabulary", sourceId: "w1", isCorrect: true, metadata: { state: "review", mastery: "mastered" } });
      await ev({ type: "vocab_reviewed", key: "v3", skill: "vocabulary", sourceId: "w2", isCorrect: false, metadata: { state: "relearning", mastery: "learning", is_difficult: true, due_at: "2020-01-01T00:00:00Z" } });
      await ev({ type: "speaking_attempt", key: "sp1", skill: "speaking", sourceId: "p1", duration: 30 });
      await ev({ type: "writing_submitted", key: "wr1", skill: "writing", sourceId: "W1", duration: 2400 });

      const snap = await as(db.pool, "authenticated", u, async (c) =>
        parseProgressSnapshot((await c.query("select public.progress_snapshot() as s")).rows[0].s));

      expect(snap.timeZone).toBe("Asia/Bangkok");
      expect(snap.totals).toMatchObject({
        listeningSections: 2, readingSections: 1, writingTasks: 1, vocabReviews: 3, speakingAttempts: 1,
        studySeconds: 600 + 300 + 400 + 30 + 2400,
      });
      expect(snap.daily.reduce((n, d) => n + d.sectionsCompleted, 0)).toBe(4);
      expect(snap.vocab).toMatchObject({ tracked: 2, mastered: 1, learning: 1, difficult: 1, dueNow: 1 });
      expect(snap.vocabRecent).toEqual({ reviews: 3, correct: 2 });
      const grammar = snap.skillsTotal.find((s) => s.skill === "grammar");
      expect(grammar).toMatchObject({ gradedAttempts: 6, correct: 2 });
      const speaking = snap.skillsTotal.find((s) => s.skill === "speaking");
      expect(speaking).toMatchObject({ activities: 1, gradedAttempts: 0 });
      expect(snap.tagsRecent).toEqual([expect.objectContaining({ tag: "present_perfect", skill: "grammar", gradedAttempts: 6, correct: 2 })]);
      // XP: listening 5+3 (retry same day pays 0) + reading 5+3 + vocab (2 + 1) + speaking 5 + writing 15 = 39
      expect(snap.totalXp).toBe(39);
      expect(snap.daily.reduce((n, d) => n + d.xp, 0)).toBe(39);
      expect(snap.activeDates).toHaveLength(1);
    });

    it("excludes quest and achievement rewards from learning XP", async () => {
      const u = await createUser(db.pool);
      await service((c) => recordEvent(c, u, { type: "listening_completed", key: "k", sourceId: "l", score: 0 }));
      await service((c) => c.query("select * from public.unlock_achievement($1, 'first_listening')", [u]));
      const { rows } = await db.pool.query("select xp::int, learning_xp::int from public.daily_activity where user_id = $1", [u]);
      expect(rows[0]).toEqual({ xp: 15, learning_xp: 5 });
    });
  });
});
