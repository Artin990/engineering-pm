/**
 * توابع تبدیل دقیق تقویم هجری خورشیدی (جلالی/شمسی) و میلادی (Gregorian)
 * الگوریتم استاندارد ریاضی بدون وابستگی به پکیج‌های خارجی.
 */

export interface JalaliDate {
  year: number;
  month: number;
  day: number;
}

export function gregorianToJalali(gy: number, gm: number, gd: number): JalaliDate {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  let jy = 0;
  if (gy > 1600) {
    jy = 979;
    gy -= 1600;
  } else {
    jy = 0;
    gy -= 621;
  }
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) -
    80 +
    gd +
    g_d_m[gm - 1];
  jy += 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let jm = 0;
  let jd = 0;
  if (days < 186) {
    jm = 1 + Math.floor(days / 31);
    jd = 1 + (days % 31);
  } else {
    jm = 7 + Math.floor((days - 186) / 30);
    jd = 1 + ((days - 186) % 30);
  }
  return { year: jy, month: jm, day: jd };
}

export function jalaliToGregorian(jy: number, jm: number, jd: number): { year: number; month: number; day: number } {
  let gy = 0;
  if (jy > 979) {
    gy = 1600;
    jy -= 979;
  } else {
    gy = 621;
  }
  let days =
    365 * jy +
    Math.floor(jy / 33) * 8 +
    Math.floor(((jy % 33) + 3) / 4) +
    78 +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  gy += 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    gy += 100 * Math.floor(--days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const sal_a = [
    0,
    31,
    (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  let gm = 0;
  while (gm < 13 && days >= sal_a[gm]) {
    days -= sal_a[gm];
    gm++;
  }
  return { year: gy, month: gm, day: days + 1 };
}

export function isJalaliLeapYear(jy: number): boolean {
  // کبیسه‌سنجی دقیق تقویم جلالی از طریق تبدیل اسفند ۳۰ و چک کردن بازگشت همان تاریخ
  const g = jalaliToGregorian(jy, 12, 30);
  const back = gregorianToJalali(g.year, g.month, g.day);
  return back.year === jy && back.month === 12 && back.day === 30;
}

export function getJalaliMonthDays(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

export function toAsciiDigits(input: string): string {
  const persian = "۰۱۲۳۴۵۶۷۸۹";
  const arabic = "٠١٢٣٤٥٦٧٨٩";
  return input
    .replace(/[۰-۹]/g, (w) => String(persian.indexOf(w)))
    .replace(/[٠-٩]/g, (w) => String(arabic.indexOf(w)));
}

export function parseDateToLocal(d: Date | string): Date | null {
  if (d instanceof Date) return isNaN(d.getTime()) ? null : d;
  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d.trim());
  if (isoDateOnly) {
    const y = Number(isoDateOnly[1]);
    const m = Number(isoDateOnly[2]);
    const day = Number(isoDateOnly[3]);
    return new Date(y, m - 1, day);
  }
  const dateObj = new Date(d);
  return isNaN(dateObj.getTime()) ? null : dateObj;
}

export function dateToJalaliString(d: Date | string | null | undefined): string {
  if (!d) return "";
  const dateObj = parseDateToLocal(d);
  if (!dateObj) return "";
  const j = gregorianToJalali(dateObj.getFullYear(), dateObj.getMonth() + 1, dateObj.getDate());
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${j.year}/${pad(j.month)}/${pad(j.day)}`;
}

export function jalaliStringToIso(jStr: string): string {
  if (!jStr) return "";
  const normalized = toAsciiDigits(jStr.trim()).replace(/-/g, "/");
  if (!normalized.includes("/")) return "";
  const parts = normalized.split("/").map((p) => parseInt(p, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return "";
  const [jy, jm, jd] = parts;
  if (jy < 1 || jm < 1 || jm > 12) return "";
  const maxDays = getJalaliMonthDays(jy, jm);
  if (jd < 1 || jd > maxDays) return "";
  const g = jalaliToGregorian(jy, jm, jd);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${g.year}-${pad(g.month)}-${pad(g.day)}`;
}

export const PERSIAN_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];
