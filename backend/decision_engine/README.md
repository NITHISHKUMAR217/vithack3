The final decision gate is in `shared/engine.js` and is called by both adapters.
It validates normalized coordinates, sample provenance, capacity and unlock confirmations.
It withholds markers when confirmed evidence or army availability is missing.
LLM advisories cannot override these gates or rewrite manually confirmed state.
