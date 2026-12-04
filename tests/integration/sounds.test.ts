import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SettingsStore } from '../../src/main/settings';
import { SoundManager } from '../../src/main/sounds';
import type { SoundPackMetadata } from '../../src/shared/types';

const FALLBACK_PATH = path.resolve(process.cwd(), 'resources/fallback.sf2');
const PAYLOAD_BYTES = fs.readFileSync(FALLBACK_PATH);
const PAYLOAD_SHA256 = crypto.createHash('sha256').update(PAYLOAD_BYTES).digest('hex');

let server: http.Server;
let baseUrl = '';
let mode: 'ok' | 'wrong-hash' | 'truncate' | 'slow' | 'redirect-external' = 'ok';

beforeAll(async () => {
  server = http.createServer((req, res) => {
    if (mode === 'redirect-external') {
      res.writeHead(302, { Location: 'https://evil.example.com/pack.sf2' });
      res.end();
      return;
    }

    if (mode === 'truncate') {
      res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(PAYLOAD_BYTES.byteLength),
      });
      res.write(PAYLOAD_BYTES.subarray(0, 65536));
      res.destroy();
      return;
    }

    const body =
      mode === 'wrong-hash'
        ? Buffer.concat([
            PAYLOAD_BYTES.subarray(0, PAYLOAD_BYTES.byteLength - 4),
            Buffer.from('BAD!'),
          ])
        : PAYLOAD_BYTES;

    const rangeHeader = req.headers.range;
    let start = 0;
    if (rangeHeader && rangeHeader.startsWith('bytes=')) {
      const parsed = Number.parseInt(rangeHeader.replace('bytes=', '').split('-')[0] ?? '0', 10);
      if (Number.isFinite(parsed) && parsed > 0 && parsed < body.byteLength) {
        start = parsed;
      }
    }

    const slice = body.subarray(start);
    if (start > 0) {
      res.writeHead(206, {
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(slice.byteLength),
        'Content-Range': `bytes ${start}-${body.byteLength - 1}/${body.byteLength}`,
      });
    } else {
      res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(slice.byteLength),
      });
    }

    if (mode === 'slow') {
      const chunkSize = 65536;
      let offset = 0;
      const sendNext = (): void => {
        if (res.destroyed) return;
        if (offset >= slice.byteLength) {
          res.end();
          return;
        }
        res.write(slice.subarray(offset, offset + chunkSize));
        offset += chunkSize;
        setTimeout(sendNext, 25);
      };
      sendNext();
      return;
    }

    res.end(slice);
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Failed to bind mock server');
  }
  baseUrl = `http://127.0.0.1:${addr.port}/pack.sf2`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

function createManager(
  packOverrides?: Partial<SoundPackMetadata>,
  allowLocalTestHttp = true,
): { tmpDir: string; manager: SoundManager; settingsStore: SettingsStore } {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plectrum-sound-test-'));
  const settingsStore = new SettingsStore(tmpDir);
  const packConfig: SoundPackMetadata = {
    id: 'test-pack',
    name: 'Test Pack',
    version: '1.0.0',
    license: 'Apache-2.0',
    url: baseUrl,
    sha256: PAYLOAD_SHA256,
    sizeBytes: PAYLOAD_BYTES.byteLength,
    format: 'sf2',
    isPlaceholder: false,
    ...packOverrides,
  };
  const manager = new SoundManager({
    soundsDir: path.join(tmpDir, 'sounds'),
    fallbackPath: FALLBACK_PATH,
    settingsStore,
    packConfig,
    allowLocalTestHttp,
  });
  return { tmpDir, manager, settingsStore };
}

describe('SoundManager download & verification [REQ-009, SEC-004]', () => {
  it('loads bundled fallback offline before any pack is downloaded', () => {
    const { tmpDir, manager } = createManager();
    try {
      const payload = manager.loadActiveSoundPayload();
      expect(payload.activeSource).toBe('fallback');
      expect(payload.fallbackBytes.byteLength).toBe(PAYLOAD_BYTES.byteLength);
      expect(payload.overlayBytes).toBeNull();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('downloads, verifies SHA-256, atomically moves, and activates pack', async () => {
    mode = 'ok';
    const { tmpDir, manager } = createManager();
    try {
      const result = await manager.downloadDefaultPack();
      expect(result.phase).toBe('installed');
      expect(fs.existsSync(manager.getDefaultPackPath())).toBe(true);
      expect(fs.existsSync(manager.getDefaultPackPartPath())).toBe(false);

      const loaded = manager.loadActiveSoundPayload();
      expect(loaded.activeSource).toBe('default-pack');
      expect(loaded.overlayBytes?.byteLength).toBe(PAYLOAD_BYTES.byteLength);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('deletes temp file and leaves no active pack on SHA-256 mismatch', async () => {
    mode = 'wrong-hash';
    const { tmpDir, manager } = createManager();
    try {
      const result = await manager.downloadDefaultPack();
      expect(result.phase).toBe('error');
      expect(result.errorCode).toBe('HASH_MISMATCH');
      expect(fs.existsSync(manager.getDefaultPackPath())).toBe(false);
      expect(fs.existsSync(manager.getDefaultPackPartPath())).toBe(false);
      expect(manager.loadActiveSoundPayload().activeSource).toBe('fallback');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('deletes temp file and leaves no active pack on truncated stream', async () => {
    mode = 'truncate';
    const { tmpDir, manager } = createManager();
    try {
      const result = await manager.downloadDefaultPack();
      expect(result.phase).toBe('error');
      expect(fs.existsSync(manager.getDefaultPackPath())).toBe(false);
      expect(fs.existsSync(manager.getDefaultPackPartPath())).toBe(false);
      expect(manager.loadActiveSoundPayload().activeSource).toBe('fallback');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('cancels safely leaving no active pack, then resumes cleanly via HTTP Range', async () => {
    mode = 'slow';
    const { tmpDir, manager } = createManager();
    try {
      const promise = manager.downloadDefaultPack();
      await new Promise((r) => setTimeout(r, 80));
      manager.cancelDownload();
      const cancelled = await promise;
      expect(cancelled.phase).toBe('cancelled');
      expect(fs.existsSync(manager.getDefaultPackPath())).toBe(false);
      expect(manager.loadActiveSoundPayload().activeSource).toBe('fallback');

      mode = 'ok';
      const resumed = await manager.downloadDefaultPack();
      expect(resumed.phase).toBe('installed');
      expect(fs.existsSync(manager.getDefaultPackPath())).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('rejects redirects to other hosts and rejects non-HTTPS in production mode', async () => {
    mode = 'redirect-external';
    const { tmpDir, manager } = createManager();
    try {
      const redirectResult = await manager.downloadDefaultPack();
      expect(redirectResult.phase).toBe('error');
      expect(fs.existsSync(manager.getDefaultPackPath())).toBe(false);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    const prod = createManager({}, false);
    try {
      await expect(prod.manager.downloadDefaultPack()).rejects.toThrow(/HTTPS/i);
    } finally {
      fs.rmSync(prod.tmpDir, { recursive: true, force: true });
    }
  });
});
