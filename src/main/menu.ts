import { app, Menu } from 'electron';
import type { BrowserWindow, MenuItemConstructorOptions } from 'electron';
import { IPC_CHANNELS } from '../shared/ipc';
import type { MenuCommand, RecentFileEntry } from '../shared/types';

function sendMenuCommand(win: BrowserWindow | null, command: MenuCommand): void {
  if (!win || win.isDestroyed()) return;
  win.webContents.send(IPC_CHANNELS.EVENTS_MENU_COMMAND, command);
}

export function buildApplicationMenu(
  getWindow: () => BrowserWindow | null,
  recents: readonly RecentFileEntry[],
): void {
  const recentItems: MenuItemConstructorOptions[] =
    recents.length > 0
      ? recents.slice(0, 10).map((item) => ({
          label: item.title ? `${item.title} — ${item.fileName}` : item.fileName,
          enabled: item.exists !== false,
          click: () => sendMenuCommand(getWindow(), { type: 'open-recent', path: item.path }),
        }))
      : [{ label: 'No Recent Scores', enabled: false }];

  const template: MenuItemConstructorOptions[] = [
    {
      label: app.name,
      submenu: [
        {
          label: 'About plectrum',
          click: () => sendMenuCommand(getWindow(), { type: 'open-about' }),
        },
        { type: 'separator' },
        {
          label: 'Settings…',
          accelerator: 'CmdOrCtrl+,',
          click: () => sendMenuCommand(getWindow(), { type: 'open-settings' }),
        },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'File',
      submenu: [
        {
          label: 'Open…',
          accelerator: 'CmdOrCtrl+O',
          click: () => sendMenuCommand(getWindow(), { type: 'open-file' }),
        },
        {
          label: 'Open Recent',
          submenu: recentItems,
        },
        { type: 'separator' },
        {
          label: 'Export MIDI…',
          click: () => sendMenuCommand(getWindow(), { type: 'export-midi' }),
        },
        {
          label: 'Export WAV…',
          click: () => sendMenuCommand(getWindow(), { type: 'export-wav' }),
        },
        {
          label: 'Export PDF…',
          click: () => sendMenuCommand(getWindow(), { type: 'export-pdf' }),
        },
        { type: 'separator' },
        {
          label: 'Print…',
          accelerator: 'CmdOrCtrl+P',
          click: () => sendMenuCommand(getWindow(), { type: 'print' }),
        },
        { type: 'separator' },
        { role: 'close' },
      ],
    },
    {
      label: 'Playback',
      submenu: [
        {
          label: 'Play / Pause',
          click: () => sendMenuCommand(getWindow(), { type: 'toggle-play' }),
        },
        {
          label: 'Stop',
          click: () => sendMenuCommand(getWindow(), { type: 'stop' }),
        },
        { type: 'separator' },
        {
          label: 'Toggle Loop',
          click: () => sendMenuCommand(getWindow(), { type: 'toggle-loop' }),
        },
        {
          label: 'Toggle Metronome',
          click: () => sendMenuCommand(getWindow(), { type: 'toggle-metronome' }),
        },
        {
          label: 'Cycle Count-in',
          click: () => sendMenuCommand(getWindow(), { type: 'cycle-count-in' }),
        },
        { type: 'separator' },
        {
          label: 'Increase Speed (+5%)',
          click: () => sendMenuCommand(getWindow(), { type: 'speed-up' }),
        },
        {
          label: 'Decrease Speed (−5%)',
          click: () => sendMenuCommand(getWindow(), { type: 'speed-down' }),
        },
      ],
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Zoom In',
          accelerator: 'CmdOrCtrl+Plus',
          click: () => sendMenuCommand(getWindow(), { type: 'zoom-in' }),
        },
        {
          label: 'Zoom Out',
          accelerator: 'CmdOrCtrl+-',
          click: () => sendMenuCommand(getWindow(), { type: 'zoom-out' }),
        },
        {
          label: 'Actual Size',
          accelerator: 'CmdOrCtrl+0',
          click: () => sendMenuCommand(getWindow(), { type: 'zoom-reset' }),
        },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Window',
      submenu: [{ role: 'minimize' }, { role: 'zoom' }, { type: 'separator' }, { role: 'front' }],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Keyboard Shortcuts',
          click: () => sendMenuCommand(getWindow(), { type: 'open-shortcuts' }),
        },
        {
          label: 'About plectrum',
          click: () => sendMenuCommand(getWindow(), { type: 'open-about' }),
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}
