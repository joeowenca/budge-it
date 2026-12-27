import { UpdateItemDraft, CreateItemDraft } from "@/components/dashboard/budget/BudgetCategory";
import { FrequencyType, ReadBudgetItemType } from "@/db/schema";
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function convertAmountToCurrency(amount: number): string {
  // Amount is stored in cents, convert to dollars
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount / 100);
}

const dayOfWeekMap: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

export const getFrequencyMultiplier = (item: UpdateItemDraft | CreateItemDraft | ReadBudgetItemType): number => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  const firstOfMonth = new Date(year, month, 1);
  const lastOfMonth = new Date(year, month + 1, 0);
  const lastDayOfMonth = lastOfMonth.getDate();

  const frequency: FrequencyType = item.frequency ?? "monthly";

  switch (frequency) {
    case "weekly":
    case "bi-weekly": {
      // Convert string dayOfWeek to number
      const targetDay = item.dayOfWeek
        ? dayOfWeekMap[item.dayOfWeek.toLowerCase()] ?? 0
        : firstOfMonth.getDay(); // default to first day of month
      const interval = frequency === "weekly" ? 7 : 14;

      const firstDay = firstOfMonth.getDay();
      const firstOccurrence = 1 + ((7 + targetDay - firstDay) % 7);

      let count = 0;
      for (let d = firstOccurrence; d <= lastDayOfMonth; d += interval) {
        count++;
      }

      return count;
    }

    case "semi-monthly": {
      // Use dayOfMonth and secondDayOfMonth
      const firstDayOfMonth = item.dayOfMonth ?? 1;
      const secondDayOfMonth =
        item.secondDayOfMonth ??
        Math.min(15, lastDayOfMonth); // default to 15th if not provided

      let count = 0;
      if (firstDayOfMonth <= lastDayOfMonth) count++;
      if (secondDayOfMonth <= lastDayOfMonth) count++;
      return count;
    }

    case "monthly":
    default:
      return 1;
  }
};


export function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

export interface PayPeriod {
  start: Date;
  end: Date;
}

/**
 * Computes the current pay period based on a single income item.
 *
 * The period is the half-open span [start, end) that contains "today", bounded
 * by two consecutive income occurrences (end = the NEXT income date, which
 * belongs to the following pay period):
 *  - weekly / bi-weekly: the most recent occurrence (matching dayOfWeek) ->
 *    the next occurrence 7 / 14 days later.
 *  - semi-monthly: e.g. [15th -> last day] or [last day -> 15th], whichever
 *    contains today.
 *  - monthly: [income day this month -> income day next month] if today is on
 *    or past the income day, otherwise [income day last month -> this month].
 */
export function getPayPeriod(firstIncomeItem: ReadBudgetItemType, today: Date = new Date()): PayPeriod {
  const t = new Date(today);
  t.setHours(0, 0, 0, 0);

  const targetDay = firstIncomeItem.dayOfWeek
    ? dayOfWeekMap[firstIncomeItem.dayOfWeek.toLowerCase()] ?? 0
    : t.getDay();

  switch (firstIncomeItem.frequency) {
    case "weekly":
    case "bi-weekly": {
      const daysBack = (t.getDay() - targetDay + 7) % 7;
      const start = new Date(t);
      start.setDate(start.getDate() - daysBack);
      const end = new Date(start);
      end.setDate(end.getDate() + (firstIncomeItem.frequency === "weekly" ? 7 : 14));
      return { start, end };
    }

    case "semi-monthly": {
      const year = t.getFullYear();
      const month = t.getMonth();
      const lastDay = daysInMonth(year, month);

      const firstDay = firstIncomeItem.dayOfMonthIsLast
        ? lastDay
        : Math.min(firstIncomeItem.dayOfMonth ?? 1, lastDay);
      const secondDay = firstIncomeItem.secondDayOfMonthIsLast
        ? lastDay
        : Math.min(firstIncomeItem.secondDayOfMonth ?? 15, lastDay);

      const day = t.getDate();

      if (day >= secondDay) {
        // Today is on/after the second payment day: period runs to next month's first day
        const nextYear = month === 11 ? year + 1 : year;
        const nextMonth = month === 11 ? 0 : month + 1;
        const nextFirstDay = firstIncomeItem.dayOfMonthIsLast
          ? daysInMonth(nextYear, nextMonth)
          : Math.min(firstIncomeItem.dayOfMonth ?? 1, daysInMonth(nextYear, nextMonth));
        return { start: new Date(year, month, secondDay), end: new Date(nextYear, nextMonth, nextFirstDay) };
      }

      if (day >= firstDay) {
        // Today is between the first and second payment days
        return { start: new Date(year, month, firstDay), end: new Date(year, month, secondDay) };
      }

      // Today is before the first payment day: period ran from last month's second day
      const prevYear = month === 0 ? year - 1 : year;
      const prevMonth = month === 0 ? 11 : month - 1;
      const prevSecondDay = firstIncomeItem.secondDayOfMonthIsLast
        ? daysInMonth(prevYear, prevMonth)
        : Math.min(firstIncomeItem.secondDayOfMonth ?? 15, daysInMonth(prevYear, prevMonth));
      return { start: new Date(prevYear, prevMonth, prevSecondDay), end: new Date(year, month, firstDay) };
    }

    case "monthly":
    default: {
      const year = t.getFullYear();
      const month = t.getMonth();
      const day = t.getDate();

      const dayOfMonth = firstIncomeItem.dayOfMonthIsLast
        ? daysInMonth(year, month)
        : Math.min(firstIncomeItem.dayOfMonth ?? 1, daysInMonth(year, month));

      if (day >= dayOfMonth) {
        // Period: this month's income day -> next month's income day
        const nextYear = month === 11 ? year + 1 : year;
        const nextMonth = month === 11 ? 0 : month + 1;
        const nextDayOfMonth = firstIncomeItem.dayOfMonthIsLast
          ? daysInMonth(nextYear, nextMonth)
          : Math.min(firstIncomeItem.dayOfMonth ?? 1, daysInMonth(nextYear, nextMonth));
        return { start: new Date(year, month, dayOfMonth), end: new Date(nextYear, nextMonth, nextDayOfMonth) };
      }

      // Period: last month's income day -> this month's income day
      const prevYear = month === 0 ? year - 1 : year;
      const prevMonth = month === 0 ? 11 : month - 1;
      const prevDayOfMonth = firstIncomeItem.dayOfMonthIsLast
        ? daysInMonth(prevYear, prevMonth)
        : Math.min(firstIncomeItem.dayOfMonth ?? 1, daysInMonth(prevYear, prevMonth));
      return { start: new Date(prevYear, prevMonth, prevDayOfMonth), end: new Date(year, month, dayOfMonth) };
    }
  }
}

