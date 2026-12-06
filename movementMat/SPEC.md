# Dance Square

A rhythm movement game for young kids — tap/step on colored squares that light up with body-part icons (feet, hands).

**Tech:** Vanilla JS PWA, Web Audio API, CSS dark theme, no framework.

**To play:** `npm run dev` then open the URL.

**Full spec:** `openspec show dance-square --type spec` (or read `openspec/specs/dance-square/spec.md`)

**Directory overview:**
- `app.js` — All game logic (DanceSquareGame class)
- `index.html` — Single-page app shell
- `style.css` — All styling (dark theme, responsive, animations)
- `manifest.json` — PWA manifest
- `service-worker.js` — Offline cache
- `pngs/` — Body-part icons (left-foot, right-foot, both-feet, left-hand, right-hand, both-hands)
- `openspec/` — OpenSpec spec-driven development artifacts
- `generate-icons.js` — Icon generation from SVG via sharp