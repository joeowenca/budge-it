# Loading-State Audit — every UI action that mutates the DB

Audited: 2026-02-19. Companion to `OPTIMISTIC_RENDERING_AUDIT.md` (that doc covers
*what data is visible*; this one covers *the loading lifecycle*: does a loading
indicator stay visible continuously until the mutation is reflected in the UI?).

The bug class being eliminated (first found in Add Category, now fixed):
the loading state is torn down when the server action *resolves*, but the UI
update only lands later, when `router.refresh()` re-renders the server-derived
props. That leaves a gap where the user sees stale UI with no indicator.

## The pattern established by the Add Category fix (reference)

`BudgetCategoryForm.handleSubmit` + `BudgetSection`:

1. **Double-submit guard** — `if (isSubmitting) return;` at the top of the handler.
2. **Trigger disabled + spinner while pending** — `disabled={isSubmitting}` on inputs/triggers,
   `Loader2` swap on the confirm button.
3. **On success, do NOT tear down the loading state.** Keep the spinner; the form stays
   mounted. Notify the parent (`onCategoryCreated(name)`).
4. **Parent closes the loading state when the change is actually visible** — render-phase
   adjustment ("adjusting state when props change"): during render, compare the refreshed
   server props against the pending marker; when they match, `setState` to close. This is the
   React-documented pattern and satisfies the repo's `react-hooks/set-state-in-effect` /
   `set-state-in-render` lint rules (an effect that calls setState synchronously errors).
5. **On failure, reset the loading state** so the user can retry.

Key constraint discovered: `router.refresh()` is typed `(): void` — it cannot be awaited.
"Update fully complete" can only be *derived from prop updates*, never awaited.

Another constraint: never call another component's setState during render (React warns
"Cannot update a component while rendering a different component"). Detection must live in
the component that **owns** the state being toggled. For everything below, that is
`BudgetSection` — it owns `categoryStates` (per-category `isEditing`/`isExpanded`) and
receives the full `categories: CategoryWithBudgetItems[]` prop, so it can fingerprint the
server data itself.

## Status summary — all mutation flows

| # | Flow | Trigger → action | Status |
|---|------|------------------|--------|
| 1 | Add category | Plus icon → `createBudgetCategory` | ✅ **Fixed** (reference pattern) |
| 2 | Category save (item edits + item creates + item archives + category name/emoji) | Save check button → `batchUpdateBudgetItems` + `batchCreateBudgetItems` + `updateBudgetCategory` (Promise.all) | ❌ **Gap** — Batch 1 |
| 3 | Archive category | Trash2 → `updateBudgetCategory({isArchived:true})` | ❌ **Gap** — Batch 2 |
| 4 | Drag-reorder categories | drop → `updateCategorySortOrderBatch` | ✅ OK — already optimistic (`optimisticOrder`, revert on failure; instant UI, no spinner needed) |
| 5 | Toggle payment paid | row tap → `setPaymentPaid` | ✅ OK — already optimistic (`paidOverrides`, revert on failure) |
| 6 | Theme toggle | moon/sun → `updateTheme` | ✅ OK — instant DOM/localStorage toggle; persistence is fire-and-forget by design |
| 7 | Sign in | form → `signIn` | 🔧 FIXED — a successful server action rejects the awaited promise with a `NEXT_REDIRECT` digest error, and RHF's `isSubmitting` reset would tear down the spinner before the dashboard renders. `AuthCard` now catches that error, sets a `pendingRedirect` lock (trigger + inputs stay disabled until the navigation unmounts the page), and re-throws so Next.js performs the redirect; non-redirect throws reset for retry |
| 8 | Sign up | form → `signUp` | 🔧 FIXED — same as sign-in (shared `AuthCard`) |
| 9 | Sign out | form → `signOut` | ✅ OK — plain form action, full navigation follows; optional pending polish, low value |

Item-level mutations (edit name/amount/frequency, archive item, create item) are **not**
separate flows — they all funnel through flow #2's `executeSave` (live local state during
edit mode; the DB write happens only on save). Fixing #2 fixes all of them.

## Batch 1 — Category save path (`executeSave`, `BudgetCategory.tsx:281`)

**Current behavior:** save check button (`BudgetCategory.tsx:555-564`) has no loading state
and no double-click guard; `executeSave` awaits a `Promise.all` of up to 3 actions, then on
success calls `closeEditState()` immediately → exits edit mode → **view mode shows stale
items/category until `router.refresh()` lands** (the exact Add Category bug). On failure it
only `console.error`s.

**Fix (one prompt):**

