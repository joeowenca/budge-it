"use client";

import { useMemo, useState } from "react";
import { SpendingAvailable } from "./SpendingAvailable";
import { UpcomingPayments } from "./UpcomingPayments";
import { ThisNextToggle, type ThisNextView } from "./ThisNextToggle";
import { ReadBudgetItemType } from "@/db/schema";
import { formatPeriodLabel, getOccurrencesInPeriod, getPayPeriod, type PayPeriod } from "@/lib/utils";

interface PeriodBlockProps {
  /**
   * The FIRST income item (as displayed in the Income section). Its frequency
   * defines the pay period shown by this block.
   */
  firstIncomeItem: ReadBudgetItemType | null;
  /**
   * All expense + savings budget items (archived filtering happens in the
   * derived calculations below).
   */
  paymentItems: ReadBudgetItemType[];
  /**
   * "<budgetItemId>:<date>" keys of occurrences the user has marked paid.
   */
  paidKeys: Set<string>;
}

/**
 * The "Period" heading (with its This | Next toggle), the period label,
 * spending available, and the upcoming payments list. Selecting "Next"
 * re-derives everything for the following pay period.
 */
export function PeriodBlock({ firstIncomeItem, paymentItems, paidKeys }: PeriodBlockProps) {
  const [view, setView] = useState<ThisNextView>("this");

  // The next period starts exactly at the current period's end boundary (the
  // next income date), so passing that date in as "today" resolves to it.
  const period: PayPeriod | null = useMemo(() => {
    if (!firstIncomeItem) return null;
    const current = getPayPeriod(firstIncomeItem);
    return view === "next" ? getPayPeriod(firstIncomeItem, current.end) : current;
  }, [firstIncomeItem, view]);

  // When previewing the NEXT period, the year is omitted from the range.
  const periodLabel = period
    ? formatPeriodLabel(period.start, period.end, view === "next")
    : null;

  const spendingAvailable = useMemo(() => {
    if (!firstIncomeItem || !period) return 0;
    let periodPaymentsTotal = 0;
    for (const item of paymentItems) {
      if (item.isArchived) continue;
      periodPaymentsTotal += getOccurrencesInPeriod(item, period.start, period.end).length * item.amount;
    }
    return firstIncomeItem.amount - periodPaymentsTotal;
  }, [firstIncomeItem, paymentItems, period]);

  return (
    <>
      <div className="px-1">
        <div className="flex items-center w-full">
          <h2 className="text-2xl flex-1 font-bold">Period</h2>
          <ThisNextToggle value={view} onChange={setView} />
        </div>
        {firstIncomeItem && (
          <div className="flex items-center w-full mt-1">
            <p className="text-sm font-medium tracking-wide text-muted-foreground flex-1">
              {firstIncomeItem.name || "No label"}
            </p>
            {periodLabel && (
              <p className="text-sm font-medium tracking-wide text-muted-foreground">{periodLabel}</p>
            )}
          </div>
        )}
      </div>
      <SpendingAvailable amount={spendingAvailable} />
      <UpcomingPayments
        firstIncomeItem={firstIncomeItem}
        paymentItems={paymentItems}
        period={period}
        paidKeys={paidKeys}
      />
    </>
  );
}
