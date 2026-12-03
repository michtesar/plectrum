# plectrum

A free and open-source desktop player for Guitar Pro tabs, with good sounds and a modern design. An editor will follow after the player.

> **Status: pre-alpha, specification phase.** There is no runnable app yet. See [`docs/specs/1-plectrum.md`](docs/specs/1-plectrum.md) for the approved requirements and scope.

## Plan for v1 (player)

- Open `.gp3`, `.gp4`, `.gp5`, `.gpx` and `.gp` files
- Notation and tablature rendering
- Playback with a SoundFont synth: speed, loop, per-track mute/solo/volume, metronome, count-in
- Bring your own `.sf2`/`.sf3` SoundFont, or download the default sound pack on first launch
- Export to MIDI, WAV and PDF
- macOS (Apple Silicon) first; everything stays on your machine, no accounts, no telemetry

## Built with

- [alphaTab](https://alphatab.net) (MPL-2.0) for score parsing, rendering and synthesis
- Electron and TypeScript

## License

[AGPL-3.0-or-later](LICENSE). Third-party licences are listed in `THIRD_PARTY_NOTICES.md` once the build exists.
