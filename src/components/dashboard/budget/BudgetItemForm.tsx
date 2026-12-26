"use client";

import { RefObject, useState } from "react";
import { UpdateItemDraft, CreateItemDraft } from "@/components/dashboard/budget/BudgetCategory";
import { Input } from "@/components/ui/input";
import { Calendar, Trash2, Plus } from "lucide-react";
import { budgetTypeSchema } from "@/db/schema";
import { z } from "zod";
import { FrequencyDialog } from "./FrequencyDialog";
import { capitalizeFirstLetter } from "@/lib/utils";

interface BudgetItemFormProps {
  action: "edit" | "add";
  budgetItem: UpdateItemDraft | CreateItemDraft;
  inputRef?: RefObject<HTMLInputElement | null>;
  onNameChange: (value: string) => void;
  onAmountChange: (value: string) => void;
  onArchive?: () => void;
  type?: z.infer<typeof budgetTypeSchema>;
  onAdd?: () => void;
  onFrequencyChange?: (data: any) => void;
  isFrequencyModified?: boolean;
}

export function BudgetItemForm({
  action,
  budgetItem,
  inputRef,
  onNameChange,
  onAmountChange,
  onArchive,
  type,
  onAdd,
  onFrequencyChange,
  isFrequencyModified
}: BudgetItemFormProps) {
  const [isFrequencyDialogOpen, setIsFrequencyDialogOpen] = useState(false);

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const MAX_LENGTH = 10;

    if ((value === "" || /^\d*\.?\d*$/.test(value)) && value.length <= MAX_LENGTH) {
      onAmountChange?.(value);
    }
  };

  const handleAdd = () => {
    if (!budgetItem.name || !budgetItem.amount) {
      return;
    }
    onAdd?.();
  };

  const handleFrequencyChange = (data: any) => {
    onFrequencyChange?.(data);
    setIsFrequencyDialogOpen(false);
  };

  const frequencyDefaults = {
    frequency: budgetItem.frequency,
    startDate: budgetItem.startDate,
    dayOfWeek: budgetItem.dayOfWeek,
    dayOfMonth: budgetItem.dayOfMonth,
    dayOfMonthIsLast: budgetItem.dayOfMonthIsLast,
    secondDayOfMonth: budgetItem.secondDayOfMonth,
    secondDayOfMonthIsLast: budgetItem.secondDayOfMonthIsLast,
  };

  const isAddMode = action === "add";
  const namePlaceholder = isAddMode ? `Add ${type}` : `${type ? capitalizeFirstLetter(type): "Item"} name`;
  const amountPlaceholder = "0.00"

  return (
    <div className="py-2 pb-3 text-sm border-b-1">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-1 min-w-0 gap-2 mr-1">
          <Input
            type="text"
            ref={inputRef}
            value={budgetItem.name || ""}
            onChange={(e) => onNameChange?.(e.target.value)}
            placeholder={namePlaceholder}
            className="font-medium max-w-48 h-7 px-2 text-sm border-1 focus-visible:ring-0"
          />
          <div 
            className={`p-1.25 hover:text-primary-foreground hover:bg-primary bg-muted ${isFrequencyModified ? "text-action-blue" : "text-muted-foreground"} ${isFrequencyDialogOpen && "text-primary-foreground bg-primary"} rounded-full cursor-pointer transition-all flex-shrink-0`}
            onClick={() => setIsFrequencyDialogOpen(true)}
          >
            <Calendar className="size-4.5" strokeWidth={2} />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            <p className="text-pill-yellow">$</p>
            <Input
            type="text"
            value={budgetItem.amount}
            onChange={handleAmountChange}
            placeholder={amountPlaceholder}
            className="font-medium w-20 h-7 px-1.5 py-1 text-pill-yellow placeholder:text-pill-yellow/60 bg-pill-yellow-bg/15 dark:bg-pill-yellow-bg/20 border-pill-yellow-bg/20 hover:border-pill-yellow-border! focus-visible:border-pill-yellow-border! focus-visible:ring-0 tracking-wider text-sm"
          />
          </div>
          {isAddMode ? (
            <button
              onClick={handleAdd}
              disabled={!budgetItem.name || !budgetItem.amount}
              className="p-1.25 text-action-blue bg-muted hover:text-primary-foreground hover:bg-primary disabled:text-action-blue disabled:bg-muted rounded-full transition-all cursor-pointer flex-shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
              aria-label={`Add ${type}`}
            >
              <Plus className="size-4.5" strokeWidth={2.75} />
            </button>
          ) : (
            onArchive && (
              <button
                onClick={onArchive}
                className="p-1.25 text-destructive bg-muted hover:text-destructive-foreground hover:bg-destructive-hover rounded-full transition-all cursor-pointer flex-shrink-0"
                aria-label="Archive item"
              >
                <Trash2 className="size-4.5" strokeWidth={2} />
              </button>
            )
          )}
        </div>
      </div>
      <FrequencyDialog
        open={isFrequencyDialogOpen}
        onOpenChange={setIsFrequencyDialogOpen}
        itemName={budgetItem.name}
        defaultValues={frequencyDefaults}
        onSave={handleFrequencyChange}
      />
    </div>
  );
}
