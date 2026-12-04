import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as alphaTab from '@coderline/alphatab';

const FIXTURES_DIR = path.resolve(process.cwd(), 'tests/fixtures');

const ETUDE_ALPHATEX = `
\\title "Etude in E Minor"
\\artist "Plectrum Fixtures"
\\album "Original Test Suite"
\\tempo 104
.
\\track ("Lead Guitar" "Lead")
\\instrument 25
\\tuning (E4 B3 G3 D3 A2 E2)
:4 0.6 2.6 3.6 5.6 | 0.5 2.5 3.5 5.5 | 0.4 2.4 4.4 5.4 | 7.4 5.4 4.4 2.4 |
:8 0.3 2.3 4.3 2.3 0.2 1.2 3.2 1.2 | 0.1 3.1 2.1 0.1 3.2 1.2 0.2 2.3 | 0.4 2.4 4.4 5.4 4.4 2.4 0.4 2.5 | :2 0.6 0.6 |

\\track ("Rhythm Guitar" "Rhy")
\\instrument 27
\\tuning (E4 B3 G3 D3 A2 E2)
:2 (0.6 2.5 2.4) (0.6 2.5 2.4) | (3.6 2.5 0.4) (3.6 2.5 0.4) | (0.5 2.4 2.3) (0.5 2.4 2.3) | (2.5 4.4 4.3) (2.5 4.4 4.3) |
:2 (0.6 2.5 2.4) (3.6 2.5 0.4) | (0.5 2.4 2.3) (2.5 4.4 4.3) | (0.6 2.5 2.4) (2.5 4.4 4.3) | :1 (0.6 2.5 2.4) |

\\track ("Electric Bass" "Bass")
\\instrument 33
\\tuning (G2 D2 A1 E1)
:4 0.4 0.4 2.4 3.4 | 3.4 3.4 2.4 0.4 | 0.3 0.3 2.3 3.3 | 2.3 2.3 0.3 2.4 |
:4 0.4 2.4 3.4 5.4 | 0.3 2.3 3.3 2.3 | 0.4 3.4 2.3 0.4 | :1 0.4 |

\\track ("Drums" "Drums")
\\instrument percussion
\\articulation defaults
:4 "Kick (hit)" "Hi-Hat (closed)" ("Snare (hit)" "Hi-Hat (closed)") "Hi-Hat (closed)" |
"Kick (hit)" "Hi-Hat (closed)" ("Snare (hit)" "Hi-Hat (closed)") "Hi-Hat (closed)" |
"Kick (hit)" "Hi-Hat (closed)" ("Snare (hit)" "Hi-Hat (closed)") "Hi-Hat (closed)" |
"Kick (hit)" "Hi-Hat (closed)" ("Snare (hit)" "Hi-Hat (closed)") "Crash medium (hit)" |
"Kick (hit)" "Hi-Hat (closed)" ("Snare (hit)" "Hi-Hat (closed)") "Hi-Hat (closed)" |
"Kick (hit)" "Hi-Hat (closed)" ("Snare (hit)" "Hi-Hat (closed)") "Hi-Hat (closed)" |
"Kick (hit)" "Hi-Hat (closed)" ("Snare (hit)" "Hi-Hat (closed)") "Hi-Hat (closed)" |
:1 ("Kick (hit)" "Crash medium (hit)") |
`;

