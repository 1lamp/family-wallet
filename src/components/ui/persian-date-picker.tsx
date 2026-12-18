"use client";

import * as React from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { faNumber, jalaliDate, normalizeDigits } from "@/lib/persian";

type PersianDatePickerProps = {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
};

const persianFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  day: "numeric",
  month: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const monthFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const weekdays = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

function parts(date: Date) {
  const values = Object.fromEntries(persianFormatter.formatToParts(date).map((part) => [part.type, part.value]));
  return {
    year: Number(normalizeDigits(values.year)),
    month: Number(normalizeDigits(values.month)),
    day: Number(normalizeDigits(values.day)),
  };
}

function parseIso(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isNaN(date.getTime()) ? null : date;
}

function isoDate(date: Date) {
  return [date.getUTCFullYear(), String(date.getUTCMonth() + 1).padStart(2, "0"), String(date.getUTCDate()).padStart(2, "0")].join("-");
}

function addDays(date: Date, amount: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + amount);
  return next;
}

function firstDayOfJalaliMonth(date: Date) {
  let first = new Date(date);
  for (let i = 0; i < 31 && parts(first).day !== 1; i += 1) first = addDays(first, -1);
  return first;
}

export function PersianDatePicker({
  value,
  onChange,
  className,
  required = false,
  disabled = false,
  placeholder = "انتخاب تاریخ",
}: PersianDatePickerProps) {
  const selectedDate = parseIso(value);
  const [open, setOpen] = React.useState(false);
  const [viewDate, setViewDate] = React.useState(() => selectedDate ?? new Date());

  React.useEffect(() => {
    if (selectedDate) setViewDate(selectedDate);
  }, [value]);

  const monthStart = firstDayOfJalaliMonth(viewDate);
  const monthParts = parts(monthStart);
  const leadingDays = (monthStart.getUTCDay() + 1) % 7;
  const cells = Array.from({ length: 42 }, (_, index) => {
    const date = addDays(monthStart, index - leadingDays);
    const dateParts = parts(date);
    return dateParts.year === monthParts.year && dateParts.month === monthParts.month
      ? { date, day: dateParts.day }
      : null;
  });

  function changeMonth(direction: -1 | 1) {
    const nextMonthAnchor = addDays(monthStart, direction === -1 ? -1 : 32);
    setViewDate(nextMonthAnchor);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn("w-full justify-between gap-2 text-right font-normal", className)}
          aria-label="انتخاب تاریخ شمسی"
          aria-required={required}
        >
          <span className={value ? "" : "text-muted-foreground"}>{value ? jalaliDate(value) : placeholder}</span>
          <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent dir="rtl" align="start" className="w-[296px] p-3">
        <div className="mb-3 flex items-center justify-between">
          <Button type="button" size="icon" variant="ghost" aria-label="ماه بعد" onClick={() => changeMonth(1)}>
            <ChevronRight className="size-4" />
          </Button>
          <strong className="text-sm">{monthFormatter.format(monthStart)}</strong>
          <Button type="button" size="icon" variant="ghost" aria-label="ماه قبل" onClick={() => changeMonth(-1)}>
            <ChevronLeft className="size-4" />
          </Button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {weekdays.map((day) => (
            <span key={day} className="py-1 text-[11px] text-muted-foreground">{day.slice(0, 1)}</span>
          ))}
          {cells.map((cell, index) => {
            if (!cell) return <span key={index} className="h-9" />;
            const iso = isoDate(cell.date);
            const isSelected = iso === value;
            const isToday = iso === isoDate(new Date());
            return (
              <button
                key={iso}
                type="button"
                onClick={() => { onChange(iso); setOpen(false); }}
                aria-pressed={isSelected}
                className={cn(
                  "flex h-9 items-center justify-center rounded-md text-sm transition-colors hover:bg-accent hover:text-accent-foreground",
                  isSelected && "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
                  isToday && !isSelected && "border border-primary text-primary",
                )}
              >
                {faNumber(cell.day)}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-center justify-between border-t pt-2">
          <Button type="button" size="sm" variant="ghost" onClick={() => { onChange(isoDate(new Date())); setOpen(false); }}>
            امروز
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>بستن</Button>
        </div>
      </PopoverContent>
      {required && <input tabIndex={-1} className="sr-only" required value={value} onChange={() => {}} />}
    </Popover>
  );
}
