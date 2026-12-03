import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import {
  MAX_SOUNDFONT_FILE_BYTES,
  SUPPORTED_SOUNDFONT_EXTENSIONS,
} from '../shared/constants';
import { DEFAULT_SOUNDPACK_CONFIG } from '../shared/soundpack-config';
import { validateSoundFontBytes } from '../shared/soundfont-validate';
import type {
  SoundLoadPayload,
  SoundPackDownloadProgress,
  SoundPackMetadata,
  SoundSettings,
  SoundSourceKind,
  UserSoundFontEntry,
} from '../shared/types';
import type { SettingsStore } from './settings';

export interface SoundManagerOptions {
  soundsDir: string;
  fallbackPath: string;
  settingsStore: SettingsStore;
  packConfig?: SoundPackMetadata;
  allowLocalTestHttp?: boolean;
  onProgress?: (progress: SoundPackDownloadProgress) => void;
}

export class SoundManager {
  private readonly soundsDir: string;
  private readonly fallbackPath: string;
  private readonly settingsStore: SettingsStore;
  private readonly packConfig: SoundPackMetadata;
  private readonly allowLocalTestHttp: boolean;
  private readonly onProgress?: (progress: SoundPackDownloadProgress) => void;

  private activeAbortController: AbortController | null = null;
  private downloadProgress: SoundPackDownloadProgress = {
    phase: 'idle',
    downloadedBytes: 0,
    totalBytes: 0,
  };

  constructor(options: SoundManagerOptions) {
    this.soundsDir = options.soundsDir;
    this.fallbackPath = options.fallbackPath;
    this.settingsStore = options.settingsStore;
    this.packConfig = options.packConfig ?? DEFAULT_SOUNDPACK_CONFIG;
    this.allowLocalTestHttp = options.allowLocalTestHttp === true;
    this.onProgress = options.onProgress;

    fs.mkdirSync(this.soundsDir, { recursive: true });
    this.reconcileInstalledState();
  }

  getPackMetadata(): SoundPackMetadata {
    return { ...this.packConfig };
  }

  getDefaultPackPath(): string {
    return path.join(this.soundsDir, `${this.packConfig.id}.${this.packConfig.format}`);
  }

  getDefaultPackPartPath(): string {
    return `${this.getDefaultPackPath()}.part`;
  }

  getDownloadProgress(): SoundPackDownloadProgress {
    return { ...this.downloadProgress };
  }

  private emitProgress(progress: SoundPackDownloadProgress): void {
    this.downloadProgress = { ...progress };
    this.onProgress?.(this.downloadProgress);
  }

  private reconcileInstalledState(): void {
    const installedOnDisk = fs.existsSync(this.getDefaultPackPath());
    const current = this.settingsStore.getSound();
    if (current.defaultPackInstalled !== installedOnDisk) {
      this.settingsStore.setDefaultPackInstalled(installedOnDisk, false);
    }
    if (installedOnDisk) {
      this.downloadProgress = {
        phase: 'installed',
        downloadedBytes: this.packConfig.sizeBytes,
        totalBytes: this.packConfig.sizeBytes,
      };
    }
  }

  getStatus(): {
    settings: SoundSettings;
    pack: SoundPackMetadata;
    progress: SoundPackDownloadProgress;
    hasPartialDownload: boolean;
  } {
    this.reconcileInstalledState();
    return {
      settings: this.settingsStore.getSound(),
      pack: this.getPackMetadata(),
      progress: this.getDownloadProgress(),
      hasPartialDownload: fs.existsSync(this.getDefaultPackPartPath()),
    };
  }

