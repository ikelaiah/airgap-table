# Airgap Table design

## Layout

The header pairs the table mark and name with a live privacy control and a separate wipe action. Give **New table** and **Paste data** equal weight. Reserve the solid emerald button for copying or committing a dialog.

The editor shares one frame. The table has slightly more room than the Markdown source. Keep both editable. At 940px and below, use tabs while keeping Copy and history controls available. Wide tables and long lines scroll within their own panes. Use the pane divider and column edges for pointer and keyboard resizing. Group file and data actions in a compact toolbar that moves to a separate row on small screens.

## Visual language

Use the theme variables in `css/style.css`. Warm neutrals separate the page and work area. Sage identifies table headers. Emerald marks focus, selection and primary actions. Reserve red for warnings and destructive confirmation. Honor the system dark theme.

Use local system sans-serif for controls and table cells. Keep Markdown and its line numbers on the same 26px rhythm using the system monospace stack. Use inline SVGs with consistent strokes and text labels or accessible names.

## Interaction

Keep selection statistics and range tools below the grid. Offer drag, Shift with arrows and two-corner touch selection. Keep filtered previews read-only with a visible row count and separate clear and keep actions. Support keyboard navigation, pointer hover and touch. On touchscreens, let users reveal row and column tools before acting. Preserve live privacy warnings across paste feedback. Show copy success in place and announce it in the status area. Respect reduced motion. Wipe clears the data immediately after confirmation.
