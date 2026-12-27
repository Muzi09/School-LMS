# Web design system

Use existing components in Frontend/src/components/ui and semantic tokens in Frontend/src/index.css. Inspect actual component APIs, including disabled, focus and press behaviour. Compose before customising. Avoid global changes for a single screen.

## Layout and typography

Use the shared `PageHeader` and the layout's `workspacePage` for standard school and administration pages. The shell supplies 16 px left and right gutters and 12 px above the header. Align the title and content on the same edge. Use a 20 px semibold (600) H1 with 28 px line height, a 36 px minimum row, 32 px actions and 12 px below the header. This totals 60 px before content on a single line. Let long titles and controls wrap, increasing height as needed. Avoid additional wrapper spacing, decorative icons and explanatory subtitles. Keep the global breadcrumb row separate.

- Use the app shell's gutters once. Start with 4, 8, 12, 16, 20, 24 and 32 CSS px for spacing. Use the smallest gaps inside related controls and larger gaps between groups.
- Use Inter and the system fallback. Target 20 px page titles, 16–18 px section headings, 14–16 px body text, 13–14 px table content, 14 px actions and 12–13 px supporting text. Use 400 for body, 500 for emphasis, 600 for headings and actions, 700 sparingly.
- Keep task text at least 12 CSS px at default browser zoom, including dense timetable labels. Measure rendered text after scaling. The current 14 px root makes a 0.75rem label only 10.5 px. Do not assume a utility name guarantees a size. Support browser zoom and text enlargement.
- Use flat compact headers, one short title, optional essential context and aligned actions. Prefer dividers to repeated nested cards. Use a card for a meaningful unit such as a wing. Keep borders quiet and shadows subtle.
- Starting radii in px are 6–8 for small controls, 8–12 for fields and buttons, 12–16 for cards and 16–24 for overlays. Reserve pills for status and compact filters. Prefer existing component variants.

## Colour and appearance

Support light, dark and system appearance. Respect the saved preference. Use background, foreground, muted, card, primary, border, ring and destructive roles. Use restrained green for success, amber for attention, red for errors or destructive actions and blue for information. Pair status with text or an accessible icon. Test school branding in both themes. Reserve gradients for identity surfaces such as login and profile.

Meet [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). Check 4.5:1 for normal text, 3:1 for large text and essential control boundaries or state indicators. Preserve keyboard focus, readable disabled explanations, accessible names and logical tab order. Aim for 44–48 px touch targets. Meet the 24 by 24 CSS px minimum or a documented WCAG exception.

## Responsive behaviour and motion

Use available content width, including the sidebar, to choose columns. Wrap long labels, reduce columns, stack groups and move occasional actions into a labelled menu before shrinking text. Keep ordinary pages usable at 320 CSS px. Confine necessary horizontal scrolling to genuinely two-dimensional regions. Offer compact and comfortable preferences where repeated dense work warrants them.

Use Lucide icons with consistent sizes. Give icon-only controls a programmatic name. Use motion for feedback, typically 100–150 ms for controls, 150–200 ms for menus, 150–250 ms for dialogs and 200–300 ms for drawers. Respect reduced motion. Never delay work for decoration.
