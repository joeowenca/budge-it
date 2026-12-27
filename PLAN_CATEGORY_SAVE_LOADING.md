# Plan: Loading State for Category Save (`executeSave`)

**Scope:** One UI action — the save check button in `BudgetCategory` edit mode, which fires
`Promise.all([batchUpdateBudgetItems, batchCreateBudgetItems, updateBudgetCategory])`.

**Goal:** Eliminate the stale-UI gap: today, on success the component immediately
`closeEditState()` + `router.refresh()`, so view mode shows stale rows with no indicator
until the refresh lands. After this change, a spinner stays visible continuously from click
until the edited data is actually visible in view mode.

This is the "Batch 1" from `LOADING_STATE_AUDIT.md`. The Add Category fix
(`BudgetCategoryForm.handleSubmit` + `BudgetSection`) is the reference pattern — follow it.

## Current behavior (verify before changing)

- `BudgetCategory.tsx:281` `executeSave`: awaits the Promise.all, on success calls
  `closeEditState()` + `router.refresh()` immediately; on failure only `console.error`s.
- Save button (`BudgetCategory.tsx` ~line 555-564): no loading state, no double-click guard.
- `hasAnyEdits` short-circuit at the top of `executeSave` — no-op saves never hit the server.

## Changes

### 1. `BudgetCategory.tsx` — track save-in-flight

- [x] Add `const [isSaving, setIsSaving] = useState(false);`
- [x] Guard `executeSave`: `if (isSaving) return;` at the top (double-submit guard).
      Note: `handleSave` is also reached via `handleDiscardAndSave` (unfinished-item
      dialog) — both paths go through `executeSave`, so one guard covers both.
- [x] Save button: `disabled={isSaving}` + render `Loader2` (from lucide-react, already
      used elsewhere) in place of the `CheckIcon` while saving.
- [x] On success: do **not** call `closeEditState()`. Instead notify the parent that a save
      is in flight for this category (new prop, e.g. `onSavePendingChange?: (categoryId, pending: boolean) => void`
      or a simpler `onSaveStarted()` — choose whichever fits the existing prop shape).
      Still call `router.refresh()` only from the parent/completion path, or keep calling it
      here — decide: simplest is keep `router.refresh()` here but defer `closeEditState()`
      to the parent's detection.
- [x] On failure: `setIsSaving(false)` so the user can retry. Surface the error (inline for
      now; wire to the shared toast later — see `LOADING_STATE_AUDIT.md` Batch 3).
- [x] Edge: user clicks Undo / exits edit mode while saving — decide whether the save button
      is hidden during save (simplest: while `isSaving`, the edit controls that trigger a save
      are disabled; the category can't be re-entered mid-save because the button that exits
      edit mode is also gated).

### 2. `BudgetSection.tsx` — completion detection (render-phase adjustment)

The parent owns both the per-category edit state (`categoryStates`, line ~69) and the
`categories` prop, so detection belongs here. **Do not call a child's setState during render.**

- [x] Track pending saves: when the child signals a save started for category X, record a
      **fingerprint** of category X's current server data (see below) in a
      `Record<string, string>` state (e.g. `pendingSaveFingerprints`).
- [x] Render-phase adjustment: during render, for each category with a pending fingerprint,
      compute its current fingerprint from the `categories` prop; when it differs from the
      recorded one → the update is visible → `setCategoryState(id, { isEditing: false })` and
      delete the pending entry. (React-documented "adjust state during render" pattern;
      satisfies the repo's `react-hooks/set-state-in-effect` lint rule — do NOT put this in
      an effect that setState calls synchronously.)
- [x] Fingerprint definition: `JSON.stringify` of category `name`/`emoji`/`isArchived` +
      sorted items by id with `name`/`amount`/`frequency`/`isArchived`. Every real save changes
      it (no-op edits short-circuit via `hasAnyEdits` before any action fires; the server does
      not trim names, so edits persist verbatim).
- [x] Edge: multiple categories saved back-to-back — the map keyed by category id handles it.
      Saves across sections are user-paced; don't over-engineer.

### 3. Wire it together

- [x] `BudgetSection` passes the pending-save notification down through the existing
      `onSetEditing` prop chain or a new prop to each `BudgetCategory` (line ~283).
- [x] Keep the existing `isEditing={currentState.isEditing}` flow — completion detection
      flips it off, same as the child would have.

## Constraints & gotchas

- `router.refresh()` is typed `(): void` — cannot be awaited. Completion must be *derived
  from prop changes*, never awaited.
- Never call another component's setState during render. Detection lives in the component
  that owns the state (`BudgetSection`).
- Lint rules in this repo enforce `react-hooks/set-state-in-effect` / `set-state-in-render`
  semantics — the render-phase adjustment is the sanctioned pattern (see
  `LOADING_STATE_AUDIT.md` "The pattern established by the Add Category fix").
- Don't tear down the spinner when the Promise.all resolves; tear it down when the props change.

## Verification

- [x] `npx tsc --noEmit`
- [x] `npx eslint`
- [x] `npx next build`
- [ ] Manual: edit an item's amount + the category name, click save. Spinner must stay
      visible continuously from click until the view-mode rows render the new values —
      no gap of stale UI with no indicator.
- [ ] Manual: force a failure (e.g. temporarily make `updateBudgetCategory` return
      `success: false`) → spinner clears, user can retry.
- [ ] Manual: save twice in a row quickly; save two different categories back-to-back.

## Out of scope

- Optimistic seeding of view mode from the `batchCreateBudgetItems` response (future polish).
- Failure toast wiring — that's Batch 3 in `LOADING_STATE_AUDIT.md`; use inline error or
  console for now, keep the failure path resettable.
- Archive category — separate plan (`PLAN_ARCHIVE_CATEGORY_LOADING.md`), reuses this plan's
  detection mechanism.