const SIX_TRACK_ALPHATEX = `
\\title "Folio Sextet"
\\artist "Plectrum Performance Suite"
\\tempo 116
.
\\track ("Lead Guitar" "Lead")
\\instrument 29
\\tuning (E4 B3 G3 D3 A2 E2)
:8 0.1 2.1 3.1 5.1 7.1 5.1 3.1 2.1 | 0.2 1.2 3.2 5.2 3.2 1.2 0.2 2.3 | 0.3 2.3 4.3 5.3 4.3 2.3 0.3 2.4 | :2 0.1 0.1 |

\\track ("Harmony Guitar" "Harm")
\\instrument 27
\\tuning (E4 B3 G3 D3 A2 E2)
:8 3.2 5.2 7.2 8.2 10.2 8.2 7.2 5.2 | 3.3 5.3 7.3 9.3 7.3 5.3 3.3 5.4 | 4.4 5.4 7.4 9.4 7.4 5.4 4.4 5.5 | :2 3.2 3.2 |

\\track ("Acoustic Rhythm" "Acou")
\\instrument 25
\\tuning (E4 B3 G3 D3 A2 E2)
:4 (0.6 2.5 2.4) (0.6 2.5 2.4) (3.6 2.5 0.4) (3.6 2.5 0.4) | (0.5 2.4 2.3) (0.5 2.4 2.3) (2.5 4.4 4.3) (2.5 4.4 4.3) | (0.6 2.5 2.4) (3.6 2.5 0.4) (0.5 2.4 2.3) (2.5 4.4 4.3) | :1 (0.6 2.5 2.4) |

\\track ("Electric Piano" "Keys")
\\instrument 4
\\tuning (E4 B3 G3 D3 A2 E2)
:2 (0.4 0.3 0.2) (2.4 0.3 0.2) | (2.4 2.3 1.2) (4.4 4.3 4.2) | (0.4 0.3 0.2) (4.4 4.3 4.2) | :1 (0.4 0.3 0.2) |

\\track ("Bass Guitar" "Bass")
\\instrument 33
\\tuning (G2 D2 A1 E1)
:4 0.4 0.4 3.4 3.4 | 0.3 0.3 2.3 2.3 | 0.4 3.4 0.3 2.3 | :1 0.4 |

\\track ("Drum Kit" "Drums")
\\instrument percussion
\\articulation defaults
:4 "Kick (hit)" "Hi-Hat (closed)" ("Snare (hit)" "Hi-Hat (closed)") "Hi-Hat (closed)" |
"Kick (hit)" "Hi-Hat (closed)" ("Snare (hit)" "Hi-Hat (closed)") "Hi-Hat (closed)" |
"Kick (hit)" "Hi-Hat (closed)" ("Snare (hit)" "Hi-Hat (closed)") "Hi-Hat (closed)" |
:1 ("Kick (hit)" "Crash medium (hit)") |
`;

function extractFileFromZip(zipBytes: Uint8Array, targetFileName: string): Uint8Array {
  const buf = Buffer.from(zipBytes);
  let offset = 0;
  while (offset + 30 <= buf.length) {
    const sig = buf.readUInt32LE(offset);
    if (sig !== 0x04034b50) break;
    const compressionMethod = buf.readUInt16LE(offset + 8);
    const compressedSize = buf.readUInt32LE(offset + 18);
    const fileNameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const name = buf.subarray(offset + 30, offset + 30 + fileNameLen).toString('utf8');
    const dataStart = offset + 30 + fileNameLen + extraLen;
    const dataEnd = dataStart + compressedSize;
    if (name === targetFileName) {
      const payload = buf.subarray(dataStart, dataEnd);
      if (compressionMethod === 0) return new Uint8Array(payload);
      if (compressionMethod === 8) return new Uint8Array(zlib.inflateRawSync(payload));
      throw new Error(`Unsupported zip compression ${compressionMethod}`);
    }
    offset = dataEnd;
  }
  throw new Error(`Entry ${targetFileName} not found in zip`);
}

function buildGpxFromGpif(gpifBytes: Uint8Array): Uint8Array {
  const sectorSize = 4096;
  const dataSectors = Math.ceil(gpifBytes.length / sectorSize);
  const totalSectors = 2 + dataSectors;
  const out = Buffer.alloc(4 + totalSectors * sectorSize, 0);
  out.write('BCFS', 0, 'ascii');

  const dirOffset = 4 + sectorSize;
  out.writeInt32LE(2, dirOffset);
  out.write('score.gpif', dirOffset + 4, 'ascii');
  out.writeInt32LE(gpifBytes.length, dirOffset + 140);
  for (let i = 0; i < dataSectors; i++) {
    out.writeInt32LE(2 + i, dirOffset + 148 + i * 4);
  }
  out.writeInt32LE(0, dirOffset + 148 + dataSectors * 4);

  Buffer.from(gpifBytes).copy(out, 4 + 2 * sectorSize);
  return new Uint8Array(out);
}

class BinaryWriter {
  private chunks: Buffer[] = [];

  byte(v: number): void {
    this.chunks.push(Buffer.from([v & 0xff]));
  }

