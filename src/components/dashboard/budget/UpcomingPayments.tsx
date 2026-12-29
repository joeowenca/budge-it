"use client";

import { useMemo, useState } from "react";
import { ChevronRight, CheckIcon, XIcon, Calendar } from "lucide-react";
import { AmountPill } from "@/components/AmountPill";
import { WinIcon } from "@/components/WinIcon";
import { ReadBudgetItemType } from "@/db/schema";
import { setPaymentPaid } from "@/app/actions/budgetActions";
import { notifyUpdateFailed } from "@/components/UpdateFailedToast";
import {
  convertAmountToCurrency,
  getOrdinal,
  getPayPeriod,
  getOccurrencesInPeriod,
  paidOccurrenceKey,
  toDateKey,
  type PayPeriod,
} from "@/lib/utils";

interface UpcomingPaymentRow {
  key: string;
  budgetItemId: number;
  dateKey: string;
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
  /**
   * Optional explicit period to list occurrences for. When omitted, the
   * current pay period (derived from firstIncomeItem and today) is used.
   */
  period?: PayPeriod | null;
  /**
   * "<budgetItemId>:<date>" keys of occurrences the user has marked paid.
   * Marking paid is manual: tapping a row toggles its state, persisted via
   * setPaymentPaid. Keyed per item so one payment's state never leaks to
   * another payment sharing the same occurrence date.
   */
  paidKeys: Set<string>;
}

export function UpcomingPayments({ firstIncomeItem, paymentItems, period, paidKeys }: UpcomingPaymentsProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  // Optimistic paid-state overrides keyed by `${budgetItemId}:${dateKey}`.
  // The server state (paidKeys) takes over once revalidation lands.
  const [paidOverrides, setPaidOverrides] = useState<Record<string, boolean>>({});

  // Normalize to local midnight so date comparisons are day-granular.
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const rows = useMemo(() => {
    if (!firstIncomeItem) {
      return [] as UpcomingPaymentRow[];
    }

    const { start, end } = period ?? getPayPeriod(firstIncomeItem, today);
    const collected: UpcomingPaymentRow[] = [];

    for (const item of paymentItems) {
      if (item.isArchived) continue;

      for (const date of getOccurrencesInPeriod(item, start, end)) {
        const dateKey = toDateKey(date);
        collected.push({
          key: `${item.id}:${dateKey}`,
          budgetItemId: item.id,
          dateKey,
          name: item.name || "No label",
          amount: item.amount,
          date,
          isPaid: paidOverrides[`${item.id}:${dateKey}`] ?? paidKeys.has(paidOccurrenceKey(item.id, dateKey)),
        });
      }
    }

    collected.sort((a, b) => a.date.getTime() - b.date.getTime());
    return collected;
  }, [firstIncomeItem, paymentItems, today, period, paidKeys, paidOverrides]);

  // Unpaid upcoming payments total: paid occurrences are excluded so that
  // marking something paid decreases this figure. The Spending Available
  // figure in PeriodBlock deliberately stays derived from the FULL upcoming
  // total (paid + unpaid), independent of this value.
  const unpaidTotal = rows.reduce((sum, row) => sum + (row.isPaid ? 0 : row.amount), 0);

  const handleTogglePaid = (row: UpcomingPaymentRow) => {
    const nextPaid = !row.isPaid;

    // Optimistic update; revert if the server call fails.
    setPaidOverrides((prev) => ({ ...prev, [row.key]: nextPaid }));

    setPaymentPaid({ budgetItemId: row.budgetItemId, date: row.dateKey, isPaid: nextPaid })
      .then((result) => {
        if (!result.success) {
          setPaidOverrides((prev) => {
            const next = { ...prev };
            delete next[row.key];
            return next;
          });
          notifyUpdateFailed();
        }
      })
      .catch(() => {
        setPaidOverrides((prev) => {
          const next = { ...prev };
          delete next[row.key];
          return next;
        });
        notifyUpdateFailed();
      });
  };

  return (
    <div className="space-y-2 p-4 rounded-xl shadow-[0px_0px_12px_rgba(0,0,0,0.1)] transition-colors bg-card border border-border">
      <div className="flex items-center justify-between m-0 h-7 group">
        <div
          className="flex items-center gap-2 pr-2 transition-all cursor-pointer select-none hover:text-action-blue"
          onClick={() => setIsExpanded(!isExpanded)}
        >
          <span className="font-semibold truncate">
            <WinIcon name="calendar" size={20} className="mr-2" />
            Upcoming
          </span>
          <ChevronRight
            className={`h-5 w-5 flex-shrink-0 transition-transform duration-200 ${isExpanded ? "rotate-90" : "rotate-0"}`}
            strokeWidth={2.5}
          />
        </div>

        {/* Show Total in Header if Collapsed */}
        <div className={`${isExpanded && "hidden pointer-events-none"}`}>
          <AmountPill amount={convertAmountToCurrency(unpaidTotal)} color="blue" />
        </div>
      </div>

      {isExpanded && (
        <>
          <div className="space-y-1 mt-3">
            {rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {firstIncomeItem
                  ? "No payments due in this pay period"
                  : "Add an income item to define your pay period"}
              </p>
            ) : (
              rows.map((row) => {
                const isPastDue = !row.isPaid && row.date.getTime() < today.getTime();
                const pillColor = row.isPaid ? "green" : isPastDue ? "red" : "blue";

                return (
                  <div
                    key={row.key}
                    className="pl-2 py-1 pb-2 text-sm border-b-1 select-none transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => handleTogglePaid(row)}
                        title={row.isPaid ? "Mark unpaid" : "Mark paid"}
                        aria-label={row.isPaid ? "Mark unpaid" : "Mark paid"}
                        aria-pressed={row.isPaid}
                        className={`group mr-3 flex-shrink-0 cursor-pointer p-1.25 rounded-full transition-all ${
                          row.isPaid
                            ? "border-transparent bg-muted hover:bg-destructive-hover hover:border-destructive"
                            : "border-muted-foreground/50 bg-muted hover:bg-success hover:border-success"
                        }`}
                      >
                        {row.isPaid ? (
                          <>
                            <CheckIcon
                              className="size-4.5 text-success group-hover:hidden"
                              strokeWidth={3}
                            />
                            <XIcon
                              className="size-4.5 text-destructive-foreground hidden group-hover:block"
                              strokeWidth={3}
                            />
                          </>
                        ) : (
                          <CheckIcon
                            className="size-4.5 text-success-foreground opacity-0 transition-opacity group-hover:opacity-100"
                            strokeWidth={3}
                          />
                        )}
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate flex items-center gap-1.5">
                          <span className={row.isPaid ? "line-through opacity-60" : ""}>
                            {row.name}
                          </span>
                        </div>
                        <div className="flex text-xs font-medium tracking-wide text-muted-foreground">
                          <Calendar className="size-3.5 mt-0.25 mr-1" />
                          {`${row.date.toLocaleString("default", { month: "short" })} ${getOrdinal(row.date.getDate())}`}
                        </div>
                      </div>
                      <AmountPill
                        amount={convertAmountToCurrency(row.amount)}
                        color={pillColor}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="font-medium">Upcoming total</span>
            <AmountPill amount={convertAmountToCurrency(unpaidTotal)} color="blue" />
          </div>
        </>
      )}
    </div>
  );
}
