# Design

## Context

The repo is a static GitHub Pages site with no build step. `tarkov/` currently contains only `package.json`. The app runs entirely in the phone browser: no server, no accounts. See proposal.md for motivation.

The data source is the tarkov.dev **static JSON API** (https://json.tarkov.dev/endpoints). Key endpoints (path includes `{gameMode}`, one of `regular`, `pve`, `pvp-season`):
- `/{gameMode}/tasks` — tasks, objectives, `kappaRequired`, `minPlayerLevel`, `normalizedName`, `id`, `name`.
- `/{gameMode}/items` — items with `id`, `name`, `shortName`, `iconLink`.
- `/{gameMode}/tasks_en` — English display names: `{"<id> name": "Display Name"}`.
- `/{gameMode}/items_en` — English display names: `{"<id> Name": "Display Name"}`.

Both data endpoints return `{"data": {"<collection>": {"<id>": {...}}}}`. Both are large (items ~17 MB, tasks ~2 MB). There is no per-Kappa filter.

Findings from inspecting the live data during planning:
- 11 tasks have `kappaRequired: true` (in the `regular` game mode), with `minPlayerLevel` 0–42.
- Collectibles are 49 unique item ids from `giveItem`/`findItem` objectives of Kappa tasks, all present with an `iconLink`.
- English names are resolved from the `_en` endpoints by constructing a key from the id plus `" Name"` (items) or `" name"` (tasks).

## Goals / Non-Goals

**Goals:**
- Plain static files under `tarkov/` serving as a PWA.
- Game mode selector (regular/pve/pvp-season) on first load; re-fetch data on mode change.
- Data is fetched on fresh load or explicit Refresh/Game Mode change, then no API calls until next change.
- Works offline after first load.
- Selections and the filtered Kappa dataset kept only on the device, keyed per game mode.

**Non-Goals:**
- No framework, bundler, or runtime npm dependencies.
- No accounts, cloud sync, or multi-device merge.
- No tracking of non-Kappa tasks, hideout, quest items, or player level.
- No server-side proxy or caching layer.

## Decisions

**1. Vanilla JS single-page app with two views.** Two sections toggled by a bottom nav bar.

**2. Data source: four JSON endpoints, filtered on the device.** On load/Refresh/mode change, fetch `/{gameMode}/tasks`, `/{gameMode}/items`, `/{gameMode}/tasks_en`, `/{gameMode}/items_en`. Derive:
- Kappa tasks: values where `kappaRequired === true`.
- Collectibles: unique item ids from `items` arrays of `giveItem`/`findItem` objectives of Kappa tasks, looked up in items collection.
- Display names: resolve from `_en` responses.

Store only slim records: tasks `{id, name, minPlayerLevel, trader}` and items `{id, name, iconLink}`. The slim dataset for `regular` is about 9 KB.

**3. Persistence in `localStorage`.**
- `kappa.data.{gameMode}.v1`: slim Kappa dataset plus fetch timestamp — separate per game mode.
- `kappa.selections.{gameMode}.v1`: collected item ids, completed task ids — separate per game mode.

**4. Icons cached by the service worker at runtime.** Cache-first for `assets.tarkov.dev` image URLs. Network-only for `json.tarkov.dev`.

**5. Game mode dropdown** replaces the previously planned level input. Three values: regular, PvE, PvP season. Placed in the app header so it's accessible from both pages. Switching modes triggers a data fetch (or cache load if already fetched).

**6. Export via Blob download.** Build `{ exportedAt, gameMode, collectedItemIds, completedTaskIds }`, create a Blob, and trigger a download via an anchor with the `download` attribute.

**7. Refresh and mode switch are the only API triggers.** Both disabled when offline. A failed fetch keeps the old cache.

## Risks / Trade-offs

- **[Large payloads (~19 MB per load) on mobile data]** → Fetch only on first load per game mode and on explicit Refresh; show loading indicator.
- **[Placeholder names in raw data]** → Resolve from `_en` endpoints.
- **[Item/task ids change between data versions]** → Selections keyed by id; unknown ids kept but not displayed.
- **[Mobile browsers handling `download` inconsistently, notably iOS Safari]** → Test on iOS and Android; fall back to a new-tab open.
- **[Service worker serves stale app files]** → Versioned cache name; delete old caches on activate.
- **[localStorage quota]** → Slim dataset is small (~9 KB per mode); errors shown on save failure.
- **[Icon CDN unavailable offline on first view]** → Icons show a placeholder until first loaded online.

## Migration Plan

New project; no migration. Deploy by committing files under `tarkov/` to the GitHub Pages branch. Rollback: revert the commit. Local data keys are versioned.

## Open Questions

None. Decisions resolved during planning and initial apply tasks.
