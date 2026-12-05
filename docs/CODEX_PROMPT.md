# Continuation prompt for Codex / Antigravity

Continue the existing ClashMind project in this directory. Read README.md and docs/ARCHITECTURE.md first. Preserve the real rule engine and labeled evidence provenance; do not replace working behavior with mock data.

Goal: a convincing player-controlled Clash of Clans companion. No scrcpy, ADB, game-client access, automated tapping or troop deployment. Build on getDisplayMedia, screenshot and replay input, normalized snapshot overlays, actual army capacity checks, eight specialized review roles and war-aware builder/Laboratory scheduling.

Prioritize:

1. Run `npm test`, then run the zero-install preview on localhost:8787 and visually test every route.
2. Install frontend dependencies and verify the TypeScript/Vite build. Run FastAPI, test HTTP and WebSocket contracts, then test capture in Chrome/Edge with a real game window.
3. Evaluate a properly configured vision model or custom Clash detector against labeled screenshots. Report measured precision/recall and uncertainty; never fabricate confidence or hidden traps.
4. Add player-confirmed troop/hero levels, equipment, pets, siege and Clan Castle details with current, versioned source data. Do not invent unlocks, upgrade costs or training timers.
5. Test real attack replays for funnel splitting, target preference and conditional spell opportunities. Keep intended routes distinct from actual troop tracking. Do not claim a combat simulation.
6. Make a polished judge demonstration showing one rejected invalid army, one corrected blueprint, and one hero upgrade deferred beyond war while a short building job fills the gap.

Current limitations and validation are listed in README.md. Report actual test results and concrete remaining blockers. Never silently promote sample data or unconfirmed model output into verified player state.
