"use client";

import React, { useState, useEffect } from "react";
import { Calendar as CalendarIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PERSIAN_MONTHS,
  gregorianToJalali,
  jalaliToGregorian,
  dateToJalaliString,
  jalaliStringToIso,
  getJalaliMonthDays,
  parseDateToLocal,
  toAsciiDigits,
} from "@/lib/jalali";
import { faNumber } from "@/lib/format";

interface JalaliDatePickerProps {
  value?: string; // ISO format (YYYY-MM-DD) or empty
  onChange: (isoDate: string) => void;
  label?: string;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

export function JalaliDatePicker({
  value,
  onChange,
  label,
  placeholder = "۱۴۰۵/۰۱/۱۵",
  className = "",
  disabled = false,
}: JalaliDatePickerProps) {
  const [showModal, setShowModal] = useState(false);

  // Parse existing date or default to current date (using local date to avoid UTC off-by-one)
  const initialJalali = (() => {
    const parsed = value ? parseDateToLocal(value) : null;
    const base = parsed ?? new Date();
    return gregorianToJalali(base.getFullYear(), base.getMonth() + 1, base.getDate());
  })();

  const [selectedYear, setSelectedYear] = useState<number>(initialJalali.year);
  const [selectedMonth, setSelectedMonth] = useState<number>(initialJalali.month);
  const [selectedDay, setSelectedDay] = useState<number>(initialJalali.day);
  const [inputText, setInputText] = useState<string>(() => (value ? dateToJalaliString(value) : ""));

  useEffect(() => {
    if (value) {
      const d = parseDateToLocal(value);
      if (d) {
        const j = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
        setSelectedYear(j.year);
        setSelectedMonth(j.month);
        setSelectedDay(j.day);
        setInputText(dateToJalaliString(value));
      }
    } else {
      setInputText("");
    }
  }, [value]);

  const displayString = value ? dateToJalaliString(value) : "";

  const handleApply = (y: number, m: number, d: number) => {
    const g = jalaliToGregorian(y, m, d);
    const pad = (n: number) => String(n).padStart(2, "0");
    const iso = `${g.year}-${pad(g.month)}-${pad(g.day)}`;
    setInputText(`${y}/${pad(m)}/${pad(d)}`);
    onChange(iso);
    setShowModal(false);
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setInputText(raw);
    const text = toAsciiDigits(raw).trim();
    if (!text) {
      onChange("");
      return;
    }
    const normalized = text.replace(/-/g, "/");
    const parts = normalized.split("/");
    if (parts.length === 3 && parts[0].length === 4 && parts[1].length >= 1 && parts[2].length >= 1) {
      const iso = jalaliStringToIso(normalized);
      if (iso) {
        onChange(iso);
      }
    }
  };

  const handleBlur = () => {
    const text = toAsciiDigits(inputText).trim();
    if (!text) {
      onChange("");
      return;
    }
    const iso = jalaliStringToIso(text.replace(/-/g, "/"));
    if (iso) {
      onChange(iso);
      setInputText(dateToJalaliString(iso));
    } else {
      setInputText(displayString);
    }
  };

  // Generate Year options around current year (e.g. 1400 to 1415)
  const years = Array.from({ length: 16 }, (_, i) => 1400 + i);
  // Days in selected month (supports Esfand 30 in Jalali leap years)
  const maxDays = getJalaliMonthDays(selectedYear, selectedMonth);
  const days = Array.from({ length: maxDays }, (_, i) => i + 1);

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label className="text-[13px] font-medium text-[var(--text-primary)] block">
          {label}
        </label>
      )}

      <div className="relative flex items-center">
        <Input
          type="text"
          value={inputText}
          onChange={handleTextChange}
          onBlur={handleBlur}
          placeholder={placeholder}
          disabled={disabled}
          className="pe-10 font-mono text-start"
          dir="ltr"
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setShowModal(!showModal)}
          className="absolute inset-y-0 end-0 flex items-center px-3 text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors cursor-pointer disabled:opacity-50"
          title="انتخاب از تقویم شمسی"
        >
          <CalendarIcon size={16} />
        </button>
      </div>

      {showModal && (
        <div className="relative z-50 mt-1 rounded-[10px] border border-[var(--border)] bg-[var(--surface-raised)] p-3 shadow-xl">
          <div className="text-[12px] font-bold text-[var(--text-primary)] mb-2 flex items-center justify-between">
            <span>انتخاب تاریخ شمسی</span>
            <span className="text-[11px] text-[var(--text-muted)]">
              {displayString ? `${displayString} شمسی` : "امروز"}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {/* Day */}
            <div>
              <span className="text-[10px] text-[var(--text-muted)] block mb-1">روز</span>
              <Select
                value={String(selectedDay)}
                onValueChange={(val) => {
                  const d = Number(val);
                  setSelectedDay(d);
                  handleApply(selectedYear, selectedMonth, d);
                }}
              >
                <SelectTrigger className="h-8 text-[12px]">
                  <SelectValue placeholder="روز" />
                </SelectTrigger>
                <SelectContent className="max-h-48">
                  {days.map((d) => (
                    <SelectItem key={d} value={String(d)}>
                      {faNumber(d)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Month */}
            <div>
              <span className="text-[10px] text-[var(--text-muted)] block mb-1">ماه</span>
              <Select
                value={String(selectedMonth)}
                onValueChange={(val) => {
                  const m = Number(val);
                  setSelectedMonth(m);
                  const validDay = Math.min(selectedDay, getJalaliMonthDays(selectedYear, m));
                  setSelectedDay(validDay);
                  handleApply(selectedYear, m, validDay);
                }}
              >
                <SelectTrigger className="h-8 text-[12px]">
                  <SelectValue placeholder="ماه" />
                </SelectTrigger>
                <SelectContent className="max-h-48">
                  {PERSIAN_MONTHS.map((mName, idx) => (
                    <SelectItem key={idx + 1} value={String(idx + 1)}>
                      {mName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Year */}
            <div>
              <span className="text-[10px] text-[var(--text-muted)] block mb-1">سال</span>
              <Select
                value={String(selectedYear)}
                onValueChange={(val) => {
                  const y = Number(val);
                  setSelectedYear(y);
                  const validDay = Math.min(selectedDay, getJalaliMonthDays(y, selectedMonth));
                  setSelectedDay(validDay);
                  handleApply(y, selectedMonth, validDay);
                }}
              >
                <SelectTrigger className="h-8 text-[12px]">
                  <SelectValue placeholder="سال" />
                </SelectTrigger>
                <SelectContent className="max-h-48">
                  {years.map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {faNumber(y)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between pt-2 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                const j = gregorianToJalali(now.getFullYear(), now.getMonth() + 1, now.getDate());
                setSelectedYear(j.year);
                setSelectedMonth(j.month);
                setSelectedDay(j.day);
                handleApply(j.year, j.month, j.day);
              }}
              className="text-[11px] text-[var(--primary)] hover:underline"
            >
              امروز
            </button>
            <button
              type="button"
              onClick={() => {
                onChange("");
                setShowModal(false);
              }}
              className="text-[11px] text-red-500 hover:underline"
            >
              پاک کردن
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
