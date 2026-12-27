"use client";

import { useState, useRef, useEffect } from "react";
import { CategoryWithBudgetItems } from "./Budget";
import { BudgetCategory } from "./BudgetCategory";
import type { BudgetType } from "@/db/schema";
import { BudgetCategoryForm } from "./BudgetCategoryForm";
import { Plus } from "lucide-react";
import { AmountPillColorTypes } from "@/components/AmountPill";
import {
  DndContext,
  closestCenter,
  MeasuringStrategy,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useRouter } from "next/navigation";
import { updateCategorySortOrderBatch } from "@/app/actions/budgetActions";
import { notifyUpdateFailed } from "@/components/UpdateFailedToast";

// How long to wait after the last drop before persisting the order.
// Rapid drags within this window collapse into a single network call.
const SORT_FLUSH_DELAY_MS = 500;

// Standalone persist used by the unmount cleanup (no component state touched).
async function persistCategoryOrder(order: string[]) {
  const result = await updateCategorySortOrderBatch(order);
  if (!result.success) {
    console.error("Failed to save category order:", result.error);
    notifyUpdateFailed();
  }
  return result;
}

export const titleColors: Record<string, AmountPillColorTypes> = {
  Income: "blue",
  Expenses: "red",
  Savings: "green"
}

interface BudgetSectionProps {
  title: string;
  categories: CategoryWithBudgetItems[];
  budgetType: BudgetType;
}

