"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Pencil, CheckIcon, X as XIcon, Trash2, TriangleAlert, Plus, Loader2 } from "lucide-react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BudgetItem } from "./BudgetItem";
import { BudgetItemForm } from "./BudgetItemForm";
import { AmountPill } from "@/components/AmountPill";
import { batchUpdateBudgetItems, batchCreateBudgetItems, updateBudgetCategory } from "@/app/actions/budgetActions";
import { notifyUpdateFailed } from "@/components/UpdateFailedToast";
import { budgetTypeSchema, ReadBudgetItemType, CreateBudgetItemType } from "@/db/schema";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BudgetCategoryForm } from "./BudgetCategoryForm";
import { convertAmountToCurrency, getFrequencyMultiplier } from "@/lib/utils";
import { titleColors } from "./BudgetSection";

export type Category = {
  id: number;
  emoji: string;
  name: string;
  type: z.infer<typeof budgetTypeSchema>;
};

export type CategoryEditValueTypes = {
  emoji: string;
  name: string;
}

export type CreateItemDraft = Omit<CreateBudgetItemType, "amount"> & { amount: string, tempId: number };
export type UpdateItemDraft = Omit<ReadBudgetItemType, "amount"> & { amount: string };

let tempIdCounter = -1;

interface BudgetCategoryProps {
  category: Category;
  items: ReadBudgetItemType[];
  title: string;
  isExpanded: boolean;
  isEditing: boolean;
  onToggleExpand: () => void;
  onSetEditing: (isEditing: boolean) => void;
  // Called when a save starts (inFlight=true) so the parent can fingerprint
  // the current server data, and when a save fails (inFlight=false) so the
  // parent can drop its pending marker. On success this is NOT called with
  // false: the parent closes edit mode when the refreshed server props
  // reflect the save (see the fingerprint check in BudgetSection).
  onSaveInFlightChange: (inFlight: boolean) => void;
  // Called when an archive starts (inFlight=true) so the parent records a
  // pending-archive marker, and when an archive fails (inFlight=false) so the
  // parent drops it. On success this is NOT called with false: the archive is
  // considered complete when the refreshed server props no longer include this
  // category in the active view (BudgetSection's absence detection), at which
  // point this component unmounts and its dialog disappears with it.
  onArchiveInFlightChange: (inFlight: boolean) => void;
}

