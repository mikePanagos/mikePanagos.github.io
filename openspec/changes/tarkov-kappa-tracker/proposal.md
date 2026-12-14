# Proposal

## Why

The player wants a phone-friendly way to track progress toward the Kappa container in Escape from Tarkov: which Kappa-required collectibles they have found, which Kappa-required tasks they have completed, and their current character level. Nothing in the existing repo covers this. The tool should be a static PWA under `tarkov/` that works on the GitHub Pages site and calls the tarkov.dev API only when the user asks it to.

## What Changes

- Add a static, installable PWA in `tarkov/` (HTML, CSS, JS, manifest, service worker). No backend.
- Fetch Kappa-relevant game data (collectible items, their icons, Kappa-required tasks, and their objectives) from the tarkov.dev API on first load, and cache it locally.
- Provide a **Refresh** button that re-fetches the data from tarkov.dev. No other action calls the API.
- Two pages, navigable from a simple tab/nav bar:
  - **Collectibles**: grid of required item icons. Tapping an icon toggles it collected; collected icons are highlighted green, uncollected icons are grayed out.
  - **Tasks**: list of Kappa-required tasks. Tapping a task toggles it complete; completed tasks turn green, incomplete tasks stay gray.
  - The level tracker (numeric level input, 1–71) lives on the Tasks page header so progress is visible in one place. *(Assumption; see design.md.)*
- **Export JSON** button: gathers all selections (collected item IDs, completed task IDs, level) and downloads a `.json` file generated on the device.
- All selections persist only in the browser's local storage. No account, no sync.
- **BREAKING**: none (new project).

## Capabilities

### New Capabilities

- `tarkov/kappa-tracker`: Two-page UI for tracking Kappa collectibles, Kappa tasks, and player level; toggle behavior and color states; persistence of selections in local storage; JSON export of selections.
- `tarkov/game-data`: Loading Kappa-relevant items, icons, and tasks from the tarkov.dev API; caching the loaded data locally; the manual Refresh action as the only trigger for API calls after the initial load.
- `tarkov/pwa-shell`: Installable PWA behavior (web app manifest, icons, service worker caching of app shell so the app opens offline using cached data).

### Modified Capabilities

- None. No existing specs exist under `openspec/specs/`.

## Impact

- New files under `tarkov/` (e.g., `tarkov/index.html`, `tarkov/app.js`, `tarkov/styles.css`, `tarkov/manifest.webmanifest`, `tarkov/sw.js`, icons). Existing site pages are untouched.
- External dependencies at runtime (read-only, from the tarkov.dev JSON API documented at https://json.tarkov.dev/endpoints): `https://json.tarkov.dev/regular/tasks` and `https://json.tarkov.dev/regular/items`. Icons are loaded from the `iconLink` URLs (`https://assets.tarkov.dev/...`) returned by the items endpoint.
- Browser APIs: `localStorage`, Service Worker, Web App Manifest, Blob download for export.
- No build step or npm dependencies are required; the existing `tarkov/package.json` is left as is.
