import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { KEYBOARD_SHORTCUTS } from '../../src/shared/constants';
import { en } from '../../src/renderer/i18n/en';
import { formatBytes, formatDurationMs, t } from '../../src/renderer/i18n';
import type { TranslationKey } from '../../src/renderer/i18n';

function collectTsxFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsxFiles(full));
    } else if (entry.name.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results;
}

describe('i18n externalization [REQ-013]', () => {
  it('interpolates parameters and formats durations and bytes', () => {
    expect(t('transport.speedValue', { value: 115 })).toBe('115%');
    expect(t('transport.loopRange', { start: 2, end: 5 })).toBe('Loop 2–5');
    expect(formatDurationMs(0)).toBe('0:00');
    expect(formatDurationMs(125_000)).toBe('2:05');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.0 MB');
  });

  it('defines a non-empty English string for every documented shortcut', () => {
    for (const shortcut of KEYBOARD_SHORTCUTS) {
      const value = en[shortcut.labelKey as TranslationKey];
      expect(typeof value).toBe('string');
      expect(value.length).toBeGreaterThan(0);
    }
  });

  it('ensures every t("...") call in renderer TSX references a defined key', () => {
    const rendererDir = path.resolve(process.cwd(), 'src/renderer');
    const files = collectTsxFiles(rendererDir);
    expect(files.length).toBeGreaterThan(0);

    const keyCallRegex = /\bt\(\s*'([^']+)'/g;
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      for (const match of content.matchAll(keyCallRegex)) {
        const key = match[1];
        expect(key && key in en, `Missing i18n key "${key}" in ${file}`).toBe(true);
      }
    }
  });
});
