# School LMS web UI and UX standard

Applies to new and changed desktop, tablet and phone-browser experiences, including shared components. Native mobile is outside this standard. Keep existing post-login destinations and role-based navigation unless an approved change explicitly revises them.

Start with the user's role, their task, what they need to see, and what a mistake would cost. For a principal looking for a free teacher, the current period, wing, class and availability matter more than configuration metadata.

## Size components to their content

Treat maximum width as a limit. Choose the smallest comfortable width that keeps related information together, allows readable labels and leaves room for interaction. In a dialog, use the saved configuration to size the layout when it opens. Keep that width stable during typing, filtering and unsaved edits. Let controls wrap and columns stack when space becomes limited.

## Decision order

When goals compete, settle them in this order.

1. **Accuracy and trust.** Confirm a save only after persistence. Separate pending, saved, draft, published and stale states. Explain the audience and consequences before publication or permission changes. Preserve work on failure.
2. **Understanding and accessibility.** A first-time user can identify their location, current context and next action. Target WCAG 2.2 AA. Keep names, times, status and errors readable without relying on colour or hover.
3. **Speed and convenience.** Put frequent actions near their subject. Aim for one to three actions to reach routine work. Remember filters, selections and return position within the relevant user and school. Offer bulk operations with scope and recovery. Avoid redundant typing, waits and confirmation.
4. **Consistency.** Reuse terminology, action order, navigation and feedback across modules. Use Timetable, Staff Access and My Profile consistently. Keep layouts familiar across roles while respecting permissions.
5. **Space economy.** Allocate roughly 70% of a productivity viewport to working content when practical. Treat this as a diagnostic, not a quota. Collapse completed summaries and repeated context. Reflow before reducing type. Never shrink an entire board to make it fit.
6. **Elegance.** Use a compact, neutral workspace with clear grouping and one dominant action per task area. Leave space between unrelated groups. Use decoration only when it helps recognition or orientation.
7. **Intelligent assistance.** Suggest reliable context such as the current school day. Show the choice and allow correction. Never infer personal attributes, attendance, permissions or final submission. Keep the user in control.

## Applying this standard

Read the [design system](DESIGN_SYSTEM.md) and [interaction patterns](UX_PATTERNS.md) before implementation. Use the [review checklist](UI_UX_CHECKLIST.md) before merge. For an exception, record the affected rule, user benefit, alternatives considered and verification in the review. Fix regressions in the changed flow. Track unrelated legacy issues in the [audit](UI_UX_AUDIT.md).
