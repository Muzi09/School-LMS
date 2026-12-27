# Web UI review checklist

Apply to every web change. Record evidence in the pull request or handoff. Mark irrelevant checks N/A with a reason. Record blockers, never mark skipped checks passed.

- [ ] Identify role, task, permissions and the highest-impact mistake. Preserve the landing route and normal back behaviour.
- [ ] Check compact header, single primary action, contextual defaults, consistent verbs, spacing, tokens and reusable components.
- [ ] Check that sparse and dense content both fit comfortably. Verify that editing and filtering keep dialog width stable, and that controls reflow on narrow screens.
- [ ] Check [control placement](UX_PATTERNS.md#control-placement-across-workspaces), visible filters, contextual selection actions, setup context and focus return without stacked dialogs. Check that repeated controls serve frequent tasks and refresh preserves edits.
- [ ] Check 1366 × 768, 768 px and 390 × 844 with realistic long names, uneven counts and empty data. Check 320 CSS px reflow and 200% zoom. No hidden primary actions, clipped messages or unreadable labels.
- [ ] Test light and dark, keyboard navigation, focus return, accessible names, contrast, text enlargement and reduced motion where applicable.
- [ ] Exercise loading, failure and retry, empty and filtered states. Preserve entries and describe stale results. Check that search, filtering and back retain the expected scope.
- [ ] For forms, check persistent actions, validation, unsaved work, duplicate submission and confirmed persistence after reload using isolated test data.
- [ ] For timetables, test single and multiple wings, long sections, split lessons, common and mixed bell times, no active period, search, zoom, inspection and return to live.
- [ ] Add relevant regression tests. From Frontend run lint with zero warnings, typecheck, typecheck:all, test:coverage, the chat date test and build as specified in [.github/workflows/verify.yml](../../.github/workflows/verify.yml). Inspect the output for unintended changes.
- [ ] Summarise observed results, safe screenshots or measurements and remaining risks. Use synthetic data and omit personal records and credentials.

See [web principles](UI_UX_PRINCIPLES.md) for the decision order and exception process.
