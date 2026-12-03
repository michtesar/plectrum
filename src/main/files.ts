import fs from 'node:fs';
import path from 'node:path';
import { dialog } from 'electron';
import type { BrowserWindow } from 'electron';
import { MAX_SCORE_FILE_BYTES, SUPPORTED_SCORE_EXTENSIONS } from '../shared/constants';
import type { OpenedScoreFile, SupportedScoreExtension } from '../shared/types';
import type { SettingsStore } from './settings';

export function isSupportedScoreExtension(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return (SUPPORTED_SCORE_EXTENSIONS as readonly string[]).includes(ext);
}

export function sanitizeBaseFileName(input: string): string {
  const withoutControls = Array.from(input, (ch) => (ch.charCodeAt(0) < 32 ? '_' : ch)).join('');
  const cleaned = withoutControls
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > 0 ? cleaned.slice(0, 120) : 'score';
}

export class ScoreFileManager {
  private readonly authorizedPaths = new Set<string>();
  private readonly settingsStore: SettingsStore;

  constructor(settingsStore: SettingsStore) {
    this.settingsStore = settingsStore;
    for (const recent of settingsStore.getRecents()) {
      this.authorizedPaths.add(path.resolve(recent.path));
    }
  }

  authorizePath(filePath: string): string {
    const resolved = path.resolve(filePath);
    this.authorizedPaths.add(resolved);
    return resolved;
  }

  isAuthorizedPath(filePath: string): boolean {
    return this.authorizedPaths.has(path.resolve(filePath));
  }

  readAuthorizedScoreFile(rawPath: string, requirePreAuthorized: boolean): OpenedScoreFile {
    const resolved = path.resolve(rawPath);
    if (requirePreAuthorized && !this.authorizedPaths.has(resolved)) {
      throw new Error('File path is not authorized');
    }
    if (!isSupportedScoreExtension(resolved)) {
      const ext = path.extname(resolved) || '(none)';
      throw new Error(
        `Unsupported file type "${ext}". Supported formats: ${SUPPORTED_SCORE_EXTENSIONS.join(', ')}`,
      );
    }
    if (!fs.existsSync(resolved)) {
      throw new Error('File no longer exists on disk');
    }
    const stat = fs.statSync(resolved);
    if (!stat.isFile()) {
      throw new Error('Selected path is not a regular file');
    }
    if (stat.size <= 0) {
      throw new Error('File is empty');
    }
    if (stat.size > MAX_SCORE_FILE_BYTES) {
      throw new Error('Score file exceeds the 25 MB limit');
    }

    const buffer = fs.readFileSync(resolved);
    this.authorizedPaths.add(resolved);
    this.settingsStore.recordRecentOpen(resolved);
    const memory = this.settingsStore.getFileMemory(resolved);

    return {
      path: resolved,
      fileName: path.basename(resolved),
      sizeBytes: buffer.byteLength,
      data: new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength),
      memory,
    };
  }

  async openWithDialog(win: BrowserWindow): Promise<OpenedScoreFile | null> {
    const extensions = SUPPORTED_SCORE_EXTENSIONS.map((ext: SupportedScoreExtension) =>
      ext.slice(1),
    );
    const result = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      filters: [{ name: 'Guitar Pro Scores', extensions }],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    const chosen = result.filePaths[0];
    if (!chosen) return null;
    this.authorizePath(chosen);
    return this.readAuthorizedScoreFile(chosen, true);
  }

  async saveExportWithDialog(
    win: BrowserWindow,
    format: 'midi' | 'wav',
    suggestedBaseName: string,
    data: Uint8Array,
  ): Promise<string | null> {
    const ext = format === 'midi' ? 'mid' : 'wav';
    const filterName = format === 'midi' ? 'Standard MIDI File' : 'WAV Audio';
    const safeName = sanitizeBaseFileName(suggestedBaseName);
    const result = await dialog.showSaveDialog(win, {
      defaultPath: `${safeName}.${ext}`,
      filters: [{ name: filterName, extensions: [ext] }],
    });
    if (result.canceled || !result.filePath) {
      return null;
    }
    const targetPath = result.filePath;
    const tmpPath = `${targetPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, data);
    fs.renameSync(tmpPath, targetPath);
    return targetPath;
  }

  async exportPdfWithDialog(win: BrowserWindow, suggestedBaseName: string): Promise<string | null> {
    const safeName = sanitizeBaseFileName(suggestedBaseName);
    const result = await dialog.showSaveDialog(win, {
      defaultPath: `${safeName}.pdf`,
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (result.canceled || !result.filePath) {
      return null;
    }
    const pdfBuffer = await win.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      margins: {
        top: 0.4,
        bottom: 0.4,
        left: 0.4,
        right: 0.4,
      },
    });
    const targetPath = result.filePath;
    const tmpPath = `${targetPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, pdfBuffer);
    fs.renameSync(tmpPath, targetPath);
    return targetPath;
  }

  printScore(win: BrowserWindow): Promise<boolean> {
    return new Promise((resolve) => {
      win.webContents.print({ silent: false, printBackground: true }, (success) => {
        resolve(success);
      });
    });
  }
}
