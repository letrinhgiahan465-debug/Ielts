import { describe, expect, it } from "vitest";
import {
  elapsedStudyDays,
  endOfStudyDay,
  isValidTimeZone,
  startOfStudyDay,
  studyDate,
} from "@/domain/srs";

const VN = "Asia/Ho_Chi_Minh"; // UTC+7, no daylight saving

describe("study days in Vietnam time", () => {
  it("uses the local date, not the UTC date", () => {
    // 2026-12-09 23:30 UTC is 06:30 on 10 Dec in Hà Nội.
    expect(studyDate(new Date("2026-12-09T23:30:00Z"), VN)).toBe("2026-12-10");
  });

  it("rolls over at 04:00 local time", () => {
    // 03:59 local on 10 Dec still belongs to 9 Dec.
    expect(studyDate(new Date("2026-12-09T20:59:00Z"), VN)).toBe("2026-12-09");
    expect(studyDate(new Date("2026-12-09T21:00:00Z"), VN)).toBe("2026-12-10");
  });

  it("counts a late-night and next-morning session as one day apart", () => {
    const night = new Date("2026-12-09T16:00:00Z"); // 23:00 local
    const morning = new Date("2026-12-10T01:00:00Z"); // 08:00 local next day
    expect(elapsedStudyDays(night, morning, VN)).toBe(1);
  });

  it("counts 00:30 local as the same study day as 22:00 the evening before", () => {
    const evening = new Date("2026-12-09T15:00:00Z"); // 22:00 local
    const afterMidnight = new Date("2026-12-09T17:30:00Z"); // 00:30 local
    expect(elapsedStudyDays(evening, afterMidnight, VN)).toBe(0);
  });

  it("never returns negative elapsed days", () => {
    expect(elapsedStudyDays(new Date("2026-12-10T00:00:00Z"), new Date("2026-12-01T00:00:00Z"), VN)).toBe(0);
  });

  it("ends the study day at the next 04:00 local", () => {
    const end = endOfStudyDay(new Date("2026-12-09T05:00:00Z"), VN); // 12:00 local
    expect(end.toISOString()).toBe("2026-12-09T21:00:00.000Z"); // 04:00 local 10 Dec
    const start = startOfStudyDay(new Date("2026-12-09T05:00:00Z"), VN);
    expect(start.toISOString()).toBe("2026-12-08T21:00:00.000Z");
  });
});

describe("daylight saving zones", () => {
  it("ends the day at 04:00 local across a DST change (New York, 8 Mar 2026)", () => {
    // 7 Mar 12:00 EST (UTC-5); next rollover is 8 Mar 04:00 EDT (UTC-4) = 08:00 UTC.
    const end = endOfStudyDay(new Date("2026-03-07T17:00:00Z"), "America/New_York");
    expect(end.toISOString()).toBe("2026-03-08T08:00:00.000Z");
  });

  it("start and end of the study day bracket the instant", () => {
    for (const iso of ["2026-03-08T06:30:00Z", "2026-11-01T05:30:00Z", "2026-06-15T12:00:00Z"]) {
      const t = new Date(iso);
      const start = startOfStudyDay(t, "America/New_York");
      const end = endOfStudyDay(t, "America/New_York");
      expect(start.getTime()).toBeLessThanOrEqual(t.getTime());
      expect(end.getTime()).toBeGreaterThan(t.getTime());
    }
  });
});

describe("time zone validation", () => {
  it("accepts IANA zones and rejects nonsense", () => {
    expect(isValidTimeZone(VN)).toBe(true);
    expect(isValidTimeZone("Not/AZone")).toBe(false);
  });
});
