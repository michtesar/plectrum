# SPEC-1: plectrum — open-source Guitar Pro player (v1), editor later

- **Ticket:** `github #1` (https://github.com/michtesar/plectrum/issues/1)
- **T-Shirt Size:** `M` (Token Cap: `20M`)
- **Status:** `GATE-2-APPROVED`
- **Owner / Approver:** Michael
- **Last Updated:** 2026-12-03

## 1. Problem Statement & Intent
Build **plectrum**, a free and open-source (AGPL-3.0-or-later) desktop app that is a modern alternative to Guitar Pro. Version 1 is a **player only**: open Guitar Pro tab files, render notation and tablature, play them back with *good sounds*, and practice with them (tempo, loop, mute/solo tracks, metronome). The app is a beautiful, modern **Electron** app, macOS (Apple Silicon) only in v1. An **editor** is a separate follow-up feature (ticket #2) that needs its own spec and gates. Built on [alphaTab](https://alphatab.net) (MPL-2.0) for parsing, layout and synthesis; the application shell, UI, mixer, library, sound management and exports are ours.

## 2. Requirements (Source of Truth)
Every change in code, tests, commits, and PRs MUST trace back to one of these IDs.

| ID | Requirement | Priority | Verification Method |
|---|---|---|---|
| `REQ-001` | Open a score via File > Open, drag & drop onto the window, Open Recent, and macOS file association. Supported: `.gp3`, `.gp4`, `.gp5`, `.gpx` (GP6), `.gp` (GP7/8). | Must | Integration + E2E |
| `REQ-002` | Render every track as standard notation, tablature, or both (switchable per session). Corrupt or unsupported files show a clear error state and never crash the app. | Must | Unit + E2E |
| `REQ-003` | Transport: play / pause / stop, seek by clicking a bar or beat or the progress bar, playback cursor follows the music and the score auto-scrolls. Space toggles play/pause. | Must | E2E |
| `REQ-004` | Playback speed 50 % – 150 % in 5 % steps, pitch unchanged. | Must | Unit + E2E |
| `REQ-005` | Mixer: per-track mute / solo / volume plus master volume. Mix is remembered per file. | Must | Unit + E2E |
| `REQ-006` | Loop a selected bar range (select by click/drag on bars); loop toggle in transport; loop range remembered per file. | Must | Unit + E2E |
| `REQ-007` | Metronome (on/off) and count-in (off / 1 bar / 2 bars) before playback starts. | Must | Unit + E2E |
| `REQ-008` | View options: layout (page / horizontal), zoom 50 % – 200 %, track selection, theme (system / dark / light). Choices persist across launches. | Must | Unit + E2E |
| `REQ-009` | Sound engine: a small fallback SoundFont is bundled so playback works offline on first launch. On first launch the app offers to download the default high-quality SoundFont pack (progress, cancel, retry, resume-safe), verifies SHA-256, and switches to it. | Must | Integration + E2E |
| `REQ-010` | Import a user `.sf2` / `.sf3` from disk, validate it, and select the active sound source in settings. | Must | Integration + E2E |
| `REQ-011` | Export the current score as MIDI, WAV (offline render with the active sounds) and PDF; File > Print. | Must | Integration + E2E |
| `REQ-012` | Local library: Open Recent list with last-opened time and last position per file, stored on disk locally only. | Should | Unit + E2E |
| `REQ-013` | All UI strings are externalised through an i18n layer; English is the only shipped locale. | Must | Unit (lint/test for hard-coded strings) |
| `REQ-014` | Keyboard shortcuts for core actions (play, stop, loop, metronome, speed ±, zoom ±, next/prev bar, open). Documented in a shortcuts sheet. | Should | E2E |
| `REQ-015` | The default SoundFont pack is chosen by Michael after an **A/B listening test** of 3 free-licensed candidates rendered from the same fixture; the decision and its licence are recorded in `docs/evidence/1/sound-ab.md`. | Must | Manual evidence + licence check |
| `REQ-016` | Respect AGPL/MPL/SoundFont licences: `LICENSE` (AGPL-3.0-or-later), `THIRD_PARTY_NOTICES.md` generated in CI, and licence + source attribution shown in the About dialog. | Must | CI check |

## 3. Non-Functional Requirements
| ID | Constraint | Target |
|---|---|---|
| `NFR-001` | Cold start to interactive window | ≤ 2 s on Apple Silicon (M-series) |
| `NFR-002` | Playback quality | No audible underruns on a fixture with ≥ 6 tracks; cursor animation ≥ 60 fps while playing; seek latency ≤ 200 ms |
| `NFR-003` | Offline | Everything except the optional first-run sound download works with no network |
| `NFR-004` | Installer size | ≤ 150 MB. **Open point:** the Electron runtime alone is ~100 MB, so the earlier "< 50 MB installer" is not achievable; sounds are a separate download (≤ 150 MB) |
| `NFR-005` | Platform | macOS 14+ on Apple Silicon (`arm64`) only |
| `NFR-006` | Accessibility | Whole UI keyboard-operable; text/UI contrast WCAG AA in both themes |
| `NFR-007` | Privacy | Zero telemetry, no accounts; the only network request ever made is the sound-pack download |
| `NFR-008` | Maintainability | TypeScript strict, ESLint + Prettier clean, no inline noise comments |

## 4. Explicit Non-Goals (Scope Fence)
Agents MUST NOT implement, install, or refactor anything listed here without a new approval.

- `NON-GOAL-001`: Score editing and saving changes back to files (editor = ticket #2). Only local mix/loop/position state is saved.
- `NON-GOAL-002`: Accounts, cloud sync, sharing, community library.
- `NON-GOAL-003`: Downloading tabs from other websites or any online tab search.
- `NON-GOAL-004`: Tuner, audio recording, MIDI input or MIDI output.
- `NON-GOAL-005`: Windows and Linux builds; web/PWA hosting; any server-side deployment.
- `NON-GOAL-006`: Code signing, notarization, auto-update (a later version).
- `NON-GOAL-007`: Import of MusicXML, MIDI, alphaTex, TuxGuitar `.tg` or other formats.
- `NON-GOAL-008`: UI languages other than English (i18n scaffolding only).
- `NON-GOAL-009`: Guitar Pro proprietary RSE sounds or any proprietary/unclear-licence sound data.
- `NON-GOAL-010`: Telemetry, analytics, crash-report upload.

## 5. UX / UI Design
- **Design Required:** `Yes`
- **Direction:** beautiful, modern, dark-first with a light theme; the score is the hero. Two variants shown in the inline mockup: **A "Nocturne"** (dark, amber accent, tracks sidebar left, transport bottom) and **B "Folio"** (editorial/paper, green accent, serif titles, transport on top, mixer right).
- **Screens to design after variant choice:** main player, first-run sound download, empty state (no file open), error state (bad file), settings (sound source, theme, shortcuts), About.
- **Decisions & Mockup Summary:** Gate 1 (2026-12-03) chose **variant B "Folio"** (editorial/paper look, green accent, serif titles, transport on top, mixer right) with a dark and a light theme. Mockup source: `docs/evidence/1/mockup.html` (committed after repo creation).

## 6. Architecture & Implementation Plan (Gate 2)
- **Stack (proposed):** Electron (latest stable, arm64) + `electron-vite` + TypeScript (strict) + React + Tailwind/CSS variables for theming + Zustand for state + alphaTab (`@coderline/alphatab`) for model/render/synth. Packaging with `electron-builder` (`.dmg`, arm64). Releases on GitHub Releases. Tests: Vitest (unit), Playwright for Electron (E2E).
- **Process model:** `main` (windows, menus, file dialogs, file association, fs, SoundFont download + verify, settings store), `preload` (narrow, typed `contextBridge` API), `renderer` (UI + alphaTab; no Node access).
- **Components / Files (planned):** `src/main/{index,menu,files,sounds,settings,security}.ts`, `src/preload/index.ts`, `src/renderer/{app,score,transport,mixer,library,settings,i18n}/`, `resources/fallback.sf2`, `scripts/{fixtures,notices}.ts`, `docs/{specs,evidence}/`.
- **Data / Storage:** JSON settings + library in Electron `userData`; SoundFont packs in `userData/sounds/`; no database.
- **Test fixtures:** original, licence-clean `.gp`/`.gp5`/`.gpx` files generated from alphaTex (no copyrighted songs), plus deliberately corrupt files.
- **Spikes before building (risk):** (1) alphaTab documents `.sf2` and `.sf3` support since 1.4.0 and `loadSoundFont(..., append)` for layering (fallback + pack): confirmed on paper per [docs](https://alphatab.net/docs/reference/api/loadsoundfont); still measure memory/latency of the chosen pack in Electron; (2) WAV export path; (3) PDF via `printToPDF` of the print layout. Outcome may change `REQ-009/010/011` (reported at Gate 2).
- **Work Breakdown (draft):**
  1. `[REQ-001, REQ-002]` Project scaffold, open file, render.
  2. `[REQ-003, REQ-004, REQ-007]` Transport, speed, metronome, count-in.
  3. `[REQ-005, REQ-006]` Mixer and loop.
  4. `[REQ-009, REQ-010, REQ-015]` Sound manager, first-run download, user SoundFonts, A/B evidence.
  5. `[REQ-008, REQ-012, REQ-013, REQ-014]` View options, library, i18n, shortcuts.
  6. `[REQ-011, REQ-016]` Exports, print, licences.
  7. `[NFR-*]` Performance and packaging pass.

## 7. Test Matrix (Gate 2)
| Requirement ID | Test Type | Test Location / Command | Expected Assertion |
|---|---|---|---|
| `REQ-001` | Integration + E2E | `tests/e2e/open.spec.ts` | Each supported fixture opens by dialog, drop, recent, file association; unsupported extension rejected |
| `REQ-002` | Unit + E2E | `tests/unit/score.test.ts`, `tests/e2e/render.spec.ts` | Track count/names match fixture; notation/tab/both toggles; corrupt file shows error, process alive |
| `REQ-003` | E2E | `tests/e2e/transport.spec.ts` | Play advances cursor; seek sets position; Space toggles |
| `REQ-004` | Unit + E2E | `tests/unit/speed.test.ts` | Speed bounds/steps clamp; playback rate reflected in synth |
| `REQ-005` | Unit + E2E | `tests/unit/mixer.test.ts` | Mute/solo matrix correct; mix restored on reopen |
| `REQ-006` | Unit + E2E | `tests/unit/loop.test.ts` | Playback wraps at loop end; range restored on reopen |
| `REQ-007` | Unit + E2E | `tests/unit/metronome.test.ts` | Count-in length = N bars before start position |
| `REQ-008` | Unit + E2E | `tests/e2e/view.spec.ts` | Layout/zoom/theme apply and persist after relaunch |
| `REQ-009` | Integration + E2E | `tests/integration/sounds.test.ts` (local mock server) | Fallback plays offline; download ok with correct hash; wrong hash / truncated / cancel leaves no active pack |
| `REQ-010` | Integration + E2E | `tests/integration/soundfont-import.test.ts` | Valid `.sf2/.sf3` selectable; garbage file rejected with message |
| `REQ-011` | Integration + E2E | `tests/integration/export.test.ts` | MIDI/WAV/PDF files produced, non-empty, MIDI parses back, WAV duration ≈ score duration |
| `REQ-012` | Unit + E2E | `tests/unit/library.test.ts` | Recents ordered, capped, missing files handled |
| `REQ-013` | Unit | `tests/unit/i18n.test.ts` + lint rule | No hard-coded UI strings |
| `REQ-014` | E2E | `tests/e2e/shortcuts.spec.ts` | Each documented shortcut triggers its action |
| `REQ-015` | Manual evidence | `docs/evidence/1/sound-ab.md` | Michael's choice + licence recorded |
| `REQ-016` | CI | `scripts/notices.ts --check` | Notices up to date, licences compatible with AGPL |
| `NFR-001/002` | Perf | `tests/perf/*.spec.ts` | Thresholds from section 3 met on the dev Mac |

## 8. Security & Deployment Strategy (Gate 2 — Mandatory)
| ID | Risk / Area | Mitigation |
|---|---|---|
| `SEC-001` | Electron hardening | `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, strict CSP, block `window.open` and navigation away from the app, permission requests denied by default, only latest stable Electron |
| `SEC-002` | IPC attack surface | Minimal typed `contextBridge` API; every channel validates sender and payload (zod); renderer never gets raw `fs` or paths it did not obtain through a main-process dialog/drop |
| `SEC-003` | Untrusted input files (GP files, SoundFonts) | Parsing happens in the sandboxed renderer; file size caps; corrupt/malicious fixtures in tests; failures isolated to an error state; no code execution from file contents |
| `SEC-004` | Sound-pack download | HTTPS only, single pinned URL (GitHub Release asset), SHA-256 and size compiled into the app, stream to temp file, verify, atomic move, delete on mismatch; no redirects to other hosts |
| `SEC-005` | Network egress | Main process blocks all requests except the pinned sound-pack URL (`session.webRequest`); no telemetry (NFR-007) |
| `SEC-006` | Supply chain | Lockfile committed, pinned versions, `npm audit` in CI, no unreviewed install scripts, notices check (REQ-016) |
| `SEC-007` | Unsigned builds | Release publishes SHA-256 of each artifact; README documents Gatekeeper steps and verification; signing is NON-GOAL-006 |
| `SEC-008` | Secrets | None required; CI uses only the repository token; nothing secret in the app |

- **Deployment Steps:** `npm run dist` builds the arm64 `.dmg`; a tagged GitHub Release (after publishing the repo) uploads the `.dmg`, checksums, and the sound pack. Until the first release, builds are local only.
- **Rollback Plan:** delete the release/tag and re-point "latest" to the previous tag; the app has no auto-update, so no remote client rollback is needed. Settings migrations are versioned and backward compatible.
- **Post-Deploy Verification:** install the `.dmg` on a clean macOS user, launch, open a fixture, first-run download succeeds, playback is audible, exports work, hash verified.

## 9. Approval Log
| Gate | Scope | Decision | Date |
|---|---|---|---|
| Gate 1 | PRD & Design (`REQ-*`, `NON-GOAL-*`) | Approved (variant B, NFR-004 ≤ 150 MB) | 2026-12-03 |
| Gate 2 | Plan, Test Matrix, Security & Deploy (`SEC-*`) | Approved | 2026-12-03 |
| Gate 2.5 | Implementation Decisions (PR #2 grill) | Approved: `app://plectrum/` read-only sandbox protocol; unified WebAudio click count-in for 1 & 2 bars (`REQ-007`); placeholder sound-pack config in v1 PR #2 with `REQ-015` follow-up PR; CI `npm audit --omit=dev`; runtime-only `THIRD_PARTY_NOTICES.md` | 2026-12-04 |
| Gate 3 | Final Scorecard, Verification Proof & Merge | Pending | — |
