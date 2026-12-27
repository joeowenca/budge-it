# Plan: Loading State for Archive Category (`handleArchiveCategory`)

**Scope:** One UI action — the Trash2 button in `BudgetCategory` edit mode, which opens the
"Are you sure?" dialog whose check confirm calls `updateBudgetCategory({ id, isArchived: true })`.

**Goal:** Eliminate the stale-UI gap: today, on success the dialog closes immediately and the
category card stays visible until `router.refresh()` lands. After this change, the UI must
communicate "archiving in flight" continuously until the category actually disappears from view.

This is "Batch 2" from `LOADING_STATE_AUDIT.md`. It reuses the completion-detection mechanism
established in `PLAN_CATEGORY_SAVE_LOADING.md` (fingerprint / absence-detection in
`BudgetSection`).

## Current behavior (verify before changing)

- `BudgetCategory.tsx:442` `handleArchiveCategory`: awaits `updateBudgetCategory`, on success
  closes the dialog + `router.refresh()`; on failure only `console.error`s. No guard, no spinner.
- Trash2 trigger (`BudgetCategory.tsx` ~line 514) and dialog confirm button (custom div,
  ~line 679): no disabled/pending state.
- Server side: `Budget.tsx` skips archived categories when building the `categories` prop —
  **the category's absence from props is the natural completion signal.**

## Changes

### 1. `BudgetCategory.tsx` — pending archive state

- [ ] Add `const [isArchiving, setIsArchiving] = useState(false);`
- [ ] Guard `handleArchiveCategory`: `if (isArchiving) return;` at the top (double-submit guard).
- [ ] While `isArchiving`:
  - [ ] Confirm button (CheckIcon div, ~line 679): swap icon for `Loader2` spin animation,
        ignore clicks (guard handles it, but also add `pointer-events-none` or aria-disabled for clarity).
  - [ ] Cancel button (XIcon div, ~line 674): disable or hide so the user can't close the dialog mid-flight.
  - [ ] Dialog `onOpenChange` must not let the user close via backdrop/escape while pending
        (Dialog is controlled by `showArchiveDialog`; keep it open until completion).
- [ ] On success: do **not** close the dialog immediately. Notify the parent
        (`onArchivePending?: (categoryId: string, pending: boolean) => void` or reuse the
        same notification prop from the save plan) and keep the dialog open with the spinner.
        Call `router.refresh()` from the notification path or here — either works since
        completion is prop-derived.
- [ ] On failure: `setIsArchiving(false)`, re-enable controls, surface the error (inline for now;
        wire to the shared toast in Batch 3 of `LOADING_STATE_AUDIT.md`).

### 2. `BudgetSection.tsx` — completion detection

Two possible detection strategies — **pick one during implementation, prefer (a):**

- **(a) Absence detection (simplest, matches server behavior):** when the child signals
  "archiving started for category X", record the pending id. During render, if X is no longer
  present in the `categories` prop → the archive landed → clear the pending marker and signal
  the child to close its dialog (parent-driven close: pass an `isArchiving`-aware close callback
  down, or lift the dialog open state). Since archived categories are dropped server-side
  (`Budget.tsx` skip filter), absence *is* the completion signal.
- **(b) Fingerprint detection:** same mechanism as `PLAN_CATEGORY_SAVE_LOADING.md` — record a
  fingerprint of category X's data at archive start; when it changes (server flips `isArchived`
  before the row is filtered, if it is ever exposed) → complete. Only needed if (a) proves
  ambiguous (e.g. the category never leaves the prop for some type).

- [ ] Render-phase adjustment (setState during render is fine here — this is the sanctioned
      React pattern and satisfies the repo's `react-hooks/set-state-in-render` lint rule;
      do NOT call setState from an effect).
- [ ] Edge: multiple categories archived back-to-back — store pending as a set/map keyed by id.
- [ ] Edge: archive while a category is in edit mode — exiting edit mode is driven by the
      same `categoryStates` flip; make sure the pending-archive completion path also clears
      `isEditing` if needed.

### 3. Alternative lighter option (decide in the prompt)

If keeping the dialog open with a spinner feels heavy: close the dialog immediately but show a
per-category "archiving" indicator (e.g. opacity/reduced opacity + small spinner badge) on the
card until it vanishes from props. The detection machinery in `BudgetSection` is identical;
only the in-child UI differs. **Default: keep the dialog open** (least surprising, matches the
Add Category reference pattern).

## Constraints & gotchas

- `router.refresh()` is typed `(): void` — cannot be awaited; completion must be derived from
  prop changes.
- Never call another component's setState during render; detection lives in the component that
  owns the state (`BudgetSection`).
- The archive is a server cascade (all items in a transaction) — do not try to optimistically
  hide items client-side before the server confirms; the loading state covers the whole thing.

## Verification

- [ ] `npx tsc --noEmit`
- [ ] `npx eslint`
- [ ] `npx next build`
- [ ] Manual: archive a category from the dialog. There must be no gap where the dialog is
      closed and the card is still visible with no indicator — spinner stays visible until the
      card disappears from view.
- [ ] Manual: force a failure (temporarily return `success: false`) → controls re-enable, user
      can retry.
- [ ] Manual: archive two categories back-to-back.

## Out of scope

- Failure toast wiring (Batch 3 in `LOADING_STATE_AUDIT.md`).
- Optimistic instant-hide of the card — deliberately not done; loading state is the chosen UX.
