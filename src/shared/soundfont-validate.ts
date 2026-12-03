import { MAX_SOUNDFONT_FILE_BYTES } from './constants';

export interface SoundFontValidationResult {
  valid: boolean;
  format?: 'sf2' | 'sf3';
  majorVersion?: number;
  minorVersion?: number;
  reason?: string;
}

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let result = '';
  for (let i = 0; i < length; i++) {
    result += String.fromCharCode(bytes[offset + i] ?? 0);
  }
  return result;
}

function readUInt32LE(bytes: Uint8Array, offset: number): number {
  const b0 = bytes[offset] ?? 0;
  const b1 = bytes[offset + 1] ?? 0;
  const b2 = bytes[offset + 2] ?? 0;
  const b3 = bytes[offset + 3] ?? 0;
  return (b0 | (b1 << 8) | (b2 << 16) | (b3 << 24)) >>> 0;
}

function readUInt16LE(bytes: Uint8Array, offset: number): number {
  const b0 = bytes[offset] ?? 0;
  const b1 = bytes[offset + 1] ?? 0;
  return (b0 | (b1 << 8)) >>> 0;
}

export function validateSoundFontBytes(
  bytes: Uint8Array,
  expectedExtension?: '.sf2' | '.sf3',
): SoundFontValidationResult {
  if (bytes.byteLength < 36) {
    return { valid: false, reason: 'File is too small to be a valid SoundFont' };
  }
  if (bytes.byteLength > MAX_SOUNDFONT_FILE_BYTES) {
    return { valid: false, reason: 'SoundFont file exceeds the 250 MB size limit' };
  }

  const riff = readAscii(bytes, 0, 4);
  if (riff !== 'RIFF') {
    return { valid: false, reason: 'Missing RIFF container header' };
  }

  const declaredSize = readUInt32LE(bytes, 4);
  if (declaredSize < 24 || declaredSize + 8 > bytes.byteLength + 1) {
    return { valid: false, reason: 'RIFF chunk size is truncated or corrupt' };
  }

  const formType = readAscii(bytes, 8, 4);
  if (formType !== 'sfbk') {
    return { valid: false, reason: 'RIFF file is not a SoundFont bank (sfbk)' };
  }

  const foundLists = new Set<string>();
  let majorVersion: number | undefined;
  let minorVersion: number | undefined;

  let offset = 12;
  const endOffset = Math.min(bytes.byteLength, declaredSize + 8);
  while (offset + 8 <= endOffset) {
    const chunkId = readAscii(bytes, offset, 4);
    const chunkSize = readUInt32LE(bytes, offset + 4);
    const dataStart = offset + 8;
    const dataEnd = dataStart + chunkSize;
    if (dataEnd > endOffset) {
      return { valid: false, reason: `Chunk "${chunkId}" extends past end of file` };
    }

    if (chunkId === 'LIST' && chunkSize >= 4) {
      const listType = readAscii(bytes, dataStart, 4);
      foundLists.add(listType);

      if (listType === 'INFO') {
        let sub = dataStart + 4;
        while (sub + 8 <= dataEnd) {
          const subId = readAscii(bytes, sub, 4);
          const subSize = readUInt32LE(bytes, sub + 4);
          if (subId === 'ifil' && subSize >= 4 && sub + 12 <= dataEnd) {
            majorVersion = readUInt16LE(bytes, sub + 8);
            minorVersion = readUInt16LE(bytes, sub + 10);
          }
          sub += 8 + subSize + (subSize % 2);
        }
      }
    }

    offset = dataEnd + (chunkSize % 2);
  }

  for (const required of ['INFO', 'sdta', 'pdta']) {
    if (!foundLists.has(required)) {
      return { valid: false, reason: `Missing required SoundFont section "${required}"` };
    }
  }

  const detectedFormat: 'sf2' | 'sf3' =
    majorVersion === 3 ? 'sf3' : expectedExtension === '.sf3' ? 'sf3' : 'sf2';

  return {
    valid: true,
    format: detectedFormat,
    majorVersion,
    minorVersion,
  };
}
