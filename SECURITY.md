# Security

## Guarantees
- **No network:** CSP `connect-src 'none'`, `default-src 'none'`. The page cannot fetch, beacon, or load remote scripts, fonts, images or frames.
- **No app storage:** the app does not write tables to cookies, localStorage, sessionStorage, IndexedDB or Cache Storage. Browser session recovery and the system clipboard are outside the app’s control.
- **No runtime dependencies:** the editor uses local HTML, CSS and JavaScript. Playwright and axe-core are development tools only.
- **No code injection paths:** no `innerHTML`, `eval`, `Function`, or inline scripts/styles. All output goes to `textarea.value` / `textContent`, so pasted HTML is never rendered.
- **No form submissions to a server:** dialog forms run locally. The page enforces `form-action 'none'` and `base-uri 'none'`.
- **Resource caps:** 25 MB input, 50 columns × 200,000 rows in the grid, undo history capped at ~60 MB. Large work runs in small time slices on the main thread (no Web Workers, so CSP stays `worker-src 'none'`).

## Local files

Import reads only a file selected in the browser. Export creates a download on your device. **Wipe data** cannot remove downloaded files, originals or clipboard contents. The app clears selection, filter and search state along with the table and its undo history.

Range copy and cut write plain TSV to the clipboard, including formula-like values exactly as entered. Paste uses the browser paste event. The app never requests clipboard read permission.

CSV and TSV exports default to prefixing formula-like fields with an apostrophe. Spreadsheet applications differ in how they interpret text. Review untrusted files before opening them in a spreadsheet.

## In-page indicators

Open **Offline & private** for details. If a check fails, the control changes to **Check privacy**.
- **Network locked:** listens for `securitypolicyviolation` events; any blocked attempt is counted and the indicator turns red.
- **Local code only:** checks every loaded resource (Resource Timing API) and flags any from another origin.
- **Wipe data:** clears the editor and undo history. It cannot erase clipboard contents or guarantee physical memory erasure.

## `serve.js` (optional)
- Binds to `127.0.0.1` only.
- Serves a fixed allowlist of 4 files; everything else is 404. No directory listing or path traversal.
- Sends CSP, `nosniff`, `no-referrer`, COOP/CORP, restrictive `Permissions-Policy`, `no-store`.

## Verify yourself
1. Open DevTools → Network, use the app: zero requests after page load.
2. Audit the source: `index.html`, `js/core.js`, `js/app.js`, `css/style.css`, `serve.js`.
3. Run `npm run test:browser -- privacy.spec.js` after the test setup in the README. The CSP test intentionally attempts a blocked fetch against the local test server.
4. Pin a release: compare `sha256sum` of files against the release notes.

## Reporting
Open a GitHub issue on this repo. Don't include real table data; a minimal made-up sample is enough.