  sbyte(v: number): void {
    const b = Buffer.alloc(1);
    b.writeInt8(v, 0);
    this.chunks.push(b);
  }

  int16(v: number): void {
    const b = Buffer.alloc(2);
    b.writeInt16LE(v, 0);
    this.chunks.push(b);
  }

  int32(v: number): void {
    const b = Buffer.alloc(4);
    b.writeInt32LE(v, 0);
    this.chunks.push(b);
  }

  zeros(n: number): void {
    this.chunks.push(Buffer.alloc(n, 0));
  }

  stringByteLength(str: string, fixedLength: number): void {
    const encoded = Buffer.from(str, 'latin1').subarray(0, fixedLength);
    this.byte(encoded.length);
    const padded = Buffer.alloc(fixedLength, 0);
    encoded.copy(padded);
    this.chunks.push(padded);
  }

  stringIntByte(str: string): void {
    const encoded = Buffer.from(str, 'latin1');
    this.int32(encoded.length + 1);
    this.byte(encoded.length);
    this.chunks.push(encoded);
  }

  stringInt(str: string): void {
    const encoded = Buffer.from(str, 'latin1');
    this.int32(encoded.length);
    this.chunks.push(encoded);
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(Buffer.concat(this.chunks));
  }
}

function buildGp3To5Fixture(version: '3.00' | '4.06' | '5.00', title: string): Uint8Array {
  const verNum = version === '3.00' ? 300 : version === '4.06' ? 406 : 500;
  const w = new BinaryWriter();

  w.stringByteLength(`FICHIER GUITAR PRO v${version}`, 30);

  w.stringIntByte(title);
  w.stringIntByte('');
  w.stringIntByte('Plectrum Fixtures');
  w.stringIntByte('Original Test Suite');
  w.stringIntByte('Plectrum');
  if (verNum >= 500) {
    w.stringIntByte('Plectrum');
  }
  w.stringIntByte('CC0-1.0');
  w.stringIntByte('Plectrum');
  w.stringIntByte('');
  w.int32(0);

  if (verNum < 500) {
    w.byte(0);
  }

  if (verNum >= 400) {
    w.int32(1);
    for (let i = 0; i < 5; i++) {
      w.int32(1);
      w.stringInt('');
    }
  }

  if (verNum >= 500) {
    w.zeros(28);
    w.int16(0);
    for (let i = 0; i < 10; i++) {
      w.stringIntByte('');
    }
    w.stringIntByte('Moderate');
  }

  w.int32(110);
  w.int32(0);
  if (verNum >= 400) {
    w.byte(0);
  }

  for (let port = 0; port < 4; port++) {
    for (let ch = 0; ch < 16; ch++) {
      w.int32(ch === 0 ? 25 : 0);
      w.byte(12);
      w.byte(8);
      w.byte(0);
      w.byte(0);
      w.byte(0);
      w.byte(0);
      w.zeros(2);
    }
  }

  if (verNum >= 500) {
    for (let i = 0; i < 19; i++) {
      w.int16(-1);
    }
    w.zeros(4);
  }

  const barCount = 4;
  const trackCount = 1;
  w.int32(barCount);
  w.int32(trackCount);

  for (let b = 0; b < barCount; b++) {
    const flags = b === 0 ? 3 : 0;
    w.byte(flags);
    if (b === 0) {
      w.byte(4);
      w.byte(4);
    }
    if (verNum >= 500) {
      if ((flags & 3) !== 0) {
        w.zeros(4);
      }
      w.byte(0);
      w.byte(0);
      w.byte(0);
    }
  }

  w.byte(8);
  w.stringByteLength('Acoustic Guitar', 40);
  w.int32(6);
  const tuning = [64, 59, 55, 50, 45, 40, 0];
  for (const note of tuning) {
    w.int32(note);
  }
  w.int32(1);
  w.int32(1);
  w.int32(2);
  w.int32(24);
  w.int32(0);
  w.byte(45);
  w.byte(106);
  w.byte(85);
  w.byte(0);
  if (verNum >= 500) {
    w.byte(3);
    w.byte(0);
    w.byte(0);
    w.byte(0);
    w.byte(0);
    w.int32(0);
    w.int32(0);
    w.int32(0);
    w.zeros(10);
    w.byte(0);
    w.byte(0);
    w.zeros(16);
  }

  const barsFrets = [
    [0, 2, 3, 5],
    [0, 2, 3, 5],
    [0, 2, 4, 5],
    [7, 5, 3, 0],
  ];
  const barsStrings = [5, 4, 3, 2];

  for (let b = 0; b < barCount; b++) {
    if (verNum >= 500) {
      w.byte(0);
    }
    const frets = barsFrets[b] ?? [0, 0, 0, 0];
    const stringIdx = barsStrings[b] ?? 5;
    w.int32(frets.length);
    for (const fret of frets) {
      w.byte(0);
      w.sbyte(0);
      const stringBit = 1 << (6 - stringIdx);
      w.byte(stringBit);
      w.byte(32);
      w.byte(1);
      w.sbyte(fret);
      if (verNum >= 500) {
        w.byte(0);
        w.int16(0);
      }
    }
    if (verNum >= 500) {
      w.int32(0);
    }
  }

  return w.toUint8Array();
}

