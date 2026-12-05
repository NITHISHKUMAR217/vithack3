# ClashMind — AI War Room

A player-controlled Clash of Clans companion for scouting, conditional attack planning and war-aware village progression. No scrcpy, ADB, game login, taps, deployment automation or game-client modification.

## Run immediately (no downloads)

Install a current Node.js LTS release, version 22.13 or later. In this project folder:

```powershell
node scripts/preview.mjs
```

Open **http://localhost:8787** in Chrome or Edge. Click **Launch demo** for a fictional, clearly labeled scenario. This preview uses deterministic specialized agent rules and a real local SQLite database through Node's built-in SQLite support. It does not call an AI provider.

```powershell
npm test
```

The test suite uses an in-memory SQLite database and does not require a running server.

## Python backend and optional models

Python 3.11–3.13 and Node 22.13+ are required. Run from the project root:

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m uvicorn backend.api.main:app --host 127.0.0.1 --port 8000
```

Open **http://localhost:8000** for the same application, served by FastAPI. Interactive API documentation: **http://localhost:8000/docs**.

Set `AI_API_KEY`, `AI_BASE_URL` and `AI_MODEL` in `.env` to enable bounded, specialty-specific model advisories. Set `VISION_MODEL` to an image-capable OpenAI-compatible model to enable on-demand screenshot detection suggestions. The provider must support Chat Completions and JSON mode. Provider/model support varies. No model or credentials are bundled.

Vision suggestions remain unconfirmed. They cannot satisfy the scouting gate until the player confirms them. Model advisories cannot override deterministic rejection of an army or plan. The advisory team runs sequentially, and a failed provider call falls back to rules. Individual model calls have a timeout; no perpetual agent loop is used.

For a local detector, install `ultralytics` and set `YOLO_WEIGHTS` to an existing **custom Clash of Clans detector** whose labels match `DEFENSES` in `shared/engine.js`. Generic COCO weights cannot recognize these buildings. No trained detector or accuracy claim is included.

Optional OCR: install `pytesseract` and the Tesseract executable, make Tesseract available on PATH, then set `ENABLE_OCR=true`. OCR returns unconfirmed top-of-frame text, not reliable troop tracking.

## React / Vite development

The React shell mounts the same controller used by the zero-install preview. This keeps both implementations on one set of domain rules and UI behavior. The TypeScript shell includes reduced-motion-aware Framer Motion; most UI is implemented in the shared DOM controller and custom CSS. Recharts and Lucide are optional dependencies; the working preview uses inline SVG icons and an accessible CSS score chart.

```powershell
npm --prefix frontend install
npm --prefix frontend run dev
```

Run FastAPI on port 8000 in another terminal. Open **http://localhost:5173**. Vite proxies `/api` and WebSocket requests to FastAPI.

```powershell
npm --prefix frontend run build
```

The compiled shell is generated in `frontend/dist`. The supplied Python server serves the no-build client; hosting the compiled React version requires separately serving `frontend/dist` and proxying `/api` to FastAPI. This is a local single-user MVP. Public deployment needs authentication, rate limits, origin configuration and a production database design.

## Connect your actual game

1. Open Clash of Clans in Google Play Games on the laptop, or first mirror an Android phone with a compatible casting solution.
2. Click **Connect live screen** and choose the game window in the browser picker.
3. The game preview plays independently of frame sampling. **Start analysis** samples local frames at 2–5 fps and watches for large scene changes. It does not automatically spend model API calls.
4. Click **Freeze frame** on a clear base view. Select a building type, enable **Mark defenses**, and click its center. Optionally request one **Vision pass**, then confirm each suggestion.
5. In **Army Builder**, enter actual troops, spells, housing and unlock confirmations. Confirm your army.
6. Run **Agent review**. Inspect both approaches, critic findings and the final gate.
7. Play the conditional planning walkthrough. Enable **Adjust plan markers** to move positions. All markers are in the laptop preview only.
8. Resume the source to continue observing. Previous scouting is cleared when resuming; it is not silently attached to a new game view.

Chrome/Edge screen sharing requires localhost or HTTPS and a user click. Browser screen capture does not directly capture a USB phone. Phone Link, manufacturer casting and Windows casting support depend on the actual device. OBS Virtual Camera must already be running before selecting it. Entire-display capture can create a recursion effect; prefer the game window.

## Implemented behavior

| Area | Working behavior |
| --- | --- |
| Capture | Browser window/display capture, camera/OBS chooser, screenshot and local video input, pause sampling, stop, reconnect, freeze/resume |
| Evidence | Manual annotations; optional model/YOLO proposals with explicit provenance; normalized coordinates |
| Team | Eight specialized rule roles, critic rejection, tactician revision and chief review; optional backend model advisories |
| Attack | Two entry alternatives; composition-aware Dragon/Balloon and Giant/Wizard fundamentals; conditional spell prompts; both funnel edges |
| Overlay | Animated directional arrows and color-coded numbered markers; player adjustments; snapshot alignment |
| Economy | Resource reservations, storage checks, individual builder availability, laboratory queue, priority order and gap filling |
| War | Hero downtime deferred around overlapping war windows; transparent 100-point preparation checklist |
| Replay | Local playback, frame freeze, timestamped player observations and JSON export |
| Persistence | Army, village and notes in SQLite; browser fallback; analysis history; JSON import/export |

## Evidence boundaries

- The sample map is an original schematic, not a real player base or trained detector output.
- Local 2–5 fps sampling is separate from optional model inference, which is on demand. It is not full live tactical understanding.
- Blue arrows show an intended direction. They are not a pathfinding or combat simulation. Image-edge entry scores are qualitative heuristics, not tile-accurate geometry.
- Threat circles are visual highlights, not calibrated defense ranges. Deployment legality must be checked in game.
- Automatic troop tracking, spell counting, exact wall connectivity and hidden trap detection are not implemented.
- Live overlays are not tracked across panning or zooming. Use the frozen blueprint; resuming clears scouting.
- No star estimates, win probabilities or fabricated battle analytics are shown.
- Troop levels, equipment, hero/pet availability, building costs and upgrade durations need player confirmation. No account API is integrated.
- Magic items, Ore equipment recipes, income forecasts, discounts, Hero Hall prerequisites and special event exceptions are not automatically modeled.
- Builder and laboratory scheduling is real constraint logic. Its inputs still need to be correct. All hero downtime is conservatively protected for entered war windows.
- Current Home Village armies have no troop/spell training timers. This project does not invent them.

## Validation in this build environment

The Node domain and HTTP-handler tests were run: **21 passing**. They exercise critic rejection, provenance separation, normalized markers, war overlap, builder-gap filling, independent Laboratory scheduling, resource limits, state persistence and static-route restrictions. JavaScript syntax checks passed. A lightweight controller smoke test rendered all eleven routes and ran the sample review; it does not substitute for browser testing.

Python and npm dependency downloads were unavailable in the build environment. The React production build, Python adapter, optional model/YOLO/OCR integrations and browser capture could not be fully executed there. Computer use opened the actual Google Play Games village for reference, then the computer-use connection dropped before app UI testing. These are unverified integrations, not claimed test results.

See `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/DEMO.md` and `docs/GAME_REFERENCES.md`.
