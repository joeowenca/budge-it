import { BudgetNet } from "./BudgetNet";
import { SpendingAvailable } from "./SpendingAvailable";
import { UpcomingPayments } from "./UpcomingPayments";
import BudgetSection from "./BudgetSection";
import { getBudgetCategories, getBudgetItems } from "@/app/actions/budgetActions";
import { formatPeriodLabel, getFrequencyMultiplier, getPayPeriod, getOccurrencesInPeriod } from "@/lib/utils";

type Category = NonNullable<Awaited<ReturnType<typeof getBudgetCategories>>["data"]>[number];
type BudgetItem = NonNullable<Awaited<ReturnType<typeof getBudgetItems>>["data"]>[number];

export interface CategoryWithBudgetItems extends Category {
  budgetItems: BudgetItem[];
}

export default async function Budget() {
  // 1. Fetch the raw responses (which are objects: { success, data, error })
  const incomeCategoriesRes = await getBudgetCategories({ type: "income" });
  const expenseCategoriesRes = await getBudgetCategories({ type: "expense" });
  const savingsCategoriesRes = await getBudgetCategories({ type: "savings" });

  const incomeItemsRes = await getBudgetItems({ type: "income" });
  const expenseItemsRes = await getBudgetItems({ type: "expense" });
  const savingsItemsRes = await getBudgetItems({ type: "savings" });

  // 2. Extract the data arrays safely (defaulting to [] if something failed)
  const incomeCategories = incomeCategoriesRes.data || [];
  const expenseCategories = expenseCategoriesRes.data || [];
  const savingsCategories = savingsCategoriesRes.data || [];

  const incomeItems = incomeItemsRes.data || [];
  const expenseItems = expenseItemsRes.data || [];
  const savingsItems = savingsItemsRes.data || [];

  // 3. Now .reduce will work because incomeItems is guaranteed to be an array
  const incomeItemsByCategoryId = incomeItems.reduce(
    (acc: any, item: any) => {
      // Note: You might need to update "item.categoryId" to match your DB schema 
      // (Your schema seems to use "budgetCategoryId" based on previous files)
      const catId = item.budgetCategoryId; 
      
      if (!acc[catId]) {
        acc[catId] = [];
      }
      acc[catId].push(item);
      return acc;
    },
    {} as Record<number, typeof incomeItems>
  );

  const expenseItemsByCategoryId = expenseItems.reduce(
    (acc: any, item: any) => {
      const catId = item.budgetCategoryId;
      if (!acc[catId]) {
        acc[catId] = [];
      }
      acc[catId].push(item);
      return acc;
    },
    {} as Record<number, typeof expenseItems>
  );

  const savingsItemsByCategoryId = savingsItems.reduce(
    (acc: any, item: any) => {
      const catId = item.budgetCategoryId;
      if (!acc[catId]) {
        acc[catId] = [];
      }
      acc[catId].push(item);
      return acc;
    },
    {} as Record<number, typeof savingsItems>
  );

  // Combine categories with their items
  const incomeCategoriesWithBudgetItems = incomeCategories.map((category: any) => ({
    ...category,
    budgetItems: incomeItemsByCategoryId[category.id] || [],
  }));

  const expenseCategoriesWithBudgetItems = expenseCategories.map((category: any) => ({
    ...category,
    budgetItems: expenseItemsByCategoryId[category.id] || [],
  }));

  const savingsCategoriesWithBudgetItems = savingsCategories.map((category: any) => ({
    ...category,
    budgetItems: savingsItemsByCategoryId[category.id] || [],
  }));

  const calculateTotal = (items: BudgetItem[]) => {
    return items
      .filter((item) => !item.isArchived) // Ensure archived items aren't counted
      .reduce((sum, item) => {
        return sum + (item.amount * getFrequencyMultiplier(item));
      }, 0);
  };

  const incomeTotalAmount = calculateTotal(incomeItems);
  const expensesTotalAmount = calculateTotal(expenseItems);
  const savingsTotalAmount = calculateTotal(savingsItems);

  // The FIRST income item (as displayed in the Income section) defines the
  // current pay period shown under the "Period" heading.
  let firstIncomeItem: BudgetItem | null = null;
  for (const category of incomeCategoriesWithBudgetItems) {
    if (category.isArchived) continue;
    const categoryItems = category.budgetItems
      .filter((item: BudgetItem) => !item.isArchived)
      .sort((a: BudgetItem, b: BudgetItem) => {
        const orderA = a.sortOrder ?? 0;
        const orderB = b.sortOrder ?? 0;
        return orderA !== orderB ? orderA - orderB : a.id - b.id;
      });
    if (categoryItems.length > 0) {
      firstIncomeItem = categoryItems[0];
      break;
    }
  }

  let periodLabel: string | null = null;
  if (firstIncomeItem) {
    const { start, end } = getPayPeriod(firstIncomeItem);
    periodLabel = formatPeriodLabel(start, end);
  }

  const monthlyLabel = new Date().toLocaleString("default", { month: "long" });



  // "Spending available": the first income item's amount minus every expense /
  // savings occurrence that lands in the current pay period (the same set the
  // Upcoming section lists).
  let spendingAvailable = 0;
  if (firstIncomeItem) {
    const { start, end } = getPayPeriod(firstIncomeItem);
    let periodPaymentsTotal = 0;
    for (const item of [...expenseItems, ...savingsItems]) {
      if (item.isArchived) continue;
      periodPaymentsTotal += getOccurrencesInPeriod(item, start, end).length * item.amount;
    }
    spendingAvailable = firstIncomeItem.amount - periodPaymentsTotal;
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 min-h-0">
        <div className="h-full lg:overflow-y-auto px-3 sm:px-5 py-5">
          <div className="space-y-6 mt-4">
            <div className="px-1">
              <div className="flex items-center w-full">
                <h2 className="text-2xl flex-1 font-bold">Period</h2>
              </div>
              {periodLabel && (
                <p className="text-sm font-medium tracking-wide text-muted-foreground">{periodLabel}</p>
              )}
            </div>
            <SpendingAvailable amount={spendingAvailable} />
            <UpcomingPayments
              firstIncomeItem={firstIncomeItem}
              paymentItems={[...expenseItems, ...savingsItems]}
            />
            <div className="px-1">
              <hr></hr>
              <div className="flex items-center w-full pt-4">
                <h2 className="text-2xl flex-1 font-bold">Month</h2>
              </div>
              <p className="text-sm font-medium tracking-wide text-muted-foreground">{monthlyLabel}</p>
            </div>
            <BudgetNet 
              incomeTotal={incomeTotalAmount} 
              expensesTotal={expensesTotalAmount} 
              savingsTotal={savingsTotalAmount} 
            />
            <BudgetSection title="Income" categories={incomeCategoriesWithBudgetItems} budgetType="income" />
            <BudgetSection title="Expenses" categories={expenseCategoriesWithBudgetItems} budgetType="expense" />
            <BudgetSection title="Savings" categories={savingsCategoriesWithBudgetItems} budgetType="savings" />
          </div>
        </div>
      </div>
    </div>
  );
}