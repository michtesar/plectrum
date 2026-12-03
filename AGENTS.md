# AGENTS.md — Factory Repo Rules

## Project
- **plectrum**: open-source (AGPL-3.0-or-later) Guitar Pro player for macOS (Electron + TypeScript + alphaTab). Editor is a later, separate feature.
- Language: code, specs, commits and issues in English.
- Current spec: `docs/specs/1-plectrum.md` (Gate 1 approved; Gate 2 pending). No production code before Gate 2 is approved.

## Source of Truth
- Approved specifications live in `docs/specs/<issue-id>-<slug>.md`.
- Before changing behavior, read the relevant spec and cite `REQ-xxx` / `SEC-xxx` in commit messages and the PR description.
- Never implement anything listed under `NON-GOAL-*` or outside approved requirements without explicit approval from Michael.

## Mandatory Finish Loop (No Half-Done Work)
Every approved change ends only when ALL applicable steps are verified:
1. Automated tests and linters pass locally (quote actual command + result).
2. Changes are committed cleanly (`<type>: <summary> [REQ-xxx]`) and pushed to `origin` (branch + PR unless Michael asked for direct push to `main`).
3. If published to a live target (e.g. a GitHub Release), verify it works and confirm local `HEAD` == remote == released tag.
4. Update the linked GitHub issue with evidence and final status.

## Security Hygiene
- Never commit secrets, tokens, `.env` values, or private keys.
- Flag any new open ports, external dependencies, or privilege changes before applying.
