# Web interaction patterns

## Pages and actions

| Task | Default layout |
| --- | --- |
| Manage records | Compact flat title and actions, contextual search and filters, results, pagination |
| Inspect details | Identity and status, related groups, contextual actions |
| Configure or report | Scope, exceptions and filters, then results and export |
| Communicate | Conversation list, search and filters, one New menu, conversation workspace |
| View a timetable | Published or draft context, view switcher, date and bell context, readable board |
| Edit complex records | Wide dialog or dedicated workspace, grouped fields, persistent Cancel and Save actions |

Use one primary action per task area. Make supporting actions secondary and utilities quiet. Group infrequent actions in an overflow menu. Separate destructive actions. Use familiar verbs consistently. Save persists edits, Save draft keeps work private to the draft, Submit finalises a record, Publish releases it to the stated audience, Done exits an interaction, Cancel discards pending edits and Reset restores a named baseline. Use Add or Create consistently from the entry point through the form.

Use a menu for short choices, a popover for a small edit, a drawer for related details, a dialog for a bounded task and a dedicated page for extended or multistep workflows. Avoid stacked modals. Focus the appropriate field, support Escape, guard unsaved work and return focus to the trigger. Keep sticky controls clear of focused fields and virtual keyboards.

## Records, forms and feedback

- Search must describe supported fields. Debounce expensive queries, show active filters, allow clear-all, reset invalid pages and retain context on return. Label sorting and pagination. State the scope of selections, bulk actions and exports.
- Prioritise identity, relevant status and reachable actions. Move audit metadata into optional columns or details. Offer compact lists on narrow screens. Keep empty messages visible independently of table scroll.
- Use persistent labels, indicate required and optional fields consistently, explain unfamiliar data and validate near the field. Preserve entries on retry. Protect against duplicate submissions. Show progress and announce important results.
- Distinguish loading, no records, no matches, partial data, stale data, offline, denied access and failed operations. Provide a useful next action. Preserve useful data on transient refresh failures with a visible warning. Never present unverified availability as current.
- Confirm high-impact changes with scope and consequences. Prefer undo for reversible actions. Keep unavailable features out of irrelevant roles. UI visibility does not replace server-side authorisation.

## Live timetable

Display the complete teacher name without honorifics, initials, abbreviations or ellipses in every density, including search results, availability and substitute selection. Wrap the name and reflow columns. Never guess a missing name or expand initials from incomplete data. Use a stable staff identifier for identity and scheduling.

Use the [standalone design prototype](prototypes/live/index.html) for discussion. It uses fictional records and a simulated school clock by default. Open the HTML file in a browser. This is separate from the production experience.

Keep the current day, time zone, inspection state and published version visible. Stack wings when their content cannot fit. A zoom reading of 100% must use the designed sizes. Share a period label only when all displayed sections share it. Preserve per-section exceptions, split lessons, missing assignments and different bell timings. Make the return to live time explicit. Availability must still account for all sections when search narrows the display.
