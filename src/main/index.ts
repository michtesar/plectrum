import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, protocol, session } from 'electron';
import { IPC_CHANNELS } from '../shared/ipc';
import { DEFAULT_SOUNDPACK_CONFIG } from '../shared/soundpack-config';
import { isSupportedScoreExtension, ScoreFileManager } from './files';
import { registerIpcHandlers } from './ipc-handlers';
import { buildApplicationMenu } from './menu';
import {
  APP_HOST,
  APP_ORIGIN,
  APP_PROTOCOL,
  applySessionSecurity,
  hardenBrowserWindow,
} from './security';
import { SettingsStore } from './settings';
import { SoundManager } from './sounds';

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_PROTOCOL,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.otf': 'font/otf',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
  '.wasm': 'application/wasm',
  '.sf2': 'application/octet-stream',
  '.sf3': 'application/octet-stream',
};

let mainWindow: BrowserWindow | null = null;
let pendingOpenPaths: string[] = [];
let fileManager: ScoreFileManager | null = null;
let rendererReady = false;

function resolveResourcePath(relativeFile: string): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, relativeFile);
  }
  const direct = path.resolve(app.getAppPath(), relativeFile);
  if (fs.existsSync(direct)) return direct;
  return path.resolve(app.getAppPath(), 'resources', relativeFile);
}

function registerAppProtocol(rendererDir: string): void {
  const rootDir = path.resolve(rendererDir);
  protocol.handle(APP_PROTOCOL, async (request) => {
    const parsed = new URL(request.url);
    if (parsed.hostname !== APP_HOST) {
      return new Response('Forbidden', { status: 403 });
    }
    const rawPath = decodeURIComponent(parsed.pathname);
    const relative = rawPath === '/' ? 'index.html' : rawPath.replace(/^\/+/, '');
    const candidate = path.resolve(rootDir, relative);
    if (candidate !== rootDir && !candidate.startsWith(`${rootDir}${path.sep}`)) {
      return new Response('Forbidden', { status: 403 });
    }
    if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) {
      return new Response('Not Found', { status: 404 });
    }
    const ext = path.extname(candidate).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
    const data = await fs.promises.readFile(candidate);
    return new Response(data, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'no-cache',
      },
    });
  });
}

function deliverOpenFile(filePath: string): void {
  if (!isSupportedScoreExtension(filePath)) return;
  const resolved = path.resolve(filePath);
  if (fileManager) {
    fileManager.authorizePath(resolved);
  }
  if (mainWindow && !mainWindow.isDestroyed() && rendererReady) {
    mainWindow.webContents.send(IPC_CHANNELS.EVENTS_OPEN_FILE_PATH, resolved);
  } else {
    pendingOpenPaths.push(resolved);
  }
}

function extractArgvScoreFiles(argv: string[]): string[] {
  return argv
    .slice(1)
    .filter((arg) => !arg.startsWith('-') && isSupportedScoreExtension(arg) && fs.existsSync(arg));
}

app.on('open-file', (event, filePath) => {
  event.preventDefault();
  deliverOpenFile(filePath);
});

const singleInstanceLock = app.requestSingleInstanceLock();
if (!singleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
    for (const filePath of extractArgvScoreFiles(commandLine)) {
      deliverOpenFile(filePath);
    }
  });

  app.whenReady().then(() => {
    const devServerUrl = process.env['ELECTRON_RENDERER_URL'];
    const isDev = Boolean(devServerUrl);
    const rendererDir = path.resolve(__dirname, '../renderer');

    if (!isDev) {
      registerAppProtocol(rendererDir);
    }

    applySessionSecurity(session.defaultSession, {
      isDev,
      devServerUrl,
      pinnedSoundPackUrl: DEFAULT_SOUNDPACK_CONFIG.url,
    });

    const userDataDir = app.getPath('userData');
    const settingsStore = new SettingsStore(userDataDir);
    fileManager = new ScoreFileManager(settingsStore);

    const fallbackPath = resolveResourcePath('fallback.sf2');
    const noticesPath = app.isPackaged
      ? path.join(process.resourcesPath, 'THIRD_PARTY_NOTICES.md')
      : path.resolve(app.getAppPath(), 'THIRD_PARTY_NOTICES.md');

    const soundManager = new SoundManager({
      soundsDir: path.join(userDataDir, 'sounds'),
      fallbackPath,
      settingsStore,
      onProgress: (progress) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send(IPC_CHANNELS.EVENTS_SOUND_DOWNLOAD_PROGRESS, progress);
        }
      },
    });

    const createWindow = (): BrowserWindow => {
      rendererReady = false;
      const win = new BrowserWindow({
        width: 1240,
        height: 820,
        minWidth: 920,
        minHeight: 620,
        title: 'plectrum',
        titleBarStyle: 'hiddenInset',
        trafficLightPosition: { x: 14, y: 12 },
        backgroundColor: '#13120e',
        show: true,
        webPreferences: {
          preload: path.resolve(__dirname, '../preload/index.cjs'),
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
          webSecurity: true,
          allowRunningInsecureContent: false,
          spellcheck: false,
        },
      });

      hardenBrowserWindow(win, { isDev, devServerUrl });

      win.webContents.once('did-finish-load', () => {
        rendererReady = true;
        for (const p of pendingOpenPaths) {
          fileManager?.authorizePath(p);
          win.webContents.send(IPC_CHANNELS.EVENTS_OPEN_FILE_PATH, p);
        }
        pendingOpenPaths = [];
      });

      win.on('closed', () => {
        if (mainWindow === win) {
          mainWindow = null;
          rendererReady = false;
        }
      });

      if (isDev && devServerUrl) {
        void win.loadURL(devServerUrl);
      } else {
        void win.loadURL(`${APP_ORIGIN}/index.html`);
      }

      return win;
    };

    registerIpcHandlers({
      getWindow: () => mainWindow,
      settingsStore,
      fileManager,
      soundManager,
      isDev,
      devServerUrl,
      noticesPath,
    });

    buildApplicationMenu(() => mainWindow, settingsStore.getRecents());

    for (const filePath of extractArgvScoreFiles(process.argv)) {
      deliverOpenFile(filePath);
    }

    mainWindow = createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