export function BudgetCategory({
  category,
  items,
  title,
  isExpanded,
  isEditing,
  onToggleExpand,
  onSetEditing,
  onSaveInFlightChange,
  onArchiveInFlightChange
}: BudgetCategoryProps) {
  const router = useRouter();
  
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
    isSorting,
  } = useSortable({ id: category.id.toString() });

  const style = {
    transform: CSS.Transform.toString(transform),
    // dnd-kit's `transition` is an inline style that replaces this element's
    // ENTIRE transition property, which would clobber the global theme-swap
    // color transitions defined in globals.css (`* { transition-property: ... }`).
    // It's only needed while a drag is actually in progress, so when idle we
    // leave it unset and let the global rule apply.
    transition: isSorting ? transition : undefined,
    opacity: isDragging ? 0.5 : 1
  };

  const itemsInDB = items
    .filter((item) => !item.isArchived)
    .sort((a, b) => {
      const sortOrderA = a.sortOrder ?? 0;
      const sortOrderB = b.sortOrder ?? 0;
      if (sortOrderA !== sortOrderB) {
        return sortOrderA - sortOrderB;
      }
      return a.id - b.id;
    });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const defaultItem: CreateItemDraft = {
    tempId: tempIdCounter--,
    budgetCategoryId: category.id,
    type: category.type,
    name: "",
    amount: "",
    frequency: "monthly",
    dayOfWeek: null,
    dayOfMonth: 1,
    dayOfMonthIsLast: false,
    secondDayOfMonth: null,
    secondDayOfMonthIsLast: false,
    startDate: today,
    isArchived: false,
  }

  const originalCategoryValues: CategoryEditValueTypes = {
    emoji: category.emoji,
    name: category.name
  }

  const [itemEditValues, setItemEditValues] = useState<Record<number, UpdateItemDraft>>({});
  const [categoryEditValues, setCategoryEditValues] = useState<CategoryEditValueTypes>(originalCategoryValues);
  
  const [showArchiveDialog, setShowArchiveDialog] = useState(false);
  const [showUnfinishedItemDialog, setShowUnfinishedItemDialog] = useState(false);
  // Save loading state: kept true after the server actions resolve; the parent
  // closes edit mode when the refreshed props show the saved data, and the
  // [isEditing] effect below clears this.
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Archive loading state: the archive dialog closes immediately on confirm;
  // this flag turns the card's trash-can icon into a red spinner (not clickable,
  // forbidden cursor) until the refreshed server props drop the category from the
  // active view, which unmounts this component.
  const [isArchiving, setIsArchiving] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  
  const [newItems, setNewItems] = useState<CreateItemDraft[]>([]);
  const [newItem, setNewItem] = useState<CreateItemDraft>(defaultItem);

  const newItemInputRef = useRef<HTMLInputElement>(null);

  const itemsToBeArchivedCount = useMemo(
    () => Object.values(itemEditValues).filter(i => i.isArchived).length,
    [itemEditValues]
  );

  const activeItemsCount = useMemo(
    () => itemsInDB.length - itemsToBeArchivedCount + newItems.length,
    [itemsInDB.length, itemsToBeArchivedCount, newItems.length]
  );

  const isEmpty = activeItemsCount === 0;
  const itemNotAdded = newItem.name.length > 0;

  function normalizeItemForCompare(item: ReadBudgetItemType): UpdateItemDraft {
    return {
      ...item,
      amount: (item.amount / 100).toFixed(2),
    };
  }

  function isItemEdited(
    original: ReadBudgetItemType,
    edited: UpdateItemDraft
  ): boolean {
    const normalized = normalizeItemForCompare(original);

    const getDateRes = (d: Date | string | undefined | null) => 
      d ? new Date(d).getTime() : 0;

    return (
      normalized.name !== edited.name ||
      normalized.amount !== edited.amount ||
      normalized.frequency !== edited.frequency ||
      normalized.dayOfWeek !== edited.dayOfWeek ||
      normalized.dayOfMonth !== edited.dayOfMonth ||
      normalized.dayOfMonthIsLast !== edited.dayOfMonthIsLast ||
      normalized.secondDayOfMonth !== edited.secondDayOfMonth ||
      normalized.secondDayOfMonthIsLast !== edited.secondDayOfMonthIsLast ||
      getDateRes(normalized.startDate) !== getDateRes(edited.startDate) ||
      edited.isArchived === true
    );
  }

  const hasItemEdits = itemsInDB.some(item => {
    const edited = itemEditValues[item.id];
    if (!edited) return false;
    return isItemEdited(item, edited);
  });

  const hasNewItems = newItems.length > 0;

  const hasCategoryEdits = 
    category.emoji !== categoryEditValues.emoji ||
    category.name !== categoryEditValues.name;

  const hasAnyEdits = hasItemEdits || hasNewItems || hasCategoryEdits;

  const canUndo = itemsInDB.length > 0 && hasAnyEdits;

  const getDateRes = (d: Date | string | undefined | null) => 
    d ? new Date(d).getTime() : 0;

  function isFrequencyModified(
    original: CreateItemDraft | ReadBudgetItemType, 
    draft: CreateItemDraft | UpdateItemDraft
  ): boolean {
    return (
      original.frequency !== draft.frequency ||
      original.dayOfWeek !== draft.dayOfWeek ||
      original.dayOfMonth !== draft.dayOfMonth ||
      original.dayOfMonthIsLast !== draft.dayOfMonthIsLast ||
      original.secondDayOfMonth !== draft.secondDayOfMonth ||
      original.secondDayOfMonthIsLast !== draft.secondDayOfMonthIsLast ||
      getDateRes(original.startDate) !== getDateRes(draft.startDate)
    );
  }

  function toCents(amount: number | string): number {
    return typeof amount === "string"
      ? Math.round(Number(amount) * 100)
      : amount;
  }

  const totalAmount = useMemo(() => {
    if (!isEditing) {
      return itemsInDB.reduce((sum, item) => {
        return sum + toCents(item.amount) * getFrequencyMultiplier(item);
      }, 0);
    }

    return [
      ...itemsInDB.map(item => itemEditValues[item.id] ?? item),
      ...newItems,
    ]
      .filter(item => !item.isArchived)
      .reduce((sum, item) => {
        return (
          sum +
          toCents(item.amount) * getFrequencyMultiplier(item)
        );
      }, 0);
  }, [itemsInDB, itemEditValues, newItems]);

  const resetNewItem = () => {
    setNewItem(defaultItem);
  }

  const initializeEditState = () => {
    const initialValues: Record<number, UpdateItemDraft> = {};
    itemsInDB.forEach((item) => {
      initialValues[item.id] = {
        ...item,
        amount: (item.amount / 100).toFixed(2),
      };
    });
    setItemEditValues(initialValues);
    setCategoryEditValues({
      emoji: category.emoji,
      name: category.name
    });
  }

  const closeEditState = () => {
    onSetEditing(false);
  }

  const toggleIsEditing = () => {
    if (canUndo && isEditing) {
      // User clicked "Undo" button
      // We want to reset and close.
      onSetEditing(false); 
      return;
    }

    if (isEmpty) return;

    if (!isEditing) {
      // User clicked "Edit" button
      onSetEditing(true);
      return;
    }
    
    // Fallback
    onSetEditing(!isEditing);
  };

  /**
   * The actual logic to save to DB.
   * This ignores the current 'newItem' input state and only saves 'newItems' list + edits.
   */
  const executeSave = async () => {
    // Double-submit guard while a save is in flight.
    if (isSaving) return;

    if (isEmpty) return;

    if (!hasAnyEdits) {
      closeEditState();
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    // Record a fingerprint of the current server data so the parent can tell
    // when the refreshed props reflect this save.
    onSaveInFlightChange(true);

    const updates = Object.values(itemEditValues).map((item) => {
      const amountInCents = Math.round(parseFloat(item.amount) * 100);
      return {
        id: item.id,
        name: item.name || undefined,
        amount: isNaN(amountInCents) ? 0 : amountInCents,
        isArchived: item.isArchived,
        frequency: item.frequency,
        startDate: item.startDate ? new Date(item.startDate) : undefined, 
        dayOfWeek: item.dayOfWeek,
        dayOfMonth: item.dayOfMonth,
        dayOfMonthIsLast: item.dayOfMonthIsLast,
        secondDayOfMonth: item.secondDayOfMonth,
        secondDayOfMonthIsLast: item.secondDayOfMonthIsLast,
      };
    });

    const itemsToCreate: CreateBudgetItemType[] = newItems.map((item) => {
      const amountInCents = Math.round(parseFloat(item.amount) * 100);
      return {
        budgetCategoryId: category.id,
        type: category.type,
        name: item.name || "",
        amount: isNaN(amountInCents) ? 0 : amountInCents,
        frequency: item.frequency,
        startDate: item.startDate ? new Date(item.startDate) : new Date(),
        dayOfWeek: item.dayOfWeek,
        dayOfMonth: item.dayOfMonth ?? undefined,
        dayOfMonthIsLast: item.dayOfMonthIsLast,
        secondDayOfMonth: item.secondDayOfMonth ?? undefined,
        secondDayOfMonthIsLast: item.secondDayOfMonthIsLast,
        sortOrder: item.sortOrder,
        isArchived: item.isArchived
      };
    });

    const categoryHasChanged =
      originalCategoryValues.emoji !== categoryEditValues.emoji ||
      originalCategoryValues.name !== categoryEditValues.name;

    const categoryUpdate =
      categoryHasChanged
      ? updateBudgetCategory({
            id: category.id,
            emoji: categoryEditValues.emoji,
            name: categoryEditValues.name,
          })
        : Promise.resolve({ success: true, data: [] });

    const [updateResult, createResult, categoryResult] = await Promise.all([
      updates.length > 0 ? batchUpdateBudgetItems(updates) : Promise.resolve({ success: true, data: [] }),
      itemsToCreate.length > 0 ? batchCreateBudgetItems(itemsToCreate) : Promise.resolve({ success: true, data: [] }),
      categoryUpdate,
    ]);

    if (updateResult.success && createResult.success && categoryResult.success) {
      // Do NOT close edit mode here. Keep the spinner visible until the parent
      // detects the saved data in the refreshed server props (fingerprint check
      // in BudgetSection), so there is no gap of stale view-mode UI.
      router.refresh();
    } else {
      const errorMessage = 
        (updateResult.success === false && 'error' in updateResult ? updateResult.error : undefined) ||
        (createResult.success === false && 'error' in createResult ? createResult.error : undefined) ||
        (categoryResult.success === false && 'error' in categoryResult ? categoryResult.error : undefined) ||
        "Failed to save category";
      console.error("Failed to save category:", errorMessage);
      notifyUpdateFailed();
      setSaveError(errorMessage);
      setIsSaving(false);
      // Drop the parent's pending marker so a late refresh can't be mistaken
      // for this failed save landing.
      onSaveInFlightChange(false);
    }
  };

  /**
   * Wrapper for the Save Button
   * Checks for unfinished items before calling executeSave
   */
  const handleSave = () => {
    if (itemNotAdded) {
      setShowUnfinishedItemDialog(true);
      return;
    }
    executeSave();
  };

  /**
   * Handles the "Red X" (Discard) in the Unfinished Item Dialog
   */
  const handleDiscardAndSave = () => {
    setShowUnfinishedItemDialog(false);
    resetNewItem(); // Clear the text input
    executeSave(); // Proceed with saving the rest
  };

  const handleItemNameChange = (itemId: number, value: string) => {
    setItemEditValues((prev) => ({
      ...prev,
      [itemId]: { ...prev[itemId], name: value },
    }));
  };

  const handleItemAmountChange = (itemId: number, value: string) => {
    if (value === "" || /^\d*\.?\d*$/.test(value)) {
      setItemEditValues((prev) => ({
        ...prev,
        [itemId]: { ...prev[itemId], amount: value },
      }));
    }
  };

  const handleItemArchive = (itemId: number) => {
    setItemEditValues((prev) => ({
      ...prev,
      [itemId]: { ...prev[itemId], isArchived: true },
    }));
  };

  const handleCreateNewItem = () => {
    if (!newItem.name || !newItem.amount) {
      return;
    }
    setNewItems((prev) => [...prev, { ...newItem }]);
    resetNewItem();
  };

  const handleNewItemNameChange = (value: string) => {
    setNewItem((prev) => ({ ...prev, name: value }));
  };

  const handleNewItemAmountChange = (value: string) => {
    if (value === "" || /^\d*\.?\d*$/.test(value)) {
      setNewItem((prev) => ({ ...prev, amount: value }));
    }
  };

  const handleRemoveNewItem = (tempId: number) => {
    setNewItems((prev) => prev.filter((item) => item.tempId !== tempId));
  };

  const handleItemFrequencyChange = (itemId: number, data: any) => {
    setItemEditValues((prev) => ({
      ...prev,
      [itemId]: { ...prev[itemId], ...data },
    }));
  };

  const handleNewListItemFrequencyChange = (tempId: number, data: any) => {
    setNewItems((prev) =>
      prev.map((item) =>
        item.tempId === tempId ? { ...item, ...data } : item
      )
    );
  };

  const handleNewInputFrequencyChange = (data: any) => {
    setNewItem((prev) => ({ ...prev, ...data }));
  };

  const handleArchiveCategory = async () => {
    // Double-submit guard while an archive is in flight.
    if (isArchiving) return;

    setIsArchiving(true);
    setArchiveError(null);
    // Close the dialog immediately; the card's trash-can icon becomes the
    // loading indicator (red spinner, forbidden cursor) until the archive
    // lands and the card unmounts.
    setShowArchiveDialog(false);
    // Record the pending archive in the parent. It detects completion when the
    // refreshed server props no longer include this category in the active view.
    onArchiveInFlightChange(true);

    const result = await updateBudgetCategory({
      id: category.id,
      isArchived: true,
    });

    if (result.success) {
      // Keep isArchiving true: the spinner trash icon stays visible until the
      // parent's absence detection lands and this card unmounts.
      router.refresh();
    } else {
      console.error("Failed to archive category:", result.error);
      notifyUpdateFailed();
      setArchiveError(result.error || "Failed to archive category");
      setIsArchiving(false);
      // Drop the parent's pending marker so a late refresh can't be mistaken
      // for this failed archive landing.
      onArchiveInFlightChange(false);
    }
  };

  function toggleIsExpanded() {
    if (!isEditing) {
      onToggleExpand();
    }
  }

  const handleKeepEditing = () => {
    setShowUnfinishedItemDialog(false);

    setTimeout(() => {
      newItemInputRef.current?.focus();
    }, 10);
  };

  useEffect(() => {
    if (isEditing) {
      // Logic from your old toggleIsEditing
      initializeEditState();
    } else {
      // Logic from your old closeEditState
      // We reset the form data when editing stops
      setNewItems([]);
      setNewItem(defaultItem);
      setItemEditValues({});
      // Editing stopped because the save landed (parent closed edit mode)
      // or the user cancelled - either way the loading state is done.
      setIsSaving(false);
      setSaveError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing]);

  return (
    <div 
      ref={setNodeRef}
      style={style}
      className={`space-y-2 p-4 rounded-xl shadow-[0px_0px_12px_rgba(0,0,0,0.1)] transition-colors bg-card border border-border ${isDragging && "border-1 border-primary/50 shadow-primary/25"}`}
    >
      {/* Category Header - Clickable */}
      <div className="flex items-center justify-between m-0 h-7">
        <div 
          className={`flex items-center gap-2 pr-2 transition-all relative ${!isEditing && "hover:text-action-blue"} ${isEditing ? "cursor-default" : "cursor-pointer"} select-none`}
          onClick={toggleIsExpanded}
        >
          
          {isEditing ? (
            <div className="flex items-center gap-2">
              <BudgetCategoryForm 
                category={{
                  ...category,
                  emoji: categoryEditValues.emoji,
                  name: categoryEditValues.name,
                }}
                action="edit"
                onChange={setCategoryEditValues}
                onClose={() => null}
                dragHandleProps={isEditing ? { ...attributes, ...listeners } : undefined}
              />
              <div 
                className={`text-sm text-destructive p-1.25 bg-muted hover:text-destructive-foreground hover:bg-destructive-hover rounded-full transition-all ${isArchiving ? "cursor-not-allowed pointer-events-none opacity-75" : "cursor-pointer"}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isArchiving) return;
                  setArchiveError(null);
                  setShowArchiveDialog(true);
                }}
                aria-disabled={isArchiving || undefined}
                aria-label="Archive category"
              >
                {isArchiving ? (
                  <Loader2 className="size-4.5 animate-spin text-destructive" strokeWidth={2} />
                ) : (
                  <Trash2 className="size-4.5" strokeWidth={2} />
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="font-semibold truncate">
                <span className={`${category.emoji && "mr-2"} text-xl`}>{category.emoji}</span>
                {category.name}
              </span>
              <ChevronRight className={`h-5 w-5 flex-shrink-0 transition-all ${(isExpanded) ? "rotate-90" : "rotate-0"}`} strokeWidth={2.5} />
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 relative">
          {isExpanded && !isEditing && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleIsEditing();
              }}
              disabled={isSaving}
              className={`p-1.5 bg-muted rounded-full transition-all ${isEmpty || isSaving ? "text-muted-foreground cursor-not-allowed opacity-50" : "hover:text-primary-foreground hover:bg-primary cursor-pointer"} absolute right-0`}
              aria-label="Edit category"
            >
              <Pencil className="size-4" strokeWidth={2.25} />
            </button>
          )}
          {isEditing && (
            <div className="flex items-center gap-2 absolute right-0">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  toggleIsEditing();
                }}
                className={`p-1.25 bg-muted text-destructive rounded-full transition-all ${canUndo ? "cursor-pointer hover:text-destructive-foreground hover:bg-destructive-hover" : "hidden"}`}
                aria-label="Cancel editing"
              >
                <XIcon className="size-4.5" strokeWidth={2.5} />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleSave();
                }}
                disabled={isSaving}
                className={`p-1.25 bg-muted rounded-full transition-all ${isSaving ? "cursor-not-allowed text-success" : isEmpty ? "cursor-not-allowed text-muted-foreground opacity-50" : "cursor-pointer text-success hover:text-success-foreground hover:bg-success"}`}
                aria-label="Save changes"
              >
                {isSaving ? (
                  <Loader2 className="size-4.5 animate-spin text-success" strokeWidth={3} />
                ) : (
                  <CheckIcon className="size-4.5" strokeWidth={3} />
                )}
              </button>
            </div>
          )}
          <AmountPill amount={convertAmountToCurrency(totalAmount)} color={titleColors[title]} className={`${isExpanded && "hidden"}`} />
        </div>
      </div>

      {/* Save error - cleared when editing restarts or the next save begins */}
      {saveError && (
        <p className="text-xs font-medium text-destructive">{saveError}</p>
      )}

      {/* Archive error - cleared when the archive dialog reopens or the next
          archive begins */}
      {archiveError && (
        <p className="text-xs font-medium text-destructive">{archiveError}</p>
      )}

      {/* Items - Only show when expanded */}
      {isExpanded && (
        <>
          {(isExpanded || isEditing) && (
            <div className="space-y-1 mt-3">
              {itemsInDB.map((item) => {
                if (isEditing) {
                  const editItem = itemEditValues[item.id];
                  // Skip archived items in edit mode
                  if (!editItem || editItem.isArchived) {
                    return null;
                  }
                  return (
                    <BudgetItemForm
                      key={item.id}
                      action="edit"
                      budgetItem={editItem}
                      type={category.type}
                      onNameChange={(value) => handleItemNameChange(item.id, value)}
                      onAmountChange={(value) => handleItemAmountChange(item.id, value)}
                      onArchive={() => handleItemArchive(item.id)}
                      onFrequencyChange={(data) => handleItemFrequencyChange(item.id, data)}
                      isFrequencyModified={isFrequencyModified(item, editItem)}
                    />
                  );
                }
                return (
                  <BudgetItem
                    key={item.id}
                    item={item}
                  />
                );
              })}
              {isEditing && newItems.map((newItem) => (
                <BudgetItemForm
                  key={newItem.tempId}
                  action="edit"
                  budgetItem={newItem}
                  type={category.type}
                  onNameChange={(value) => {
                    setNewItems((prev) =>
                      prev.map((item) =>
                        item.tempId === newItem.tempId ? { ...item, name: value } : item
                      )
                    );
                  }}
                  onAmountChange={(value) => {
                    if (value === "" || /^\d*\.?\d*$/.test(value)) {
                      setNewItems((prev) =>
                        prev.map((item) =>
                          item.tempId === newItem.tempId ? { ...item, amount: value } : item
                        )
                      );
                    }
                  }}
                  onArchive={() => handleRemoveNewItem(newItem.tempId)}
                  onFrequencyChange={(data) => handleNewListItemFrequencyChange(newItem.tempId, data)}
                  isFrequencyModified={isFrequencyModified(defaultItem, newItem)}
                />
              ))}
              {isEditing && (
                <BudgetItemForm
                  action="add"
                  budgetItem={newItem}
                  inputRef={newItemInputRef}
                  onNameChange={handleNewItemNameChange}
                  onAmountChange={handleNewItemAmountChange}
                  type={category.type}
                  onAdd={handleCreateNewItem}
                  onFrequencyChange={handleNewInputFrequencyChange}
                  isFrequencyModified={isFrequencyModified(defaultItem, newItem)}
                />
              )}
            </div>
          )}

          <div className="pt-1">
            <div className="flex items-center justify-between">
              <span className="font-medium">Monthly total</span>
              <AmountPill amount={convertAmountToCurrency(totalAmount)} color={titleColors[title]} />
            </div>
          </div>
        </>
      )}

      {/* Archive Confirmation Dialog */}
      <Dialog open={showArchiveDialog} onOpenChange={setShowArchiveDialog}>
        <DialogContent showCloseButton={false} className="sm:max-w-xs max-w-xs min-w-0 gap-2">
          <DialogHeader>
            <div className="flex justify-center">
              <div className="p-2 rounded-full bg-warning-bg/15 dark:bg-warning-bg/20">
                <TriangleAlert className="size-7 text-warning" strokeWidth={2.5} />
              </div>
            </div>
            <DialogTitle className="text-center text-xl">Are you sure?</DialogTitle>
            <DialogDescription className="text-center text-md mb-1">
              Archiving <b>{categoryEditValues.name}</b> will
              <br />
              archive all its <b>{category.type}{category.type.toString() === "expense" && "s"}</b>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:justify-center justify-center sm:flex-row flex-row gap-2 mt-2">
            <div
              onClick={() => setShowArchiveDialog(false)}
              className="p-1.5 mr-2 text-destructive bg-muted hover:text-destructive-foreground hover:bg-destructive-hover rounded-full transition-all cursor-pointer"
            >
              <XIcon className="size-7" strokeWidth={2.75} />
            </div>
            <div
              onClick={handleArchiveCategory}
              className="p-1.5 text-success bg-muted hover:text-success-foreground hover:bg-success rounded-full transition-all cursor-pointer"
            >
              <CheckIcon className="size-7" strokeWidth={3} />
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Unfinished Item Warning Dialog */}
      <Dialog open={showUnfinishedItemDialog} onOpenChange={setShowUnfinishedItemDialog}>
        <DialogContent showCloseButton={false} className="sm:max-w-xs max-w-xs min-w-0 gap-2">
          <DialogHeader>
            <div className="flex justify-center">
              <div className="p-2 rounded-full bg-warning-bg/15 dark:bg-warning-bg/20">
                <TriangleAlert className="size-7 text-warning" strokeWidth={2.5} />
              </div>
            </div>
            <DialogTitle className="text-center text-xl">Unfinished item</DialogTitle>
            <DialogDescription className="text-center text-md mb-1">
              You have a new item <b><i>{newItem.name}</i></b> that isn&apos;t added yet. 
            </DialogDescription>
            <DialogDescription className="text-center text-md mb-4">
              <span className="flex flex-col items-center">
                <i>Tip: You need to press</i>
                <span className="flex">
                  <span
                    className="p-1.25 mr-2 flex-1 text-action-blue bg-muted rounded-full flex-shrink-0"
                  >
                    <Plus className="size-4.5" strokeWidth={2.75} />
                  </span>
                  <i>to add it</i>
                </span>
              </span>
            </DialogDescription>
            <DialogDescription className="text-center text-md mb-2">
              Do you want to finish it?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:justify-center justify-center sm:flex-row flex-row gap-2 mt-2">
            {/* Red X: No, I don't want to finish it. Discard and Save. */}
            <div
              onClick={handleDiscardAndSave}
              className="p-1.5 mr-2 text-destructive bg-muted hover:text-destructive-foreground hover:bg-destructive-hover rounded-full transition-all cursor-pointer"
            >
              <XIcon className="size-7" strokeWidth={2.75} />
            </div>
            {/* Green Check: Yes, I want to finish it. Close dialog and stay in edit mode. */}
            <div
              onClick={handleKeepEditing}
              className="p-1.5 text-success bg-muted hover:text-success-foreground hover:bg-success rounded-full transition-all cursor-pointer"
            >
              <CheckIcon className="size-7" strokeWidth={3} />
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}