  loadActiveSoundPayload(): SoundLoadPayload {
    const fallbackBuf = fs.readFileSync(this.fallbackPath);
    const fallbackBytes = new Uint8Array(
      fallbackBuf.buffer,
      fallbackBuf.byteOffset,
      fallbackBuf.byteLength,
    );
    const soundSettings = this.settingsStore.getSound();

    if (soundSettings.activeSource === 'default-pack') {
      const packPath = this.getDefaultPackPath();
      if (fs.existsSync(packPath)) {
        const packBuf = fs.readFileSync(packPath);
        return {
          fallbackBytes,
          overlayBytes: new Uint8Array(packBuf.buffer, packBuf.byteOffset, packBuf.byteLength),
          activeLabel: this.packConfig.name,
          activeSource: 'default-pack',
        };
      }
      this.settingsStore.setDefaultPackInstalled(false, false);
    }

    if (soundSettings.activeSource === 'user' && soundSettings.activeUserSoundFontId) {
      const entry = soundSettings.userSoundFonts.find(
        (u) => u.id === soundSettings.activeUserSoundFontId,
      );
      if (entry && fs.existsSync(entry.path)) {
        const userBuf = fs.readFileSync(entry.path);
        return {
          fallbackBytes,
          overlayBytes: new Uint8Array(userBuf.buffer, userBuf.byteOffset, userBuf.byteLength),
          activeLabel: entry.name,
          activeSource: 'user',
        };
      }
      this.settingsStore.selectSoundSource('fallback');
    }

    return {
      fallbackBytes,
      overlayBytes: null,
      activeLabel: 'SONiVOX Fallback',
      activeSource: 'fallback',
    };
  }

  selectSource(source: SoundSourceKind, userSoundFontId?: string | null): SoundSettings {
    return this.settingsStore.selectSoundSource(source, userSoundFontId);
  }

  dismissFirstRun(): SoundSettings {
    return this.settingsStore.dismissDefaultPackPrompt();
  }

  importUserSoundFont(sourcePath: string): {
    entry: UserSoundFontEntry;
    settings: SoundSettings;
  } {
    const resolved = path.resolve(sourcePath);
    const ext = path.extname(resolved).toLowerCase();
    if (!(SUPPORTED_SOUNDFONT_EXTENSIONS as readonly string[]).includes(ext)) {
      throw new Error('Only .sf2 and .sf3 SoundFont files are supported');
    }
    if (!fs.existsSync(resolved)) {
      throw new Error('SoundFont file does not exist');
    }
    const stat = fs.statSync(resolved);
    if (!stat.isFile()) {
      throw new Error('Selected path is not a regular file');
    }
    if (stat.size > MAX_SOUNDFONT_FILE_BYTES) {
      throw new Error('SoundFont file exceeds the 250 MB size limit');
    }

    const buf = fs.readFileSync(resolved);
    const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    const validation = validateSoundFontBytes(bytes, ext as '.sf2' | '.sf3');
    if (!validation.valid || !validation.format) {
      throw new Error(validation.reason ?? 'Invalid SoundFont file');
    }

    const id = crypto.randomUUID();
    const destPath = path.join(this.soundsDir, `user-${id}.${validation.format}`);
    const tmpPath = `${destPath}.tmp`;
    fs.writeFileSync(tmpPath, buf);
    fs.renameSync(tmpPath, destPath);

    const entry: UserSoundFontEntry = {
      id,
      name: path.basename(resolved),
      path: destPath,
      sizeBytes: buf.byteLength,
      format: validation.format,
      addedAt: Date.now(),
    };
    const settings = this.settingsStore.addUserSoundFont(entry, true);
    return { entry, settings };
  }

  removeUserSoundFont(id: string): SoundSettings {
    const { removed, sound } = this.settingsStore.removeUserSoundFont(id);
    if (removed && fs.existsSync(removed.path)) {
      try {
        fs.unlinkSync(removed.path);
      } catch {
        // Ignore cleanup failure for already-removed file
      }
    }
    return sound;
  }

  cancelDownload(): void {
    if (this.activeAbortController) {
      this.activeAbortController.abort();
      this.activeAbortController = null;
    }
  }

