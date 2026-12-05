# API contract

FastAPI interactive documentation: `http://localhost:8000/docs`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Actual backend, AI, vision and transport capability flags |
| GET / PUT | `/api/state` | Read or save the player's entered village, army and notes |
| GET | `/api/history` | Most recent 30 reviewed analyses |
| POST | `/api/analyze` | Scout → alternatives → critic → revision → final review |
| POST | `/api/schedule` | Compute a war-aware upgrade schedule |
| POST | `/api/army/check` | Check capacity, spell space and confirmed unlocks |
| POST | `/api/frame` | Optional image processing; suggestions stay unconfirmed |
| WebSocket | `/api/frames` | Python-only sequential frame request/reply; bounded, no growing queue |

Analysis request fields: `source`, `objects`, `army`, `village`, `style`.

Each object has `id`, `label`, `x`, `y`, `confidence`, `status`. Coordinates are normalized 0–1 against the full supplied image. `status` is `manual`, `sample`, `vision` or `yolo`. Sample annotations are rejected on real sources. At least three manually confirmed or explicitly sample structures are required for an accepted blueprint. Model detections alone cannot satisfy this requirement.

Army: `capacity`, `spellCapacity`, `confirmed`, `units`, `spells`. Each troop/spell row has `name`, integer `count`, integer `housing`, and boolean `unlocked`. Enter only available units. Housing and unlocks are not sourced from a current game catalog.

Village: `builders`, `builderAvailable` ISO timestamps, `labAvailable`, `resources`, `storage`, `wars`, `upgrades`, and readiness booleans. Upgrade rows require name, kind, positive duration `hours`, cost, resource and priority. War rows require a name, start and end. Dates are stored as UTC ISO timestamps; the UI displays local time.

Analysis response includes two `plans`, `events`, `warnings`, `blocked`, `defense`, `economy` and `readiness`. A rejected plan has no tactical markers. There is no success-probability field.

Frame request: `{ "image": "data:image/jpeg;base64,...", "requestVision": true }`. Keep under 3.8 MB. The Python adapter accepts JPEG or PNG with at most 8 million decoded pixels. Model output coordinates and labels are validated. The preview always returns `manual_required` and empty detections.

Secrets and raw frame contents are not included in logs or saved analysis histories. Backend errors return a reviewable `detail`; provider credentials should never appear in responses.