function main(): void {
  fs.mkdirSync(FIXTURES_DIR, { recursive: true });
  const settings = new alphaTab.Settings();
  const gp7Exporter = new alphaTab.exporter.Gp7Exporter();

  const etudeScore = alphaTab.importer.ScoreLoader.loadAlphaTex(ETUDE_ALPHATEX, settings);
  const etudeGp = gp7Exporter.export(etudeScore, settings);
  fs.writeFileSync(path.join(FIXTURES_DIR, 'etude-e-minor.gp'), etudeGp);

  const gpif = extractFileFromZip(etudeGp, 'Content/score.gpif');
  const etudeGpx = buildGpxFromGpif(gpif);
  fs.writeFileSync(path.join(FIXTURES_DIR, 'etude-e-minor.gpx'), etudeGpx);

  const sixTrackScore = alphaTab.importer.ScoreLoader.loadAlphaTex(SIX_TRACK_ALPHATEX, settings);
  const sixTrackGp = gp7Exporter.export(sixTrackScore, settings);
  fs.writeFileSync(path.join(FIXTURES_DIR, 'ensemble-six-tracks.gp'), sixTrackGp);

  const gp5 = buildGp3To5Fixture('5.00', 'Study in E Minor (GP5)');
  fs.writeFileSync(path.join(FIXTURES_DIR, 'study-gp5.gp5'), gp5);

  const gp4 = buildGp3To5Fixture('4.06', 'Study in E Minor (GP4)');
  fs.writeFileSync(path.join(FIXTURES_DIR, 'study-gp4.gp4'), gp4);

  const gp3 = buildGp3To5Fixture('3.00', 'Study in E Minor (GP3)');
  fs.writeFileSync(path.join(FIXTURES_DIR, 'study-gp3.gp3'), gp3);

  fs.writeFileSync(
    path.join(FIXTURES_DIR, 'corrupt-garbage.gp'),
    Buffer.from('NOT_A_VALID_GUITAR_PRO_FILE_0000111122223333', 'utf8'),
  );
  fs.writeFileSync(path.join(FIXTURES_DIR, 'corrupt-truncated.gp5'), gp5.subarray(0, 64));
  fs.writeFileSync(
    path.join(FIXTURES_DIR, 'corrupt-soundfont.sf2'),
    Buffer.from('RIFF\x20\x00\x00\x00NOT_SFBK_GARBAGE_DATA_HERE!!!!', 'binary'),
  );
  fs.writeFileSync(
    path.join(FIXTURES_DIR, 'unsupported.txt'),
    'Unsupported plain text fixture\n',
    'utf8',
  );

  const validFiles = [
    'etude-e-minor.gp',
    'etude-e-minor.gpx',
    'ensemble-six-tracks.gp',
    'study-gp5.gp5',
    'study-gp4.gp4',
    'study-gp3.gp3',
  ];

  for (const file of validFiles) {
    const bytes = new Uint8Array(fs.readFileSync(path.join(FIXTURES_DIR, file)));
    const parsed = alphaTab.importer.ScoreLoader.loadScoreFromBytes(bytes, settings);
    console.log(
      `Verified ${file}: title="${parsed.title}", tracks=${parsed.tracks.length}, bars=${parsed.masterBars.length}`,
    );
  }
}

main();
