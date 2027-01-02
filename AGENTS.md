# Checkpoint — Grok (xAI), 2027-01-02

This file is the handoff for later agents (Claude Code, Codex, Anti-Gravity, Grok).
Read this section first. The 2027-01-01 notes below still apply and must not be undone.

## Stable snapshot — do not move

**`v1.1-stable`** is the return point for this app (timer, Blind Solution, letter colors, both journals, Android 1.1). It is an immovable Git tag and a GitHub Release.

- Keep working on `main`. New commits belong there.
- Never delete, move, or force-update `v1.1-stable`. The older tag `v1.0-stable` is a previous snapshot; leave it too.
- To restore this exact tree, check out `v1.1-stable` or branch from it. Do not rewrite `main` history unless the user explicitly asks to roll the default branch back.

## What the app is now

Offline Ukrainian 3-Style trainer for 3x3 blind, plus a speedcube timer. The home screen is the timer. The drawer order is timer, **Журнал** (automatic timer history), learn, practice, **Журнал 3BLD** (manual memo words, do not merge these stores), settings. The visible product name is **Тренажер для Блайнду** (`index.html`, Capacitor `appName`, Android `strings.xml`). The npm package name stays `ufr-3style-trainer`.

Timer solves, including a snapshot of `solveBlind` at the moment of stop, live in `localStorage` key `ufr-3style-timer-v1` (version 2) through [src/timer/solveStore.ts](src/timer/solveStore.ts). Version 1 records without `blind` still load. Penalty edits and deletes go through that store so the journal and the timer stay in sync. Do not write this list from a second `useState`.

The timer home screen is a graphite deck (`#0A0C0E` / `#13171B`, brass `#C8B273`). Header: menu, scramble, journal shortcut. Digits stay above a bottom deck with tabs Керування, Розгортка, Розбір. While `running`, hide the header and the deck. Розбір is two compact lines per piece; the full cards stay in the Blind Solution sheet.

In Blind Solution, tapping a mnemonic toggles that word in `progress.favorites[pairId]`, which is a `string[]`. Several words on one pair can stay starred. A legacy backup still stores one slot number or one word; `parseProgress` turns it into `[word]`. Corner ids `1..378` and edge ids `100001..100440` stay separate keys. Do not key favorites by the Cyrillic pair alone. Summary rows show every starred word, joined by a comma, or the first mnemonic when none is starred.

Android debug build is **1.1** (`versionCode` 2) in [android/app/build.gradle](android/app/build.gradle). The web shell links to `public/UFR-3-Style-Trainer-1.1.apk`. A fresh installable file is also produced by the **Android Debug APK** workflow; its artifact is `app-debug-apk`.

## Timer

- [src/timer/TimerScreen.tsx](src/timer/TimerScreen.tsx) — scramble, cube net, hold-to-start, +2 / DNF, Mo3 / Ao5 / Ao12.
- [src/timer/useTimer.ts](src/timer/useTimer.ts) — pointer and space handling only. No UI, no `localStorage`, no `setInterval`.
- [src/timer/stats.ts](src/timer/stats.ts) — pure time math. `Math.round` only at the end.
- [src/timer/cube.ts](src/timer/cube.ts) — Kociemba facelets, order U R F D L B. `next[dest] = cur[src]`.
- Solves live in `localStorage` key `ufr-3style-timer-v1`. That store is separate from trainer progress. Do not merge them.

While the timer is `holding`, `ready` or `running`, the BLD button is hidden. The header and the deck hide only while `running`. Opening the blind sheet sets `enabled` to false so Space and pointer events do not start a solve.

## Blind solution (3-style, no pseudo-swap while tracing)

Button **Blind Solution** on the timer opens [src/timer/BlindSheet.tsx](src/timer/BlindSheet.tsx). The trace is [src/timer/blindTrace.ts](src/timer/blindTrace.ts) (`solveBlind`). It is offline and uses the two JSON files already in the repo.

| Piece | Buffer | Buffer sticker | Parity helper |
| --- | --- | --- | --- |
| Edges | UF | `U8` | UR |
| Corners | UFR | `U9` | UBR |

Edges and corners are traced separately. The sheet shows a letter-pair row and, under it, the starred words for each pair (or the first mnemonic). Tapping a word toggles it without clearing the other stars on that pair. Parity, when present, is the J-b perm (lambda): `R U R' F' R U R' U' R' F R2 U' R' U'`. Flips and twists are a separate block.

Six edge pairs in the JSON do not follow `UF → s1 → s2`. They are listed in `KNOWN_EDGE_FORMULA_MISMATCHES` (`БЧ`, `ПЖ`, `СЖ`, `ТЖ`, `ТП`, `ХЗ`). Do not "fix" the global direction to match them.

## Letter colors

[src/stickers.tsx](src/stickers.tsx) paints each letter by the face of its sticker: U white, D yellow, F green, B blue, R red, L orange. A pair chip is split half and half. Learn can sort letters by that color. Corner `К` and edge `К` are different colors because they are different stickers. Do not share one palette across pieces.

## Do not break

- Corner ids stay 1..378. Edge ids stay 100001..100440 (`EDGE_ID_OFFSET`).
- Do not rewrite `pairs-y2awmo.json` or `pairs-uf-edges.json` to "clean up" letters.
- Gemini and Cloudflare keys stay in device storage only. They are not in the JSON backup and must not be committed.
- `android/app/src/main/assets/public` is generated by `npx cap sync android`. CI must sync, not `cap add`, while `android/` is in the repo.

## Previous checkpoint — 2027-01-01

From commit `feat/uf-edges` onward, **UF edge** mnemonics work beside the existing **UFR corners**.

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
