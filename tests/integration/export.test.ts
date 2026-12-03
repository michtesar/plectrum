import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as alphaTab from '@coderline/alphatab';
import { encodeStereoFloat32ToWav, parseWavHeader } from '../../src/shared/wav';

const FIXTURE_GP = path.resolve(process.cwd(), 'tests/fixtures/etude-e-minor.gp');
const FALLBACK_SF2 = path.resolve(process.cwd(), 'resources/fallback.sf2');

function createNullSynthOutput(sampleRate: number): alphaTab.synth.ISynthOutput {
  const noopEvent = { on: () => () => {}, off: () => {} };
  return {
    sampleRate,
    ready: noopEvent,
    samplesPlayed: noopEvent,
    sampleRequest: noopEvent,
    open: () => {},
    play: () => {},
    pause: () => {},
    destroy: () => {},
    addSamples: () => {},
    resetSamples: () => {},
    activate: () => {},
    enumerateOutputDevices: async () => [],
    setOutputDevice: async () => {},
    getOutputDevice: async () => null,
  } as unknown as alphaTab.synth.ISynthOutput;
}

describe('MIDI and offline WAV export [REQ-011]', () => {
  it('exports SMF1.0 MIDI that is non-empty and parses back with valid MThd/MTrk chunks', () => {
    const settings = new alphaTab.Settings();
    const gpBytes = new Uint8Array(fs.readFileSync(FIXTURE_GP));
    const score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(gpBytes, settings);

    const midiFile = new alphaTab.midi.MidiFile();
    midiFile.format = alphaTab.midi.MidiFileFormat.MultiTrack;
    const handler = new alphaTab.midi.AlphaSynthMidiFileHandler(midiFile, true);
    new alphaTab.midi.MidiFileGenerator(score, settings, handler).generate();
    const midiBytes = midiFile.toBinary();

    expect(midiBytes.byteLength).toBeGreaterThan(200);
    expect(Buffer.from(midiBytes.subarray(0, 4)).toString('ascii')).toBe('MThd');

    const view = new DataView(midiBytes.buffer, midiBytes.byteOffset, midiBytes.byteLength);
    const headerLen = view.getUint32(4, false);
    const format = view.getUint16(8, false);
    const trackCount = view.getUint16(10, false);
    expect(headerLen).toBe(6);
    expect(format).toBe(1);
    expect(trackCount).toBeGreaterThanOrEqual(4);
    expect(Buffer.from(midiBytes.subarray(14, 18)).toString('ascii')).toBe('MTrk');
  });

  it('renders offline WAV with active SoundFont whose duration matches the score and is non-silent', () => {
    const settings = new alphaTab.Settings();
    const gpBytes = new Uint8Array(fs.readFileSync(FIXTURE_GP));
    const score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(gpBytes, settings);

    const midiFile = new alphaTab.midi.MidiFile();
    const handler = new alphaTab.midi.AlphaSynthMidiFileHandler(midiFile, false);
    new alphaTab.midi.MidiFileGenerator(score, settings, handler).generate();

    const sf2Bytes = new Uint8Array(fs.readFileSync(FALLBACK_SF2));
    const synth = new alphaTab.synth.AlphaSynth(createNullSynthOutput(44100), 500);
    const opts = new alphaTab.synth.AudioExportOptions();
    opts.sampleRate = 44100;
    opts.soundFonts = [sf2Bytes];
    opts.masterVolume = 1.0;

    const exporter = synth.exportAudio(opts, midiFile, [], new Map());
    const chunks: Float32Array[] = [];
    let endTimeMs = 0;
    let peak = 0;
    while (true) {
      const chunk = exporter.render(500);
      if (!chunk) break;
      chunks.push(chunk.samples);
      endTimeMs = chunk.endTime;
      for (let i = 0; i < chunk.samples.length; i++) {
        const v = Math.abs(chunk.samples[i] ?? 0);
        if (v > peak) peak = v;
      }
    }

    const wavBytes = encodeStereoFloat32ToWav(chunks, 44100);
    const header = parseWavHeader(wavBytes);
    expect(header.sampleRate).toBe(44100);
    expect(header.channels).toBe(2);
    expect(header.bitsPerSample).toBe(16);
    expect(peak).toBeGreaterThan(0.05);

    const expectedSeconds = endTimeMs / 1000;
    expect(Math.abs(header.durationSeconds - expectedSeconds)).toBeLessThan(0.5);
  });
});
