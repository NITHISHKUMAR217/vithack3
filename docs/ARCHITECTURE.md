# Architecture

The product deliberately separates visible evidence, strategy suggestions and verified constraints.

```mermaid
flowchart TD
    S["Screen, screenshot or replay"] --> F["Local preview and frame freeze"]
    F --> E["Manual confirmation or optional vision proposals"]
    E --> T["Scout and Tactician"]
    T --> C["Critic and revision"]
    V["Confirmed army and village state"] --> C
    V --> U["Economy and War Preparation"]
    C --> R["Chief Reviewer and deterministic gates"]
    U --> R
    R --> O["Snapshot blueprint and upgrade timeline"]
```

Frontend: `frontend/public/app.js` is the shared application controller. It renders both modes and all tools, uses an independent MediaStream/video preview, local single-flight frame sampling, and normalized SVG overlays. `frontend/src/main.tsx` mounts that controller in React. The no-build client allows running without package downloads.

Domain: `shared/engine.js` is the authoritative rule engine. It is used directly by Node and by the browser offline fallback. FastAPI calls it through a bounded JSON stdin/stdout process bridge (`scripts/engine.mjs`). This adds a Node runtime dependency to Python but avoids two diverging versions of safety and scheduling logic.

Agents: deterministic roles build a concise review transcript from evidence. `backend/agents/team.py` defines optional specialty-specific model advisors. `backend/orchestrator/service.py` narrows context by specialty and coordinates sequential review. Model output is advisory; it cannot replace coordinates or alter the final plan gate.

Economy: a priority-ordered interval scheduler allocates confirmed balances and finds earliest free builder gaps. Laboratory work uses its own queue. Hero tasks cannot overlap any entered war window. A lower-priority building can occupy a gap before a delayed high-priority hero task. This is not a globally optimal progression model; priorities, costs and durations are supplied by the player.

Persistence: preview uses Node SQLite; Python uses SQLAlchemy SQLite. These adapters have separate database files. Export/import player state when switching between them. Raw captures are not written to either database.

Vision: `backend/vision/pipeline.py` validates image format and dimensions, computes OpenCV sharpness, and optionally invokes custom YOLO weights or a vision provider. Suggestions carry provenance and stay unconfirmed. OCR is optional, bounded and returns unconfirmed text.

Privacy: capture starts only from a player click. Screen preview and sampling stay local. A Vision pass sends one image to the configured local backend and, if configured, its model provider. Agent review sends supplied structure coordinates and player state to the configured provider when AI is enabled. Credentials stay in `.env` on the backend.

This is a local single-user application, not a hosted multi-tenant service.