export default function BudgetSection({ title, categories, budgetType }: BudgetSectionProps) {
  const [isAdding, setIsAdding] = useState(false);
  // Name of the category most recently created on the server. The add form
  // stays mounted (spinner visible) until this category shows up in the
  // refreshed server props, so the loading state never disappears into a gap
  // before the new category renders. See the render-phase adjustment below.
  const [pendingNewCategoryName, setPendingNewCategoryName] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  // Optimistic category order: set synchronously on drop so the UI reorders
  // instantly instead of waiting for the server round-trip + router.refresh().
  // It's tagged with the server order key it was derived from; if the server
  // order changes (refresh lands, category added, etc.) we fall back to it.
  const [optimisticOrder, setOptimisticOrder] = useState<{ ids: string[]; serverKey: string } | null>(null);
  const [categoryStates, setCategoryStates] = useState<
    Record<string, { isExpanded: boolean; isEditing: boolean }>
  >({});
  // Fingerprint of each category's server data at the moment a save started,
  // keyed by category id. When the fingerprint changes (or the category
  // disappears), the saved data has landed in the refreshed props and the
  // category's edit mode can close. See the render-phase adjustment below.
  const [pendingSaveFingerprints, setPendingSaveFingerprints] = useState<
    Record<string, string>
  >({});
  // Ids of categories whose archive is in flight, keyed by category id. The
  // archive is complete when the category leaves the active view (the server
  // marks it archived; filteredCategories below drops it), at which point the
  // child component unmounts and takes its dialog with it. See the
  // render-phase adjustment below.
  const [pendingArchiveIds, setPendingArchiveIds] = useState<
    Record<string, true>
  >({});

  const router = useRouter();

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Opening the form always starts a fresh attempt and clears any stale
  // pending-create tracking from a previous add.
  const openAddForm = () => {
    setPendingNewCategoryName(null);
    setIsAdding(true);
  };

  // Cancel path (X / Escape) from the add form: drop any pending-create
  // tracking so a late refresh can't close a freshly reopened form.
  const cancelAdding = () => {
    setPendingNewCategoryName(null);
    setIsAdding(false);
  };

  const handleCategoryCreated = (name: string) => {
    setPendingNewCategoryName(name);
  };

  // Stable fingerprint of a category's server data, used to detect when a
  // pending save has landed. Every real save changes it (no-op edits are
  // short-circuited by the child's hasAnyEdits before any action fires).
  const categoryFingerprint = (category: CategoryWithBudgetItems) =>
    JSON.stringify([
      category.name,
      category.emoji,
      category.budgetItems
        .slice()
        .sort((a, b) => a.id - b.id)
        .map((item) => [item.id, item.name, item.amount, item.frequency, item.isArchived]),
    ]);

  // inFlight=true: a save started for this category - record its fingerprint.
  // inFlight=false: the save failed (or was abandoned) - drop the marker so a
  // late refresh can't be mistaken for it landing.
  const handleSaveInFlightChange = (categoryId: string, inFlight: boolean) => {
    if (inFlight) {
      const category = categories.find((c) => c.id.toString() === categoryId);
      if (!category) return;
      setPendingSaveFingerprints((prev) => ({
        ...prev,
        [categoryId]: categoryFingerprint(category),
      }));
    } else {
      setPendingSaveFingerprints((prev) => {
        if (!(categoryId in prev)) return prev;
        const next = { ...prev };
        delete next[categoryId];
        return next;
      });
    }
  };

  // inFlight=true: an archive started for this category - record the marker.
  // inFlight=false: the archive failed - drop the marker so a late refresh
  // can't be mistaken for it landing.
  const handleArchiveInFlightChange = (categoryId: string, inFlight: boolean) => {
    if (inFlight) {
      setPendingArchiveIds((prev) => ({ ...prev, [categoryId]: true }));
    } else {
      setPendingArchiveIds((prev) => {
        if (!(categoryId in prev)) return prev;
        const next = { ...prev };
        delete next[categoryId];
        return next;
      });
    }
  };

  // Once the refreshed server data includes the category we just created,
  // close the add form so the spinner disappears exactly when the category
  // renders. This is React's documented "adjusting state when props change"
  // pattern (setState during render of the same component), not an effect.
  const pendingCategoryRendered =
    pendingNewCategoryName !== null &&
    categories.some(
      (category) => !category.isArchived && category.name === pendingNewCategoryName
    );
  if (pendingCategoryRendered) {
    setPendingNewCategoryName(null);
    setIsAdding(false);
  }

  const filteredCategories = categories.filter((category) => !category.isArchived);

  // Archive completion detection: once the refreshed server props drop a
  // pending-archive category from the active view, the archive has landed.
  // The BudgetCategory for that id unmounts (filteredCategories no longer
  // includes it), taking its archive dialog with it - no stale-UI gap. Same
  // "adjusting state when props change" render-phase pattern as above; detection
  // lives here because this component owns pendingArchiveIds and the categories
  // prop. Keyed by id so multiple categories can be archived back-to-back.
  if (Object.keys(pendingArchiveIds).length > 0) {
    const completedArchiveIds: string[] = [];
    for (const id of Object.keys(pendingArchiveIds)) {
      if (!filteredCategories.some((c) => c.id.toString() === id)) {
        completedArchiveIds.push(id);
      }
    }
    if (completedArchiveIds.length > 0) {
      setPendingArchiveIds((prev) => {
        const next = { ...prev };
        for (const id of completedArchiveIds) delete next[id];
        return next;
      });
      // Edge: archiving while a category is in edit mode - make sure the
      // completion path also clears edit mode (harmless if the card already
      // unmounted; the state map is keyed by id).
      setCategoryStates((prev) => {
        const next = { ...prev };
        for (const id of completedArchiveIds) {
          next[id] = {
            ...(next[id] ?? { isExpanded: false, isEditing: false }),
            isEditing: false,
          };
        }
        return next;
      });
    }
  }

  // Close edit mode for categories whose pending save has landed: if a
  // category with a pending fingerprint has different server data now (or is
  // gone entirely), the update is visible. Same "adjusting state when props
  // change" render-phase pattern as pendingNewCategoryName above - detection
  // lives here because this component owns categoryStates and the categories
  // prop. Never call a child's setState during render; the child clears its
  // own isSaving via its [isEditing] effect when the prop flips.
  if (Object.keys(pendingSaveFingerprints).length > 0) {
    const completedSaveIds: string[] = [];
    for (const [id, fingerprint] of Object.entries(pendingSaveFingerprints)) {
      const category = filteredCategories.find((c) => c.id.toString() === id);
      if (!category || categoryFingerprint(category) !== fingerprint) {
        completedSaveIds.push(id);
      }
    }
    if (completedSaveIds.length > 0) {
      setPendingSaveFingerprints((prev) => {
        const next = { ...prev };
        for (const id of completedSaveIds) delete next[id];
        return next;
      });
      setCategoryStates((prev) => {
        const next = { ...prev };
        for (const id of completedSaveIds) {
          next[id] = {
            ...(next[id] ?? { isExpanded: false, isEditing: false }),
            isEditing: false,
          };
        }
        return next;
      });
    }
  }

  const serverIds = filteredCategories.map((cat) => cat.id.toString());
  const serverOrderKey = serverIds.join(",");

  // While an optimistic reorder is in flight, render from it; otherwise use server order.
  const categoryIds =
    optimisticOrder && optimisticOrder.serverKey === serverOrderKey
      ? optimisticOrder.ids
      : serverIds;

  // Tracks the latest pending order + the flush timer so a burst of drops
  // results in exactly one server call containing the final order.
  const pendingOrderRef = useRef<string[] | null>(null);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const serverOrderKeyRef = useRef(serverOrderKey);

  useEffect(() => {
    serverOrderKeyRef.current = serverOrderKey;
  }, [serverOrderKey]);

  function flushPendingOrder() {
    flushTimerRef.current = null;
    const order = pendingOrderRef.current;
    pendingOrderRef.current = null;
    if (!order) return;

    // The user dragged things back to where the server already has them -
    // skip the network call entirely.
    if (order.join(",") === serverOrderKeyRef.current) return;

    void persistCategoryOrder(order).then((result) => {
      if (result.success) {
        router.refresh();
      } else {
        // Persist failed - revert the optimistic UI back to the server order.
        setOptimisticOrder(null);
      }
    });
  }

  function scheduleFlush() {
    if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    flushTimerRef.current = setTimeout(flushPendingOrder, SORT_FLUSH_DELAY_MS);
  }

  // Flush any pending order when leaving the page so the last drop isn't lost.
  useEffect(() => {
    return () => {
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
      const order = pendingOrderRef.current;
      pendingOrderRef.current = null;
      if (order) void persistCategoryOrder(order);
    };
  }, []);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    
    setActiveId(null);

    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = categoryIds.indexOf(active.id as string);
    const newIndex = categoryIds.indexOf(over.id as string);

    if (oldIndex === -1 || newIndex === -1) {
      return;
    }

    const newOrder = arrayMove(categoryIds, oldIndex, newIndex);

    // Optimistically render the new order immediately, before the DB write.
    setOptimisticOrder({ ids: newOrder, serverKey: serverOrderKey });

    // Persist debounced: rapid drags collapse into one batched write of the
    // final order, so quick repeated drops don't flood the DB/network.
    pendingOrderRef.current = newOrder;
    scheduleFlush();
  };

  const handleDragCancel = () => {
    setActiveId(null);
  };

  const getCategoryState = (id: string, itemsCount: number) => {
    const stored = categoryStates[id];
    if (stored) return stored;

    const isDefaultOpen = itemsCount === 0; 
    return { isExpanded: isDefaultOpen, isEditing: isDefaultOpen };
  };

  const setCategoryState = (id: string, updates: Partial<{ isExpanded: boolean; isEditing: boolean }>) => {
    setCategoryStates((prev) => {
      const current = prev[id] || { isExpanded: false, isEditing: false };

      return {
        ...prev,
        [id]: { ...current, ...updates }
      };
    });
  };

  const activeCategory = filteredCategories.find(c => c.id.toString() === activeId);
  const activeCategoryForDisplay = activeCategory ? {
    id: activeCategory.id,
    emoji: activeCategory.emoji,
    name: activeCategory.name,
    type: activeCategory.type,
  } : null;

  let activeState = { isExpanded: false, isEditing: false };

  if (activeCategory) {
   const itemsCount = activeCategory.budgetItems.length;
   
   const stored = categoryStates[activeCategory.id.toString()];
   if (stored) {
     activeState = stored;
   } else {
     activeState = { 
       isExpanded: itemsCount === 0, 
       isEditing: itemsCount === 0 
     };
   }
}

  return (
    <div className="space-y-2">
      <div className="flex items-center w-full px-1">
        <h3 className="text-xl flex-1 font-bold pt-2">{title}</h3>
      </div>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <SortableContext items={categoryIds} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-3 mb-4">
            {filteredCategories.length === 0 ? (
              <p className="text-sm text-muted-foreground ml-1">No categories yet - add one below!</p>
            ) : (
              categoryIds.map((id) => {
                const category = filteredCategories.find((c) => c.id.toString() === id);
                if (!category) return null;
                const currentState = getCategoryState(category.id.toString(), category.budgetItems.length);

                const categoryForDisplay = {
                  id: category.id,
                  emoji: category.emoji,
                  name: category.name,
                  type: category.type,
                };

                return (
                  <BudgetCategory
                    key={category.id}
                    category={categoryForDisplay}
                    items={category.budgetItems}
                    title={title}
                    isExpanded={currentState.isExpanded}
                    isEditing={currentState.isEditing}
                    onToggleExpand={() => setCategoryState(category.id.toString(), { isExpanded: !currentState.isExpanded })}
                    onSetEditing={(value) => setCategoryState(category.id.toString(), { isEditing: value })}
                    onSaveInFlightChange={(inFlight) => handleSaveInFlightChange(category.id.toString(), inFlight)}
                    onArchiveInFlightChange={(inFlight) => handleArchiveInFlightChange(category.id.toString(), inFlight)}
                  />
                );
              })
            )}
          </div>
        </SortableContext>

        <DragOverlay>
          {activeCategory && activeCategoryForDisplay ? (
            <div className="w-full opacity-75 blur-xs cursor-grabbing">
              <BudgetCategory
                category={activeCategoryForDisplay}
                items={activeCategory.budgetItems}
                title={title}
                isExpanded={activeState.isExpanded}
                isEditing={activeState.isEditing}
                onToggleExpand={() => {}}
                onSetEditing={() => {}}
                onSaveInFlightChange={() => {}}
                onArchiveInFlightChange={() => {}}
              />
            </div>
          ) : null}
        </DragOverlay>

      </DndContext>
      <div className="flex items-center h-9">
        <div
          onClick={openAddForm}
          className={`${isAdding && "hidden"} ml-1 text-action-blue rounded-full bg-muted cursor-pointer hover:text-primary-foreground hover:bg-primary transition-all p-1.25`}
        >
            <Plus className="size-4.5" strokeWidth={2.75} />
        </div>
        {isAdding && (
          <BudgetCategoryForm
            budgetType={budgetType}
            action="add"
            onClose={cancelAdding}
            onCategoryCreated={handleCategoryCreated}
          />
        )}
      </div>
    </div>
  );
}