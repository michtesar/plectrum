# plectrum

An open-source (AGPL-3.0-or-later) Guitar Pro player for macOS (Apple Silicon), built with Electron, TypeScript, and [alphaTab](https://alphatab.net). An editor is planned separately.

## Features (v1)

- **Formats:** Open `.gp3`, `.gp4`, `.gp5`, `.gpx` (GP6), and `.gp` (GP7/8) via File > Open, drag & drop, Open Recent, or macOS file association.
- **Notation & Tablature:** Switch between Standard Notation, Tablature, or Both; Page or Horizontal layout; 50%–200% zoom; Folio dark and light themes (plus System).
- **Playback & Practice:** Play / Pause / Stop, beat & bar seeking with auto-scroll cursor, 50%–150% speed in 5% steps (pitch-preserving), click-and-drag bar looping, metronome, and 1- or 2-bar count-in.
- **Mixer & Library:** Per-track mute, solo, and volume plus master volume, remembered per file alongside loop range and last playback position—stored strictly locally.
- **Sounds:** Offline playback out of the box using the bundled SONiVOX EAS SoundFont (Apache-2.0); verified HTTPS + SHA-256 default sound pack download (progress, cancel, retry, resume-safe); custom `.sf2` / `.sf3` import.
- **Exports:** Export Standard MIDI (`.mid`), offline-rendered WAV (`.wav`) with your active sound source and mix, PDF (`.pdf`), and `File > Print`.
- **Privacy:** Zero telemetry, no accounts, no cloud sync. All network egress is blocked except the pinned sound-pack download URL.

## Development

```bash
npm install
npm run dev
```

### Verification Commands

```bash
npm run typecheck      # Strict TypeScript check
npm run lint           # ESLint + i18n hardcoded-string rule
npm run notices:check  # Verify THIRD_PARTY_NOTICES.md & AGPL compatibility
npm test               # Vitest unit + integration suite
npm run test:e2e       # Playwright Electron E2E + performance checks
npm run dist           # Build macOS arm64 .dmg into release/
```

## Installing Unsigned macOS Releases (`SEC-007`)

v1 releases are not Apple-notarized (code signing is deferred to a future milestone). Every GitHub Release publishes a `SHA256SUMS.txt` file alongside the `.dmg`:

1. Verify the downloaded `.dmg` checksum before opening:
   ```bash
   shasum -a 256 plectrum-<version>-arm64.dmg
   ```
   Confirm the digest matches `SHA256SUMS.txt` on the release page.
2. Drag **plectrum.app** into `/Applications`.
3. On first launch, macOS Gatekeeper will warn that the app is from an unidentified developer. Open **System Settings > Privacy & Security** and click **Open Anyway**, or right-click `plectrum.app` in `/Applications` and choose **Open**.

## License & Attribution

- **plectrum:** [GNU AGPL-3.0-or-later](LICENSE)
- **alphaTab:** MPL-2.0 ([alphatab.net](https://alphatab.net))
- **Bundled Fallback SoundFont (SONiVOX EAS):** Apache-2.0
- **Bravura Music Font:** SIL OFL-1.1
- Full dependency notices: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)
