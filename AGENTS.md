# Checkpoint — Grok (xAI), 2027-01-01

This file is the handoff for later agents (Claude Code, Codex, Anti-Gravity, Grok).
From commit `feat/uf-edges` onward, **UF edge** mnemonics work beside the existing **UFR corners**.

## What was added

- `pairs-uf-edges.json` is the read-only source for edges: buffer `UF`, 22 letters, 440 pairs, 1759 mnemonics.
- Do **not** rewrite `pairs-y2awmo.json`. Corners stay the source of truth for UFR.
- Learn (**Навчання**) and Practice (**Практика**) each have a **Кути / Ребра** switch. Letters, pairs, sessions, stats and review reset follow the selected piece.
- The scramble journal looks up formulas by `piece + pair`, so the same letter pair (for example `АВ`) can exist in both sets without overwriting the other.

## Pair ids (do not renumber)

| Piece | Source id in JSON | Id stored in the app and in localStorage |
| --- | --- | --- |
| Corners | 1..378 | unchanged, 1..378 |
| Edges | 1..440 | source id + `EDGE_ID_OFFSET` (100000) → 100001..100440 |

Existing corner favorites, SM-2 reviews, attempts and generated images keep their old keys. Never key progress by the Cyrillic pair alone.

## Where the switch lives

- [src/App.tsx](src/App.tsx) — learn screen and the settings reset scope.
- [src/Training.tsx](src/Training.tsx) — practice screen. Session keys start with `corners:` or `edges:`.
- [src/model.ts](src/model.ts) — `pairsFor`, `lettersFor`, `EDGE_ID_OFFSET`.
- [src/studyLogic.ts](src/studyLogic.ts) — `scopedPairs(scope, piece)`.
- [src/solveLog.ts](src/solveLog.ts) — piece-scoped pair map.
