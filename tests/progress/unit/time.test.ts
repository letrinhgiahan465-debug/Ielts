import { describe, expect, it } from "vitest";

import { addDays, dateRange, daysBetween, isValidTimeZone, localHour, safeTimeZone, startOfWeek, toLocalDate } from "@/domain/progress/time";

describe("toLocalDate", () => {
  it("rolls over at local midnight in Asia/Bangkok, not UTC midnight", () => {
    // 16:59:59Z = 23:59:59 Bangkok; 17:00Z = 00:00 next day.
    expect(toLocalDate("2026-12-09T16:59:59Z", "Asia/Bangkok")).toBe("2026-12-09");
    expect(toLocalDate("2026-12-09T17:00:00Z", "Asia/Bangkok")).toBe("2026-12-10");
    expect(toLocalDate("2026-12-09T17:00:00Z", "UTC")).toBe("2026-12-09");
  });

  it("handles negative offsets", () => {
    expect(toLocalDate("2026-12-09T03:00:00Z", "America/Los_Angeles")).toBe("2026-12-08");
  });

  it("handles DST transitions (New York spring forward / fall back)", () => {
    expect(toLocalDate("2026-03-08T06:30:00Z", "America/New_York")).toBe("2026-03-08"); // 01:30 EST
    expect(toLocalDate("2026-03-08T07:30:00Z", "America/New_York")).toBe("2026-03-08"); // 03:30 EDT
    expect(toLocalDate("2026-11-01T04:30:00Z", "America/New_York")).toBe("2026-11-01"); // 00:30 EDT
    expect(toLocalDate("2026-11-02T04:59:00Z", "America/New_York")).toBe("2026-11-01"); // 23:59 EST
  });

  it("falls back to the default timezone for an invalid zone", () => {
    expect(safeTimeZone("Mars/Olympus")).toBe("Asia/Ho_Chi_Minh");
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
    expect(toLocalDate("2026-12-09T17:30:00Z", "Mars/Olympus")).toBe("2026-12-10");
  });

  it("rejects invalid instants", () => {
    expect(() => toLocalDate("not a date", "UTC")).toThrow(RangeError);
  });

  it("gives the local hour", () => {
    expect(localHour(new Date("2026-12-09T13:00:00Z"), "Asia/Bangkok")).toBe(20);
  });
});

describe("date arithmetic", () => {
  it("adds days across month and leap-year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("counts days between dates, unaffected by DST", () => {
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
    expect(daysBetween("2026-12-09", "2026-12-01")).toBe(-8);
  });

  it("finds Monday of the ISO week", () => {
    expect(startOfWeek("2026-12-09")).toBe("2026-12-07"); // Wednesday
    expect(startOfWeek("2026-12-13")).toBe("2026-12-07"); // Sunday
    expect(startOfWeek("2026-12-07")).toBe("2026-12-07"); // Monday
  });

  it("builds inclusive ranges and rejects malformed dates", () => {
    expect(dateRange("2026-12-30", "2027-01-02")).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
    expect(() => addDays("2026-1-1", 1)).toThrow(RangeError);
  });
});
