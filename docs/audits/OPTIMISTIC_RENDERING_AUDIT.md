# Optimistic Rendering Audit

Audited: 2026-02-19. Covers every UI action that writes to the DB.

## Current data flow (the root cause)

Server component `Budget` (src/components/dashboard/budget/Budget.tsx) fetches
categories/items/paid-keys via server actions and passes them down as props.
Client components call server actions, then `router.refresh()` — a full server
re-render — before the new data appears in **view mode**. There is no client-side
cache (no TanStack Query/SWR, no `useOptimistic`).

Two flows already implement optimistic rendering with the pattern:
*local overlay state → render from it → server reconciles via refresh, or revert
on failure.* Extend that pattern rather than introducing a new architecture.

## Already optimistic ✅

| Flow | Component | Mechanism |
|---|---|---|
| Drag-reorder categories | `BudgetSection` | `optimisticOrder` state, server-key reconciliation, debounced flush, revert on failure |
| Toggle payment paid | `UpcomingPayments` | `paidOverrides` state, revert on failure |
| Theme toggle | `ThemeToggle` | immediate DOM/localStorage toggle, fire-and-forget persist (no revert UI, low stakes) |
| Item edits *during edit mode* | `BudgetCategory` | edits are live local state (`itemEditValues`, `newItems`) — but view mode only catches up after save + refresh |

## Not optimistic ❌ — audit items

Each item: current flow → what optimistic rendering needs.

### 1. Add BudgetCategory
- **Files:** `BudgetCategoryForm.tsx` (add mode, `handleSubmit`), `BudgetSection.tsx`
- **Current:** await `createBudgetCategory` → spinner → `router.refresh()`. New category invisible until refresh lands.
- **Needs:** a `pendingCategories` overlay in `BudgetSection` (keyed by negative tempId, like `tempIdCounter` in `BudgetCategory.tsx`). Render them appended to the section; drop/reconcile when server data refreshes. Handle the server's idempotency error ("Category already exists") by removing the pending row and showing the error.
- **Also update:** the section's per-category `AmountPill` totals are derived from server props — decide whether pending categories affect totals (they have no items, so totals are unchanged; category count/empty-state text is affected).
- **Effort:** small. Good first batch.

### 2. Archive BudgetCategory (Trash2 in edit mode)
- **Files:** `BudgetCategory.tsx` (`handleArchiveCategory`)
- **Current:** await `updateBudgetCategory({isArchived: true})` → `router.refresh()`. Category + all its items stay visible until refresh.
- **Needs:** immediately hide the category card (local "hidden category ids" set in `BudgetSection`, or lift into a shared overlay). The server cascades the archive to all items in a transaction, so hiding the whole card is self-consistent. Revert on failure.
- **Effort:** small–medium (needs cross-component visibility of "which categories are archived", see batch 4 note).

### 3. Edit BudgetItems (name/amount/frequency/date) + archive items
- **Files:** `BudgetCategory.tsx` (`executeSave` → `batchUpdateBudgetItems`)
- **Current:** edits are live *during* edit mode; after save, view-mode rows (`BudgetItem`) and the category/monthly total pills only update after `router.refresh()`.
- **Needs:** on successful save, seed a client-side "display override" map (`itemId → edited fields`) that view mode renders from, cleared/reconciled when refreshed server data arrives. Or: make the save path the single source of truth for view mode (see architectural option below).
- **Effort:** medium.

### 4. Create BudgetItems (+ the cascade when a category is archived)
- **Files:** `BudgetCategory.tsx` (`executeSave` → `batchCreateBudgetItems`)
- **Current:** new items appear instantly in edit mode (local `newItems`), but view mode waits for refresh. Server assigns `sortOrder` (max+1) and validates the category exists.
- **Needs:** same overlay mechanism as item edits; pending rows need tempId → real id replacement when the server response/refresh lands. Note `batchCreateBudgetItems` returns the created rows, so the action response itself carries the real ids — the client can reconcile immediately without waiting for `router.refresh()`.
- **Effort:** medium (shares machinery with item #3).

### 5. Edit BudgetCategory (name/emoji)
- **Files:** `BudgetCategory.tsx` (`executeSave` → `updateBudgetCategory`), `BudgetCategoryForm.tsx`
- **Current:** live during edit mode; view-mode header updates after refresh.
- **Needs:** same overlay as item edits. Smallest of the three because it's a single row per category.
- **Effort:** small, folds naturally into the item-edit batch.

### 6. Sign in / sign up / sign out — N/A
Redirect flows (`redirect("/")` / `redirect("/sign-in")`). No optimistic rendering applies.

### 7. `setPaymentPaid` / sort-order — done ✅ (see above)

## Decisions (locked)

1. **Reconciliation strategy: per-component overlays.** Extend the existing `optimisticOrder`/`paidOverrides` pattern; no client store, no new deps. Cross-component facts (e.g. "category X is archived") are handled by passing the overlay state down as props or via a small shared module if a batch genuinely needs it — revisit only if bookkeeping gets painful.
2. **Failure UI: toast.** Every failed optimistic flow shows a toast at the **bottom-left** of the screen reading **"Update failed, reverted change."** The overlay revert happens immediately on failure; the toast is informational, not a retry prompt. (Replaces the current `console.error`-only behavior.)

## Cross-cutting gaps (apply to every batch)

1. **Failure UI = toast (decided, see above).** Most flows currently `console.error` on `success: false` and leave the user staring at a stale screen. Each batch wires its failure path to the bottom-left toast instead of console-only.
2. **Derived totals go stale together with the data.** `BudgetNet`, per-category `AmountPill`, `UpcomingPayments` period total are all computed from server props in `Budget.tsx`. Any optimistic change to amounts/frequency/archiving must also update these, or the screen shows contradictory numbers until refresh. Decide per batch: derive totals from the merged (optimistic) list, or accept the brief staleness.
3. **Reconciliation strategy: overlays (decided, see above).** Overlay bookkeeping will be duplicated across `BudgetSection`/`BudgetCategory`, and cross-component facts (e.g. "category X is archived" affects `BudgetSection` list + `PeriodBlock`/`UpcomingPayments` payment rows) may need a small shared module — accept the duplication rather than introducing a store.

## Suggested batch order

1. **Batch 1 — Add category** (#1): small, self-contained, establishes the tempId→real-id reconciliation pattern *and* the bottom-left error toast component (batches 2–3 reuse it).
2. **Batch 2 — Archive category** (#2): small, exercises the "hide across components" path.
3. **Batch 3 — Item save path** (#3 + #4 + #5 together): the save button fires all three actions at once (`Promise.all`), so optimistic handling for edits/creates/archives should be designed as one change, not three.
4. **Batch 4 — Failure/rollback polish** (cross-cutting #1): audit that every flow wires failure to the toast; remove remaining console-only error paths.

## Housekeeping spotted during the audit

- `updateCategorySortOrder` (non-batch, `budgetActions.ts`) has **no callers** — dead code; `updateCategorySortOrderBatch` is what `BudgetSection` uses.
- `updateBudgetCategory` calls `revalidatePath("/")` twice (adjacent duplicate lines).
- `Budget.tsx` does 7 sequential-ish server-action fetches per render; every `router.refresh()` re-runs all of them. Fine for now, but if refresh frequency becomes a perf issue, this is the place to look.
