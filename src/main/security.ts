import type { BrowserWindow, IpcMainInvokeEvent, Session } from 'electron';

export const APP_PROTOCOL = 'app';
export const APP_HOST = 'plectrum';
export const APP_ORIGIN = `${APP_PROTOCOL}://${APP_HOST}`;

export function buildContentSecurityPolicy(isDev: boolean): string {
  if (isDev) {
    return [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
      "img-src 'self' data: blob:",
      "worker-src 'self' blob:",
      "connect-src 'self' http://localhost:* ws://localhost:*",
      "media-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'none'",
      "frame-ancestors 'none'",
    ].join('; ');
  }

  return [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob:",
    "worker-src 'self' blob:",
    "connect-src 'self'",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export function isAllowedRendererUrl(
  rawUrl: string,
  isDev: boolean,
  devServerUrl?: string,
): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'blob:' || parsed.protocol === 'data:') {
      return true;
    }
    if (parsed.protocol === `${APP_PROTOCOL}:` && parsed.hostname === APP_HOST) {
      return true;
    }
    if (isDev && devServerUrl) {
      const devOrigin = new URL(devServerUrl).origin;
      if (parsed.origin === devOrigin) {
        return true;
      }
      if (
        (parsed.protocol === 'ws:' || parsed.protocol === 'wss:') &&
        parsed.hostname === 'localhost'
      ) {
        return true;
      }
      if (parsed.protocol === 'devtools:') {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function applySessionSecurity(
  ses: Session,
  options: { isDev: boolean; devServerUrl?: string; pinnedSoundPackUrl: string },
): void {
  const csp = buildContentSecurityPolicy(options.isDev);

  ses.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });

  ses.setPermissionCheckHandler(() => false);

  ses.webRequest.onBeforeRequest((details, callback) => {
    if (isAllowedRendererUrl(details.url, options.isDev, options.devServerUrl)) {
      callback({ cancel: false });
      return;
    }
    if (details.url === options.pinnedSoundPackUrl) {
      callback({ cancel: false });
      return;
    }
    callback({ cancel: true });
  });

  ses.webRequest.onHeadersReceived((details, callback) => {
    if (!isAllowedRendererUrl(details.url, options.isDev, options.devServerUrl)) {
      callback({ responseHeaders: details.responseHeaders });
      return;
    }
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [csp],
      },
    });
  });
}

export function hardenBrowserWindow(
  win: BrowserWindow,
  options: { isDev: boolean; devServerUrl?: string },
): void {
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  win.webContents.on('will-navigate', (event, navigationUrl) => {
    if (!isAllowedRendererUrl(navigationUrl, options.isDev, options.devServerUrl)) {
      event.preventDefault();
    }
  });

  win.webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });
}

export function assertAuthorizedIpcSender(
  event: IpcMainInvokeEvent,
  win: BrowserWindow | null,
  options: { isDev: boolean; devServerUrl?: string },
): void {
  if (!win || win.isDestroyed()) {
    throw new Error('IPC rejected: no active window');
  }
  if (event.sender.id !== win.webContents.id) {
    throw new Error('IPC rejected: unexpected sender');
  }
  if (event.senderFrame && event.senderFrame !== win.webContents.mainFrame) {
    throw new Error('IPC rejected: subframe access denied');
  }
  const senderUrl = event.senderFrame?.url ?? event.sender.getURL();
  if (!isAllowedRendererUrl(senderUrl, options.isDev, options.devServerUrl)) {
    throw new Error('IPC rejected: unauthorized origin');
  }
}