/**
 * All dates on which the given budget item occurs within the half-open period
 * [start, end) — i.e. the start boundary (the most recent income date) is
 * included, but the end boundary (the NEXT income date) is not: anything that
 * lands on the next income date belongs to the next pay period.
 *
 * Returns local-midnight Dates sorted ascending.
 */
export function getOccurrencesInPeriod(item: ReadBudgetItemType, start: Date, end: Date): Date[] {
  const dates: Date[] = [];
  const startMs = start.getTime();
  const endMs = end.getTime();

  if (item.frequency === "weekly" || item.frequency === "bi-weekly") {
    const targetDay = item.dayOfWeek
      ? dayOfWeekMap[item.dayOfWeek.toLowerCase()] ?? 0
      : start.getDay();

    const cursor = new Date(start);
    while (cursor.getTime() < endMs) {
      if (cursor.getDay() === targetDay) {
        dates.push(new Date(cursor));
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    return dates;
  }

  // Monthly / semi-monthly: walk each month that overlaps the period
  let year = start.getFullYear();
  let month = start.getMonth();
  const endYear = end.getFullYear();
  const endMonth = end.getMonth();

  while (year < endYear || (year === endYear && month <= endMonth)) {
    const lastDay = daysInMonth(year, month);
    const days: number[] = [];

    if (item.frequency === "semi-monthly") {
      if (item.dayOfMonthIsLast) days.push(lastDay);
      else if (item.dayOfMonth != null) days.push(Math.min(item.dayOfMonth, lastDay));

      if (item.secondDayOfMonthIsLast) days.push(lastDay);
      else if (item.secondDayOfMonth != null) days.push(Math.min(item.secondDayOfMonth, lastDay));
    } else {
      if (item.dayOfMonthIsLast) days.push(lastDay);
      else if (item.dayOfMonth != null) days.push(Math.min(item.dayOfMonth, lastDay));
    }

    for (const d of Array.from(new Set(days)).sort((a, b) => a - b)) {
      const date = new Date(year, month, d);
      if (date.getTime() >= startMs && date.getTime() < endMs) {
        dates.push(date);
      }
    }

    month++;
    if (month > 11) {
      month = 0;
      year++;
    }
  }

  return dates;
}

export function formatPeriodLabel(start: Date, end: Date, hideYear = false): string {
  // The period is half-open [start, end): the end date is the NEXT income date,
  // so the last day that actually falls in this period is end - 1 day.
  const lastDay = new Date(end);
  lastDay.setDate(lastDay.getDate() - 1);

  const startLabel = `${start.toLocaleString("default", { month: "short" })} ${getOrdinal(start.getDate())}`;
  const endLabel = `${lastDay.toLocaleString("default", { month: "short" })} ${getOrdinal(lastDay.getDate())}`;

  if (hideYear) return `${startLabel} → ${endLabel}`;

  const sameYear = start.getFullYear() === lastDay.getFullYear();

  return sameYear
    ? `${startLabel} → ${endLabel}`
    : `${startLabel}, ${start.getFullYear()} → ${endLabel}, ${lastDay.getFullYear()}`;
}

/**
 * Local-date key for an occurrence: "YYYY-MM-DD" in the browser's timezone.
 * Used to match derived occurrences against persisted paid-state rows.
 */
export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Identity key for a paid occurrence: (budget item, date). Two different items
 * can share the same occurrence date, so paid state must be tracked per item —
 * marking one payment paid must never affect other payments on the same date.
 */
export function paidOccurrenceKey(budgetItemId: number, dateKey: string): string {
  return `${budgetItemId}:${dateKey}`;
}

export function getOrdinal(n: number): string {
  if (n < 1 || n > 31) return String(n); // just in case
  if (n >= 11 && n <= 13) return n + "th"; // special case for teens
  const lastDigit = n % 10;
  switch (lastDigit) {
    case 1:
      return n + "st";
    case 2:
      return n + "nd";
    case 3:
      return n + "rd";
    default:
      return n + "th";
  }
}

export function getLastDayOfMonth(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

export function capitalizeFirstLetter(str: string): string {
  const first = str.at(0);
  return first ? first.toUpperCase() + str.slice(1) : str;
}