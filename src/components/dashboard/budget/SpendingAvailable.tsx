import { AmountPill } from "@/components/AmountPill";
import { convertAmountToCurrency } from "@/lib/utils";

interface SpendingAvailableProps {
  amount: number;
}

export function SpendingAvailable({ amount }: SpendingAvailableProps) {
  return (
    <div className="flex items-center justify-between p-3 sm:p-4 rounded-xl shadow-[0px_0px_12px_rgba(0,0,0,0.1)] bg-pill-green-bg/10 dark:bg-pill-green-bg/15 border border-pill-green-bg/30">
      <span className="font-semibold text-pill-green">
        <span className="mr-2 text-xl">💸</span>
        Spending available:
      </span>
      <AmountPill amount={convertAmountToCurrency(amount)} color="green" />
    </div>
  );
}