- [ ] Add `isSaving` state in `BudgetCategory`; guard `executeSave` with `if (isSaving) return;`.
- [ ] Save button: `disabled={isSaving}` (or visually equivalent for the custom button) +
      `Loader2` in place of `CheckIcon` while saving.
- [ ] On success: do **not** `closeEditState()` immediately. Instead notify the parent that a
      save is in flight for this category, keep edit mode open (spinner visible).
- [ ] Detection lives in `BudgetSection` (it owns `categoryStates` and the `categories` prop):
      record a **fingerprint** of the saved category's server data when the save starts
      (e.g. `JSON.stringify` of category name/emoji/isArchived + sorted item
      id/name/amount/frequency/isArchived). Render-phase adjustment: while a save is pending
      for category X, if X's fingerprint in the props has changed → the update is visible →
      `setCategoryState(X, { isEditing: false })` and clear the pending marker.
      (Every real save changes the fingerprint: no-op edits short-circuit via `hasAnyEdits`
      before any action fires; the server does not trim/transform names, so edits persist verbatim.)
- [ ] On failure: `setIsSaving(false)` so the user can retry; surface the error (Batch 3 toast,
      or inline — decide when wiring Batch 3).
- [ ] Edge: multiple categories saved back-to-back — store pending saves as a map keyed by
      category id (or accept one-at-a-time; drags/saves across sections are user-paced).
- [ ] Verify: `npx tsc --noEmit`, `npx eslint`, `npx next build` — and manually: spinner stays
      visible continuously from click until the edited view-mode rows render.

## Batch 2 — Archive category (`handleArchiveCategory`, `BudgetCategory.tsx:442`)

**Current behavior:** the dialog's CheckIcon confirm has no loading state / double-click guard;
on success the dialog closes immediately and the category card **stays visible until refresh
lands** (gap). On failure, `console.error` only.

**Fix (one prompt):**

- [ ] `isArchiving` state + guard; spinner on the confirm button, confirm disabled while pending.
- [ ] On success: keep the dialog open (spinner) and let `BudgetSection` detect completion —
      after refresh, archived categories are dropped server-side (`Budget.tsx:93` skips them),
      so the pending category id simply **disappears from the `categories` prop**. That absence
      is the completion signal: render-phase adjustment in `BudgetSection` clears the pending
      marker and closes the dialog (needs a way for the child's dialog close to be driven by
      the parent's detection — e.g. parent passes `isArchiving`-aware close callback, or the
      pending marker lives in `BudgetSection` and the dialog renders from it).
- [ ] On failure: reset + surface error (Batch 3).
- [ ] Alternative (lighter) option if keeping the dialog open feels heavy: close the dialog
      immediately but keep a per-category "archiving" indicator on the card until it vanishes.
      Decide in the prompt; the Batch 1 fingerprint mechanism works for both.

## Batch 3 — Failure UI wiring (cross-cutting) — ✅ Done

`src/components/UpdateFailedToast.tsx` exists (`notifyUpdateFailed()` + bottom-left toast
"Update failed, reverted change."). Wired up:

- [x] Mounted `<UpdateFailedToast />` **once in the root layout** (`src/app/layout.tsx`) so it
      covers the dashboard *and* the sign-in/sign-up pages (mounting it in `Budget.tsx` alone
      would miss the auth routes).
- [x] `notifyUpdateFailed()` now accepts an optional custom message (defaults to
      "Update failed, reverted change."); called from `executeSave`, `handleArchiveCategory`,
      `persistCategoryOrder` (BudgetSection), both `UpcomingPayments` revert paths.
- [x] Sign-in/sign-up: kept the inline `serverError` **and** added a toast with an auth-specific
      message ("Sign in/up failed. Please try again."). Input fields are now also disabled while
      submitting (submit button already had `isSubmitting` + spinner).
- [x] Add-category failure keeps its inline error (reference pattern) — no toast added there.

## Suggested prompt order

1. **Batch 1** (save path) — biggest user-visible gap ("editing a category and saving" from the
   original report), establishes the fingerprint-detection mechanism.
2. **Batch 2** (archive) — reuses Batch 1's detection.
3. **Batch 3** (toast wiring) — after Batches 1–2 define their failure paths.

## Housekeeping noted (out of scope, from prior audit)

- `updateCategorySortOrder` (non-batch) has no callers — dead code.
- `updateBudgetCategory` calls `revalidatePath("/")` twice (adjacent duplicate).
- `Budget.tsx` re-fetches 7 server actions on every `router.refresh()` — fine for now.
- Pre-existing lint warning: unused `MeasuringStrategy` import, `BudgetSection.tsx:13`.
