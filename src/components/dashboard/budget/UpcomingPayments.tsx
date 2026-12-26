"use client";

import { useMemo, useState } from "react";
import { ChevronRight, CheckIcon, Calendar } from "lucide-react";
import { AmountPill } from "@/components/AmountPill";
import { ReadBudgetItemType } from "@/db/schema";
import {
  convertAmountToCurrency,
  getOrdinal,
  getPayPeriod,
  getOccurrencesInPeriod,
} from "@/lib/utils";

interface UpcomingPaymentRow {
  key: string;
  name: string;
  amount: number;
  date: Date;
  isPaid: boolean;
}

interface UpcomingPaymentsProps {
  /**
   * The FIRST income item (as displayed in the Income section). Its frequency
   * defines the current pay period shown by this section.
   */
  firstIncomeItem: ReadBudgetItemType | null;
  /**
   * All expense + savings budget items (archived filtering happens here).
   */
  paymentItems: ReadBudgetItemType[];
}

function formatPeriodLabel(start: Date, end: Date): string {
  // The period is half-open [start, end): the end date is the NEXT income date,
  // so the last day that actually falls in this period is end - 1 day.
  const lastDay = new Date(end);
  lastDay.setDate(lastDay.getDate() - 1);

  const startLabel = `${start.toLocaleString("default", { month: "short" })} ${getOrdinal(start.getDate())}`;
  const endLabel = `${lastDay.toLocaleString("default", { month: "short" })} ${getOrdinal(lastDay.getDate())}`;
  const sameYear = start.getFullYear() === lastDay.getFullYear();

  return sameYear
    ? `${startLabel} – ${endLabel}`
    : `${startLabel}, ${start.getFullYear()} – ${endLabel}, ${lastDay.getFullYear()}`;
}

export function UpcomingPayments({ firstIncomeItem, paymentItems }: UpcomingPaymentsProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Normalize to local midnight so date comparisons are day-granular.
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const { rows, period } = useMemo(() => {
    if (!firstIncomeItem) {
      return { rows: [] as UpcomingPaymentRow[], period: null };
    }

    const { start, end } = getPayPeriod(firstIncomeItem, today);
    const collected: UpcomingPaymentRow[] = [];

    for (const item of paymentItems) {
      if (item.isArchived) continue;

      for (const date of getOccurrencesInPeriod(item, start, end)) {
        collected.push({
          key: `${item.id}-${date.getTime()}`,
          name: item.name || "No label",
          amount: item.amount,
          date,
          // Anything that landed before today is considered paid.
          isPaid: date.getTime() < today.getTime(),
        });
      }
    }

    collected.sort((a, b) => a.date.getTime() - b.date.getTime());
    return { rows: collected, period: { start, end } };
  }, [firstIncomeItem, paymentItems, today]);

  const total = rows.reduce((sum, row) => sum + row.amount, 0);

  return (
    <div className="space-y-2 p-3 sm:p-4 rounded-xl shadow-[0px_0px_12px_rgba(0,0,0,0.1)] transition-colors bg-card border border-border">
      <div className="flex items-center justify-between m-0 h-7 group">
        <div
          className="flex items-center gap-2 pr-2 transition-all cursor-pointer select-none hover:text-action-blue"
          onClick={() => setIsExpanded(!isExpanded)}
        >
          <span className="font-semibold truncate">
            <span className="mr-2 text-xl">📅</span>
            Upcoming
          </span>
          <ChevronRight
            className={`h-5 w-5 flex-shrink-0 transition-transform duration-200 ${isExpanded ? "rotate-90" : "rotate-0"}`}
            strokeWidth={2.5}
          />
        </div>

        {/* Show Total in Header if Collapsed */}
        <div className={`${isExpanded && "hidden pointer-events-none"}`}>
          <AmountPill amount={convertAmountToCurrency(total)} color="blue" />
        </div>
      </div>

      {isExpanded && (
        <>
          {period && (
            <p className="text-xs font-medium tracking-wide text-muted-foreground">
              Period: {formatPeriodLabel(period.start, period.end)}
            </p>
          )}

          <div className="space-y-1 mt-3">
            {rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {firstIncomeItem
                  ? "No payments due in this pay period"
                  : "Add an income item to define your pay period"}
              </p>
            ) : (
              rows.map((row) => (
                <div key={row.key} className="pl-2 py-1 pb-2 text-sm border-b-1">
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate flex items-center gap-1.5">
                        {row.isPaid && (
                          <CheckIcon
                            className="size-3.5 flex-shrink-0 text-success"
                            strokeWidth={3}
                          />
                        )}
                        {row.name}
                      </div>
                      <div className="flex text-xs font-medium tracking-wide text-muted-foreground">
                        <Calendar className="size-3.5 mt-0.25 mr-1" />
                        {`${row.date.toLocaleString("default", { month: "short" })} ${getOrdinal(row.date.getDate())}`}
                      </div>
                    </div>
                    <AmountPill
                      amount={convertAmountToCurrency(row.amount)}
                      color={row.isPaid ? "green" : "red"}
                    />
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="font-medium">Period total</span>
            <AmountPill amount={convertAmountToCurrency(total)} color="blue" />
          </div>
        </>
      )}
    </div>
  );
}
