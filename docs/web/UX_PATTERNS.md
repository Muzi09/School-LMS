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

### Control placement across workspaces

Keep the global header consistent across routes. Put view navigation beside a stable page title in the workspace. Omit the selector for a single view. Use a segmented control for two views, or three when they fit. For four or more views, use a dropdown showing the current view. Separate administrative destinations below a divider and show them only to authorised users. On narrow screens, wrap secondary controls first and keep the title and selector together whenever possible.

Choose the smallest interaction that lets the user understand and recover from a change. Use a direct action with Undo for a reversible single edit, a dropdown for one value and a searchable anchored popover for several related choices. Keep small field edits inline. Use a dialog for complex configuration or transfers. Review the affected records before replacing an existing assignment, changing linked published lessons or making a consequential batch change. If the impact cannot be verified, say so before saving.

Keep quick additions in context. Place Add beside the destination group and use a small searchable popover for repeated selections. Keep the workspace visible, return focus to search after each pick and preserve the parent form's save and cancel behaviour. Support arrow keys, Enter and Escape.

Use Add for including an existing subject in a class or section, Create for a new school subject, and Assign for connecting a teacher to a subject. Use Remove to take a subject off a list and Delete for permanent deletion. Apply these verbs to controls, tooltips, status messages and validation.

Aim for at most two permanent toolbar rows on desktop. Allow controls to wrap at narrow widths and high zoom. Keep a stable order when filters change. Add a permanent control only when its frequency or importance warrants the space.

| Location | Contents |
|---|---|
| Header left | Page identity, view dropdown when applicable and concise status. Use the status to reveal details and related filters. |
| Header right | Segmented view switcher when applicable, setup and quiet utilities. Put infrequent utilities under More. |
| Filter row | Scope on the left, search and removable active filters on the right. |
| Content heading | Current record, its actions menu and the main workspace action. |
| Individual item | Direct edits for frequent tasks and a named menu for occasional actions. |
| Selection toolbar | Selected count, relevant actions and a way to cancel. Hide it when the selection ends. |
| Bottom bar | Rapid navigation where useful. Reserve enough space for the last item and focused controls. |

Group infrequent structural changes in a named setup area. Carry the current record and its parent into setup, highlight them in long lists and preselect them in relevant controls. Keep configuration for a specific task in that task's workspace. Separate destructive choices and confirm the affected scope. When another editor is needed, replace the setup dialog and return to its previous context on close. Give icon controls accessible names and preserve keyboard access. Prefer a single well-tested density unless distinct workflows justify a switch.

Every permanent control should justify its space. Keep frequent edits close to the data. Give each action one logical home and repeat a shortcut only when it saves meaningful effort in routine work. Prefer a named menu for related tools. Avoid repeated overflow menus for rare operations and single-item menus for utilities.

Keep data current after saves, on return and after reconnect. Where multiple people can edit, refresh visible workspaces in the background at a suitable interval. Preserve drafts, flag conflicting changes before saving and show Retry beside a failure instead of requiring routine manual refresh.

## Records, forms and feedback

- Search must describe supported fields. Debounce expensive queries, show active filters, allow clear-all, reset invalid pages and retain context on return. Label sorting and pagination. State the scope of selections, bulk actions and exports.
- Prioritise identity, relevant status and reachable actions. Move audit metadata into optional columns or details. Offer compact lists on narrow screens. Keep empty messages visible independently of table scroll.
- Use persistent labels, indicate required and optional fields consistently, explain unfamiliar data and validate near the field. Preserve entries on retry. Protect against duplicate submissions. Show progress and announce important results.
- Distinguish loading, no records, no matches, partial data, stale data, offline, denied access and failed operations. Provide a useful next action. Preserve useful data on transient refresh failures with a visible warning. Never present unverified availability as current.
- Confirm high-impact changes with scope and consequences. Prefer undo for reversible actions. Keep unavailable features out of irrelevant roles. UI visibility does not replace server-side authorisation.

## Information-dense monitoring pages

Keep the working area in view. Group current state, search and view selection together. Put time navigation and display controls on a second compact row. Let these rows wrap on narrow screens. Keep the data source, time zone and any preview or stale state clear even in full screen.

Use aligned fields, restrained separators and subtle alternating rows for routine records. Start with 24–26 px rows and 12 px or larger text. Let rows grow for long names, multiple assignments and increased zoom. Reserve muted text for secondary details. Pair exceptional colours with labels or accessible icons.

Use available width for additional columns before adding vertical scrolling. Keep related records together. Put availability immediately below its group, show names by default and offer a counted expansion for long lists. Never infer availability from filtered or visible rows alone.

## Live timetable

Use a 21 px minimum for non-interactive lesson rows, 12 px text and 4 px field gaps. Expand rows for wrapped names or simultaneous lessons. Keep wing headings at 13 px and interactive targets at least 24 px high.

Display the complete teacher name without honorifics, initials, abbreviations or ellipses in every density, including search results, availability and substitute selection. Wrap the name and reflow columns. Never guess a missing name or expand initials from incomplete data. Use a stable staff identifier for identity and scheduling.

Use the [standalone design prototype](prototypes/live/index.html) for discussion. It uses fictional records and a simulated school clock by default. Open the HTML file in a browser. This is separate from the production experience.

Keep the current day, time zone and inspection state visible. Display times in 12-hour format with AM or PM. Use Live for the current active timetable, Viewing for inspected periods and Last loaded for stale data. Offer Return to live during inspection and Retry when updates fail. Keep publication metadata and draft editing out of the monitoring toolbar. Put published views in the title dropdown and restrict Timetable Management to authorised users.

Stack wings when their content cannot fit. A zoom reading of 100% must use the designed sizes. Share a period label only when all displayed sections share it. Preserve per-section exceptions, split lessons, missing assignments and different bell timings. Availability must still account for all sections when search narrows the display.
