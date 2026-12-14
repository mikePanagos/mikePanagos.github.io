## 1. Verify data source

- [x] 1.1 Inspect `https://json.tarkov.dev/regular/tasks` and `https://json.tarkov.dev/regular/items` (documented at https://json.tarkov.dev/endpoints): confirmed keyed `data` collections, 11 Kappa tasks, 49 unique Kappa item ids with `iconLink`
- [x] 1.2 Determine how English display names are resolved via `_en` endpoint variants. Items: `https://json.tarkov.dev/regular/items_en` returns `{"<id> Name": "English Name"}`. Tasks: `https://json.tarkov.dev/regular/tasks_en` returns `{"<id> name": "English Name"}`.
- [x] 1.3 Collectible definition confirmed: 49 items from giveItem/findItem objectives only; quest-item references excluded. Player confirmed game mode dropdown instead of level tracker.

## 2. Project scaffold

- [x] 2.1 Create `tarkov/index.html` with the app shell: header, two page sections (Collectibles, Tasks), bottom nav, Refresh and Export JSON controls
- [x] 2.2 Create `tarkov/styles.css` with gray (uncollected/incomplete) and green (collected/complete) states and a mobile-first layout
- [x] 2.3 Create `tarkov/app.js` as the single script (no build step, no runtime dependencies)

## 3. Game data layer (tarkov-kappa-tracker / game-data)

- [x] 3.1 Fetch both endpoints; read `data.tasks` and `data.items` as id-keyed objects
- [x] 3.2 Filter to Kappa tasks, derive collectible items from giveItem/findItem objectives; keep slim records
- [x] 3.3 Store slim dataset in localStorage under `kappa.data.{gm}.v1` with fetch timestamp
- [x] 3.4 loadMode reads cache first; fetches only when no cache
- [x] 3.5 ui_error shows error message with retry button; no partial data shown as complete
- [x] 3.6 doRefresh re-fetches, replaces cache on success, keeps old on failure, disabled when offline
- [x] 3.7 doRefresh keeps selections that still exist in new data; prunes stale ids

## 4. Selections and UI (tarkov-kappa-tracker)

- [x] 4.1 Render Collectibles page: tiles with icons; gray/green via CSS class toggle; tap toggles and saves
- [x] 4.2 Render Tasks page: list of Kappa tasks; gray/green via CSS; tap toggles and saves
- [x] 4.3 Level removed per user request; game mode dropdown added in header
- [x] 4.4 Persist collected item ids and completed task ids under `kappa.selections.{gm}.v1`; restore on launch
- [x] 4.5 Page navigation via bottom nav buttons implemented

## 5. Export

- [x] 5.1 Build export object with `exportedAt`, `gameMode`, `collectedItemIds`, `completedTaskIds`
- [x] 5.2 Export triggers Blob download of a `.json` file; empty arrays handled
- [ ] 5.3 Verify the download on an Android browser and on iOS Safari; add a new-tab fallback if the download attribute is ignored

## 6. Pre-baked data + npm script

- [x] 6.1 Created `tarkov/scripts/fetch-data.mjs` — fetches from all 3 game modes, resolves English names, writes only the slim Kappa subset to `data.js`
- [x] 6.2 Ran the script: generated `data.js` with 11 tasks × 49 items per game mode (31 KB total)
- [x] 6.3 Added `npm run fetch-data` script to `tarkov/package.json`
- [x] 6.4 `data.js` is loaded before `app.js`; app uses baked data on first load, calls API only on Refresh
- [x] 6.5 Only Kappa-required data is stored in the repo (no full API dumps)
- [x] 6.6 Created `tarkov/scripts/serve.mjs` — local dev server: `node scripts/serve.mjs` → http://localhost:3000/tarkov/

## 7. Verification

- [ ] 7.1 Manually test on a phone: first load fetches no API (uses baked data); Refresh fetches both endpoints once
- [ ] 7.2 Manually test offline: app opens, cached data and icons display, Refresh shows the offline message
- [ ] 7.3 Confirm selections survive app close and Refresh, and that the exported JSON matches what is shown on screen