  private validateDownloadUrl(rawUrl: string, pinnedHost?: string): URL {
    const parsed = new URL(rawUrl);
    const isHttps = parsed.protocol === 'https:';
    const isAllowedLocalHttp =
      this.allowLocalTestHttp &&
      parsed.protocol === 'http:' &&
      (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost');

    if (!isHttps && !isAllowedLocalHttp) {
      throw new Error('Sound pack downloads require HTTPS');
    }
    if (pinnedHost && parsed.hostname !== pinnedHost) {
      throw new Error(`Redirect to unexpected host "${parsed.hostname}" rejected`);
    }
    return parsed;
  }

  async downloadDefaultPack(): Promise<SoundPackDownloadProgress> {
    if (this.activeAbortController) {
      throw new Error('A sound pack download is already in progress');
    }
    if (this.packConfig.isPlaceholder && !this.allowLocalTestHttp) {
      const progress: SoundPackDownloadProgress = {
        phase: 'error',
        downloadedBytes: 0,
        totalBytes: this.packConfig.sizeBytes,
        errorCode: 'PACK_NOT_PUBLISHED',
        errorMessage:
          'The default sound pack release is pending selection (REQ-015). Playback uses the bundled SONiVOX SoundFont, or you can import your own .sf2/.sf3 in Settings.',
      };
      this.emitProgress(progress);
      return progress;
    }

    const pinnedUrl = this.validateDownloadUrl(this.packConfig.url);
    const partPath = this.getDefaultPackPartPath();
    const finalPath = this.getDefaultPackPath();
    const expectedSize = this.packConfig.sizeBytes;
    const expectedSha = this.packConfig.sha256.toLowerCase();

    let existingBytes = 0;
    if (fs.existsSync(partPath)) {
      const stat = fs.statSync(partPath);
      if (stat.isFile() && stat.size > 0 && stat.size < expectedSize) {
        existingBytes = stat.size;
      } else {
        fs.unlinkSync(partPath);
      }
    }

    const controller = new AbortController();
    this.activeAbortController = controller;

    this.emitProgress({
      phase: 'downloading',
      downloadedBytes: existingBytes,
      totalBytes: expectedSize,
    });

    try {
      await this.streamToPartFile(pinnedUrl, pinnedUrl.hostname, partPath, existingBytes, controller);

      this.emitProgress({
        phase: 'verifying',
        downloadedBytes: expectedSize,
        totalBytes: expectedSize,
      });

      const partStat = fs.statSync(partPath);
      if (partStat.size !== expectedSize) {
        safeUnlink(partPath);
        const fail: SoundPackDownloadProgress = {
          phase: 'error',
          downloadedBytes: partStat.size,
          totalBytes: expectedSize,
          errorCode: 'SIZE_MISMATCH',
          errorMessage: `Downloaded size (${partStat.size} bytes) does not match expected size (${expectedSize} bytes)`,
        };
        this.emitProgress(fail);
        return fail;
      }

      const actualSha = await computeFileSha256(partPath);
      if (actualSha !== expectedSha) {
        safeUnlink(partPath);
        const fail: SoundPackDownloadProgress = {
          phase: 'error',
          downloadedBytes: 0,
          totalBytes: expectedSize,
          errorCode: 'HASH_MISMATCH',
          errorMessage: 'SHA-256 verification failed; partial download was deleted',
        };
        this.emitProgress(fail);
        return fail;
      }

      const partBytes = new Uint8Array(fs.readFileSync(partPath));
      const validation = validateSoundFontBytes(partBytes, `.${this.packConfig.format}`);
      if (!validation.valid) {
        safeUnlink(partPath);
        const fail: SoundPackDownloadProgress = {
          phase: 'error',
          downloadedBytes: 0,
          totalBytes: expectedSize,
          errorCode: 'INVALID_SOUNDFONT',
          errorMessage: validation.reason ?? 'Downloaded file is not a valid SoundFont',
        };
        this.emitProgress(fail);
        return fail;
      }

      fs.renameSync(partPath, finalPath);
      this.settingsStore.setDefaultPackInstalled(true, true);

      const done: SoundPackDownloadProgress = {
        phase: 'installed',
        downloadedBytes: expectedSize,
        totalBytes: expectedSize,
      };
      this.emitProgress(done);
      return done;
    } catch (err) {
      if (controller.signal.aborted) {
        const currentBytes = fs.existsSync(partPath) ? fs.statSync(partPath).size : 0;
        const cancelled: SoundPackDownloadProgress = {
          phase: 'cancelled',
          downloadedBytes: currentBytes,
          totalBytes: expectedSize,
        };
        this.emitProgress(cancelled);
        return cancelled;
      }
      safeUnlink(partPath);
      const message = err instanceof Error ? err.message : 'Download failed';
      const failed: SoundPackDownloadProgress = {
        phase: 'error',
        downloadedBytes: 0,
        totalBytes: expectedSize,
        errorCode: 'DOWNLOAD_ERROR',
        errorMessage: message,
      };
      this.emitProgress(failed);
      return failed;
    } finally {
      if (this.activeAbortController === controller) {
        this.activeAbortController = null;
      }
    }
  }

  private streamToPartFile(
    targetUrl: URL,
    pinnedHost: string,
    partPath: string,
    existingBytes: number,
    controller: AbortController,
    redirectsRemaining = 3,
  ): Promise<void> {
    const expectedSize = this.packConfig.sizeBytes;
    return new Promise((resolve, reject) => {
      if (controller.signal.aborted) {
        reject(new Error('Aborted'));
        return;
      }

      const transport = targetUrl.protocol === 'https:' ? https : http;
      const headers: Record<string, string> = {
        'User-Agent': 'plectrum/0.1.0',
      };
      if (existingBytes > 0) {
        headers['Range'] = `bytes=${existingBytes}-`;
      }

      const req = transport.get(
        targetUrl,
        { headers, signal: controller.signal },
        (res) => {
          const status = res.statusCode ?? 0;
          if (status >= 300 && status < 400 && res.headers.location) {
            res.resume();
            if (redirectsRemaining <= 0) {
              reject(new Error('Too many redirects'));
              return;
            }
            try {
              const nextUrl = this.validateDownloadUrl(
                new URL(res.headers.location, targetUrl).toString(),
                pinnedHost,
              );
              this.streamToPartFile(
                nextUrl,
                pinnedHost,
                partPath,
                existingBytes,
                controller,
                redirectsRemaining - 1,
              )
                .then(resolve)
                .catch(reject);
            } catch (redirectErr) {
              reject(redirectErr);
            }
            return;
          }

          if (status !== 200 && status !== 206) {
            res.resume();
            reject(new Error(`Server responded with HTTP ${status}`));
            return;
          }

          const appendMode = status === 206 && existingBytes > 0;
          let downloaded = appendMode ? existingBytes : 0;

          const writeStream = fs.createWriteStream(partPath, {
            flags: appendMode ? 'a' : 'w',
          });

          let settled = false;
          const fail = (error: Error): void => {
            if (settled) return;
            settled = true;
            res.destroy();
            writeStream.destroy();
            reject(error);
          };

          res.on('data', (chunk: Buffer) => {
            downloaded += chunk.byteLength;
            if (downloaded > expectedSize) {
              fail(new Error('Download exceeded expected file size'));
              return;
            }
            this.emitProgress({
              phase: 'downloading',
              downloadedBytes: downloaded,
              totalBytes: expectedSize,
            });
          });

          res.on('error', (err) => fail(err));
          res.on('aborted', () => fail(new Error('Connection aborted before completion')));
          writeStream.on('error', (err) => fail(err));
          writeStream.on('finish', () => {
            if (settled) return;
            if (!res.complete) {
              fail(new Error('Download truncated before response completed'));
              return;
            }
            settled = true;
            resolve();
          });

          res.pipe(writeStream);
        },
      );

      req.on('error', (err) => reject(err));
    });
  }
}

function computeFileSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(hash.digest('hex').toLowerCase()));
  });
}

function safeUnlink(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Ignore cleanup errors
  }
}
