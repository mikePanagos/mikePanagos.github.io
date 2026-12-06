# Dance Square 🕺🟩

A **rhythm movement game** for young kids — tap/step on colored squares that light up with body-part icons (feet, hands). Built as a fully offline **Progressive Web App**.

**Tech:** Vanilla JS, Web Audio API, CSS dark theme — no frameworks.

---

## 🎮 How to Play

1. Open the deployed site (or run locally with `npx serve . -l 3000`)
2. Select a difficulty: **Easy**, **Medium**, **Hard**, or **Expert**
3. Press **Start Game**
4. Step or tap the square that lights up with a foot/hand icon
5. The game lasts **45 seconds** — score by hitting the right squares!

### Controls
- **Touch / Click** the squares
- **Keyboard:** keys `1`–`4` map to the four squares
- **Space** toggles pause
- **Tab** to focus buttons, **Enter** to activate

### Input Methods
- Young kids can physically **step** on floor-projected squares
- Or simply **tap** on a phone/tablet screen
- Mouse click on desktop works too

---

## 🎯 Features (from spec)

| Feature | Easy | Medium | Hard | Expert |
|---|---|---|---|---|
| Body parts | Both feet (1 square) | Left/right/both feet | Feet + hands | All 4 body parts |
| Split across squares | No | Up to 2 squares | Up to 3 squares | Up to 4 squares |
| Starting speed | 2200ms | 2050ms | 1900ms | 1600ms |
| Ending speed | 1800ms | 1700ms | 1500ms | 1300ms |

- **Side-locking:** Left body parts appear on left squares (yellow/green), right parts on right squares (blue/red)
- **No color reuse:** The same body part never repeats on the same color in consecutive rounds
- **Auto-clear:** Targets clear after 85% of the current interval
- **Timer:** Last 10 seconds pulse red as a warning
- **Speed ramp-up:** Generation interval linearly decreases over the 45-second game duration
- **Auto-pause:** Game pauses when the browser tab is hidden
- **Procedural audio:** Background arpeggiated chords + 120 BPM beat + hit/miss sound effects via Web Audio API
- **Reduced motion:** Respects system `prefers-reduced-motion` setting

---

## 🚀 Deploy to GitHub Pages

This project is **fully static** — no build step, no server required. Here's how to add it to your [mikePanagos.github.io](https://mikePanagos.github.io) site:

### Option A: Add as a subdirectory (e.g., `mikePanagos.github.io/dancesquare/`)

```bash
# Clone your GitHub Pages repo
git clone https://github.com/mikePanagos/mikePanagos.github.io.git
cd mikePanagos.github.io

# Create a subdirectory for the game
mkdir dancesquare

# Copy all Dance Square files (from this project directory) into it
cp -r /path/to/dancesquare/* dancesquare/

# Add, commit, and push
git add dancesquare/
git commit -m "Add Dance Square rhythm game"
git push
```

Then visit **https://mikePanagos.github.io/dancesquare/**

> **⚠️ Subdirectory PWA paths:** If deploying to a subdirectory, update these files for PWA to work:
> - `manifest.json`: Change `"start_url": "/"` → `"/dancesquare/"` and `"scope": "/"` → `"/dancesquare/"`
> - `service-worker.js`: Add `/dancesquare/` prefix to all paths in `ASSETS_TO_CACHE` (e.g., `'/index.html'` → `'/dancesquare/index.html'`)
>
> Otherwise the game works fine without PWA install — just visit the URL and play!

### Option B: Deploy as the root site

Copy all files to the root of your `mikePanagos.github.io` repo (replacing any existing index.html).

### Option C: GitHub Project Pages

Push this repo to a **separate repo** named `dancesquare` on your GitHub account, enable GitHub Pages in Settings → Pages → Source: Deploy from branch `main` → `/docs` or root. Then access at `https://mikePanagos.github.io/dancesquare/`.

---

## 🏗 Project Structure

```
dancesquare/
├── index.html          # App shell (single-page)
├── app.js              # All game logic (DanceSquareGame class)
├── style.css           # Dark theme, responsive, animations
├── manifest.json       # PWA manifest
├── service-worker.js   # Offline caching via Cache API
├── icon.svg            # SVG favicon
├── icon-*.png          # PWA icons (72px–512px)
├── pngs/               # Body-part icons
│   ├── left-foot.png
│   ├── right-foot.png
│   ├── both-feet.png
│   ├── left-hand.png
│   ├── right-hand.png
│   └── both-hands.png
├── serve.json          # Local dev server config (npx serve)
├── package.json        # Dev scripts + sharp for icon generation
├── generate-icons.js   # Icon generation from SVG
└── SPEC.md             # Short project overview
```

---

## 🧑‍💻 Local Development

```bash
npm run dev
# or
npx serve . -l 3000
```

This starts a local HTTP server on port 3000 with proper MIME types for the PWA manifest and service worker.

---

## 📜 License

ISC