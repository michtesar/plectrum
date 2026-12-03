import { describe, expect, it } from 'vitest';
import {
  APP_ORIGIN,
  buildContentSecurityPolicy,
  isAllowedRendererUrl,
} from '../../src/main/security';
import {
  loopRangeSchema,
  openPathPayloadSchema,
  saveFileMemoryPayloadSchema,
  viewSettingsPatchSchema,
} from '../../src/shared/ipc';
import { validateSoundFontBytes } from '../../src/shared/soundfont-validate';

describe('Security boundaries [SEC-001, SEC-002, SEC-003, SEC-005]', () => {
  it('generates strict production CSP blocking external hosts and objects', () => {
    const csp = buildContentSecurityPolicy(false);
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('https://');
    expect(csp).not.toContain('http://');
  });

  it('allows only app origin, blob/data, and dev localhost when in dev', () => {
    expect(isAllowedRendererUrl(`${APP_ORIGIN}/index.html`, false)).toBe(true);
    expect(isAllowedRendererUrl('blob:app://plectrum/123', false)).toBe(true);
    expect(isAllowedRendererUrl('https://example.com', false)).toBe(false);
    expect(isAllowedRendererUrl('file:///etc/passwd', false)).toBe(false);
    expect(isAllowedRendererUrl('http://localhost:5173/', false)).toBe(false);
    expect(isAllowedRendererUrl('http://localhost:5173/', true, 'http://localhost:5173')).toBe(
      true,
    );
  });

  it('validates IPC payloads with strict Zod schemas', () => {
    expect(openPathPayloadSchema.safeParse({ path: '' }).success).toBe(false);
    expect(viewSettingsPatchSchema.safeParse({ zoom: 500 }).success).toBe(false);
    expect(viewSettingsPatchSchema.safeParse({ theme: 'neon' }).success).toBe(false);
    expect(loopRangeSchema.safeParse({ startBar: 5, endBar: 2 }).success).toBe(false);
    expect(
      saveFileMemoryPayloadSchema.safeParse({
        path: '/ok.gp',
        lastPositionMs: -1,
        mix: { masterVolume: 1, tracks: {} },
        loopRange: null,
        loopEnabled: false,
      }).success,
    ).toBe(false);
  });

  it('rejects malformed or truncated SoundFont binaries', () => {
    expect(validateSoundFontBytes(new Uint8Array([1, 2, 3])).valid).toBe(false);
    const fakeRiff = Buffer.from('RIFF\x20\x00\x00\x00WAVEfmt 123456789012345678901234');
    expect(validateSoundFontBytes(new Uint8Array(fakeRiff)).valid).toBe(false);
  });
});
