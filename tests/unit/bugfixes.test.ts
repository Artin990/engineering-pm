import { describe, expect, it } from "vitest";
import {
  dateToJalaliString,
  getJalaliMonthDays,
  isJalaliLeapYear,
  jalaliStringToIso,
} from "@/lib/jalali";
import { extractIssueKeys } from "@/lib/github/keys";
import { faRelativeTime } from "@/lib/format";
import { isoDate } from "@/lib/validators/project";
import { createIssueSchema } from "@/lib/validators/issue";
import { updateCycleSchema } from "@/lib/validators/milestone";
import { isValidIranianNationalId } from "@/lib/validators/national-id";
import { cycleBurndown } from "@/lib/analytics";

describe("Regression tests for project-wide bug fixes", () => {
  describe("Jalali calendar & date parsing", () => {
    it("supports Esfand 30 in Jalali leap years (e.g. 1403)", () => {
      expect(isJalaliLeapYear(1403)).toBe(true);
      expect(getJalaliMonthDays(1403, 12)).toBe(30);
      expect(jalaliStringToIso("1403/12/30")).toBe("2025-03-20");
    });

    it("rejects Esfand 30 in non-leap Jalali years (e.g. 1404)", () => {
      expect(isJalaliLeapYear(1404)).toBe(false);
      expect(getJalaliMonthDays(1404, 12)).toBe(29);
      expect(jalaliStringToIso("1404/12/30")).toBe("");
    });

    it("parses Persian digits and rejects out-of-range months/days", () => {
      expect(jalaliStringToIso("۱۴۰۵/۰۱/۱۵")).toBe("2026-04-04");
      expect(jalaliStringToIso("1405/13/01")).toBe("");
      expect(jalaliStringToIso("1405/07/31")).toBe("");
    });

    it("parses YYYY-MM-DD without UTC off-by-one shift", () => {
      expect(dateToJalaliString("2026-04-04")).toBe("1405/01/15");
    });
  });

  describe("GitHub issue key extraction", () => {
    it("extracts lowercase issue keys from branch names", () => {
      expect(extractIssueKeys("bugfix/eng-123-fix-login")).toEqual(["ENG-123"]);
      expect(extractIssueKeys("feature/web2-45-dashboard")).toEqual(["WEB2-45"]);
    });
  });

  describe("faRelativeTime future date handling", () => {
    it("does not return 'همین الان' for future dates", () => {
      const future = new Date(Date.now() + 7 * 86400000);
      expect(faRelativeTime(future)).not.toBe("همین الان");
    });
  });

  describe("Validators", () => {
    it("rejects impossible calendar dates in isoDate", () => {
      expect(isoDate.safeParse("2026-02-31").success).toBe(false);
      expect(isoDate.safeParse("2026-99-99").success).toBe(false);
      expect(isoDate.safeParse("2026-04-04").success).toBe(true);
    });

    it("accepts project keys with digits in createIssueSchema.key", () => {
      const parsed = createIssueSchema.safeParse({
        projectId: "11111111-1111-4111-8111-111111111111",
        key: "WEB2-14",
        title: "Fix bug",
      });
      expect(parsed.success).toBe(true);
    });

    it("rejects startDate > endDate in updateCycleSchema", () => {
      const parsed = updateCycleSchema.safeParse({
        cycleId: "11111111-1111-4111-8111-111111111111",
        startDate: "2026-05-20",
        endDate: "2026-05-10",
      });
      expect(parsed.success).toBe(false);
    });

    it("handles non-string inputs safely in isValidIranianNationalId", () => {
      expect(isValidIranianNationalId(1234567890 as unknown as string)).toBe(false);
      expect(isValidIranianNationalId(null)).toBe(false);
    });
  });

  describe("cycleBurndown mid-day floor", () => {
    it("does not emit a future day when mid-day inside a cycle", () => {
      const start = new Date("2026-04-01T00:00:00Z");
      const end = new Date("2026-04-10T00:00:00Z");
      const midDayZero = new Date("2026-04-01T12:00:00Z");
      const points = cycleBurndown(
        [{ estimate: 5, status: "todo", closedAt: null }],
        start,
        end,
        midDayZero
      );
      expect(points).toHaveLength(1);
      expect(points[0].date).toBe("2026-04-01");
    });
  });
});
