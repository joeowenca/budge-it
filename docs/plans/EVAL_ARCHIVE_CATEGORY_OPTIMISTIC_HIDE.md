# Evaluation: Optimistic Instant-Hide for Archive Category

Evaluated: 2026-12-27. No code changes made — this is a "re-visit later" record.

**Question:** Should the archive-category flow (`handleArchiveCategory`, Trash2 in
`BudgetCategory` edit mode) optimistically hide the category card immediately on
confirm, instead of the current loading-state approach?

**Verdict:** It would work, but it's not the easy win it looks like, and it would
reverse a deliberate earlier decision (`PLAN_ARCHIVE_CATEGORY_LOADING.md`, Out of
scope: "Optimistic instant-hide of the card — deliberately not done; loading state
is the chosen UX"). The marginal UX gain is one round-trip of spinner; the real cost
is propagating a hidden-id set through every derived-totals computation. Only do it
if "instant disappearance" becomes a firm product requirement.

## Current state of the archive flow (as of this evaluation)

- `BudgetCategory.tsx` `handleArchiveCategory`: double-submit guard (`isArchiving`),
  spinner-trash loading indicator, error surfaced inline, failure drops the parent's
  pending marker.
- `BudgetSection.tsx`: `pendingArchiveIds` (keyed by category id) with
  absence-detection — the archive is "complete" when the category leaves
  `filteredCategories` after `router.refresh()`; completion also clears `isEditing`
  in `categoryStates`.
- Server side: `updateBudgetCategory` archives the category **and all its items** in
  one transaction (`budgetActions.ts`), so hiding the whole card client-side is
  self-consistent — no half-archived state exists.
- There is **no unarchive UI anywhere** in the app. Archive is destructive and
  irreversible from the UI.

The stale-UI gap that motivated the question (dialog closes, card sits visible until
refresh lands) is already covered by the spinner-until-card-vanishes mechanism.

## Comparison with the existing optimistic flows

| Flow | Mechanism | Blast radius | Revert cost | Why it works well |
|---|---|---|---|---|
| Drag-reorder (`optimisticOrder`) | local order array, server-key reconciliation, revert on failure | ordering only — nothing else depends on it | trivial (restore order) | change is self-contained |
| Paid toggle (`paidOverrides`) | local boolean map, revert on failure | one row's checkbox | trivial | change is self-contained |
| **Archive category (proposed)** | hide card immediately, revert on failure | category **plus all its items**, which feed `BudgetNet`, per-category `AmountPill`, `UpcomingPayments` period totals, Insights/Spending | card reappears (flash-back) on failure | — |

The archive is the odd one out: it's destructive, cascading, irreversible from the UI,
and its data feeds every derived total on the dashboard.

## What making it work would require

1. **Hide:** filter pending ids out of `filteredCategories` in `BudgetSection` during
   the pending window. Small — `pendingArchiveIds` already exists.
2. **Derived totals (the real cost):** `BudgetNet`, `AmountPill`, `UpcomingPayments`,
   Insights/Spending are computed from server props in `Budget.tsx`. Hiding the card
   but leaving totals stale until `router.refresh()` lands produces contradictory UI
   (card gone, net still includes its money). Either thread a hidden-id set through
   every totals computation, or explicitly accept the brief staleness. This is the
   "small–medium" effort estimate from `OPTIMISTIC_RENDERING_AUDIT.md` item #2.
3. **Completion detection changes shape:** today absence-from-props is the completion
   signal. With optimistic hiding, absence no longer distinguishes "archive landed"
   from "we hid it ourselves" — completion would have to be driven off
   `result.success` instead, breaking the fingerprint/absence-detection mechanism
   standardized in `LOADING_STATE_AUDIT.md`.
4. **Failure UX becomes a flash-back:** on server failure the card reappears. For a
   destructive, irreversible action, the current "spinner, then error if it fails" is
   arguably the more conservative and clearer UX.

## If re-visiting: cheapest correct version

- Keep `pendingArchiveIds`; additionally filter pending ids out of the rendered list.
- Drive completion off `result.success` (not absence detection) for the hidden path.
- Decide explicitly whether derived totals update immediately (thread the hidden set
  through) or accept brief staleness — that decision is essentially the whole cost.
- Keep the failure path wired to the bottom-left toast per the locked decisions in
  `OPTIMISTIC_RENDERING_AUDIT.md`.

## Related docs

- `OPTIMISTIC_RENDERING_AUDIT.md` — item #2 (archive) + locked decisions (overlays,
  failure toast).
- `LOADING_STATE_AUDIT.md` — flow #3 (archive category), fingerprint/absence-detection
  pattern.
- `PLAN_ARCHIVE_CATEGORY_LOADING.md` — the loading-state plan for this exact flow;
  lists optimistic instant-hide as deliberately out of scope.
