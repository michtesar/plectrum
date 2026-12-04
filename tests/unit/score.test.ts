import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as alphaTab from '@coderline/alphatab';

const FIXTURES = path.resolve(process.cwd(), 'tests/fixtures');

function loadFixture(name: string): Uint8Array {
  return new Uint8Array(fs.readFileSync(path.join(FIXTURES, name)));
}

describe('Score parsing [REQ-001, REQ-002, SEC-003]', () => {
  const settings = new alphaTab.Settings();

  it('parses .gp (GP7/8) with expected tracks and bars', () => {
    const score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(
      loadFixture('etude-e-minor.gp'),
      settings,
    );
    expect(score.title).toBe('Etude in E Minor');
    expect(score.tracks.map((t) => t.name)).toEqual([
      'Lead Guitar',
      'Rhythm Guitar',
      'Electric Bass',
      'Drums',
    ]);
    expect(score.masterBars.length).toBe(8);
  });

  it('parses .gpx, .gp5, .gp4, and .gp3 fixtures', () => {
    const cases: Array<[string, number, number]> = [
      ['etude-e-minor.gpx', 4, 8],
      ['study-gp5.gp5', 1, 4],
      ['study-gp4.gp4', 1, 4],
      ['study-gp3.gp3', 1, 4],
    ];
    for (const [file, expectedTracks, expectedBars] of cases) {
      const score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(loadFixture(file), settings);
      expect(score.tracks.length).toBe(expectedTracks);
      expect(score.masterBars.length).toBe(expectedBars);
    }
  });

  it('parses the 6-track performance fixture [NFR-002]', () => {
    const score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(
      loadFixture('ensemble-six-tracks.gp'),
      settings,
    );
    expect(score.tracks.length).toBe(6);
    expect(score.masterBars.length).toBe(4);
  });

  it('rejects corrupt and truncated files cleanly without crashing', () => {
    expect(() =>
      alphaTab.importer.ScoreLoader.loadScoreFromBytes(loadFixture('corrupt-garbage.gp'), settings),
    ).toThrow();
    expect(() =>
      alphaTab.importer.ScoreLoader.loadScoreFromBytes(
        loadFixture('corrupt-truncated.gp5'),
        settings,
      ),
    ).toThrow();
  });
});
