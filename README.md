# airgap-table

Format, create and tidy Markdown tables in the browser. Fully offline, zero runtime dependencies.

## Features
- Spreadsheet-style grid editor, synced live with the Markdown
- Tab / Enter / arrow navigation; Tab or Enter on the last row adds a row
- Drag (or arrow-key) to reorder rows and columns
- Paste cells from Excel/Sheets straight into the grid
- Click a column's align button to cycle left / center / right
- Paste or import Markdown, CSV and TSV, then download any of the three formats
- Sort, filter, find and replace, and resize panes and columns
- Padded or compact output, transpose, undo/redo
- Handles 100,000+ rows with virtual scrolling and time-sliced parsing and formatting
- Wide-character aware (CJK, emoji)
- Live safety indicators and a Wipe button

## Use
- **No install:** open `index.html` in a browser.
- **Local server (optional):** `node serve.js` → http://127.0.0.1:8787
- **Shortcuts** — `Ctrl+Enter` formats input. Press `Esc` in a cell to focus **Align all**, or `Shift+Tab` in the first header to reach the column controls.

Choose **New table** to set the number of columns and rows, or **Paste data** to import Markdown, CSV, or spreadsheet cells. Either action replaces the sample table and can be undone. Edit in either pane, then use **Copy Markdown**.

On narrow screens, switch between **Table** and **Markdown** using the tabs. On touchscreens, tap a row number or column letter to reveal its controls. Open **Offline & private** for live checks. **Wipe data** requires a second tap and clears the undo history.

## Edit a range

Drag between cells, click a cell and Shift-click another, or choose **Select range** and tap opposite corners. Use **Shift + arrows** to extend or shrink a range. Add Ctrl or ⌘ to reach the edge of the table. Press Esc to cancel.

- **Actions** (Shift + F10) opens tools for the selected cells. On a single cell the shortcut opens tools for that cell, row or column.
- **Copy, cut and paste** use Ctrl or ⌘ with C, X and V. Cells travel as plain TSV. Pasting one value fills the selection. A block starts at its top-left corner and can extend beyond the selection. Press Delete to clear cells.
- **Fill down** (Ctrl or ⌘ + D) repeats the top row. **Fill right** (Ctrl or ⌘ + R) repeats the left column.
- Insert, duplicate or delete entire rows or columns in one undoable step. Insertion adds as many rows or columns as selected. Row operations require a selection below the header.
- The count includes blank cells. Sum and average use only numeric cells with a decimal point or plain digits, including signed values and scientific notation.
- Headers stay visible while scrolling. **Freeze A** keeps the first column visible when the pane has room for another column.

Clipboard text preserves formulas verbatim. Use protected CSV or TSV export when sharing untrusted data with a spreadsheet.

## File and table tools

- **Import** opens a local UTF-8 `.md`, `.csv` or `.tsv` file up to 25 MB. The first row supplies the headers. Quoted line breaks in delimited files become `<br>` text to keep each Markdown row on one line.
- **Export** downloads the current table with headers. Markdown follows the Padded or Compact setting. CSV and TSV prefix formula-like values with an apostrophe by default. Only disable this for trusted data.
- **Sort** orders whole rows by a column, with numbers sorted numerically in numeric columns and blanks last in both directions.
- **Filter** previews case-insensitive matches in one column or all columns. Copy and export use the preview. Select **Clear filter** to restore the full table or **Keep rows** to edit just the matches. Undo restores the original rows.
- **Find** searches literal text in headers and cells. Use **Find next** to step through hits, **Go to cell** to edit, or replace one or all. Leave the replacement empty to remove the text.
- Drag the pane divider on wide screens or the right edge of a column letter to resize. A focused divider also accepts the left and right arrow keys. Double-click or press Home to reset. Sizes stay in this tab.

## Test

Run `npm test` on Node 18+ for the dependency-free parser and formatter tests.

For the full reliability suite, use Node 20+ (CI uses Node 24). Only the test tools require installation.

```bash
npm ci
npx playwright install --with-deps chromium
npm run test:all
```

If Chromium is already installed, skip the browser download and run
`CHROMIUM_PATH=/usr/bin/chromium npm run test:all` with its actual path.
Use `npm run test:browser` to run just the browser tests. Playwright starts
and stops its own server on `127.0.0.1:8788`. Leave that port free.

GitHub Actions runs both suites on pushes and pull requests. The browser checks cover these areas.

- Desktop and touch editing, keyboard focus, dialogs, synchronized output, clipboard handling and history.
- Automated WCAG A/AA checks with axe in light and dark mode. Manual screen reader checks are still needed to assess the experience with assistive technology.
- Offline operation, allowed assets, browser storage, content security policies and wiping data.
- A 100,000-row import on both layouts. The test checks for a browser task running during import, completion within a 15-second wait, fewer than 100 rendered data rows at each end, and full output when copying a preview. These thresholds guard against regressions and do not predict performance on every device.

## Security
See [SECURITY.md](SECURITY.md).

## License
MIT
