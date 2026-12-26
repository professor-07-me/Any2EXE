import { app, BrowserWindow, ipcMain, dialog, session, type IpcMainInvokeEvent } from 'electron';
import { fileURLToPath } from 'node:url';
import { stat } from 'node:fs/promises';
import { basename } from 'node:path';
import { buildHtml } from './core/build.js';
import { analyzeZip } from './core/analyze.js';

const local = (p: string) => fileURLToPath(new URL(p, import.meta.url));

app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: 1100, height: 720, minWidth: 860, minHeight: 560, autoHideMenuBar: true,
    webPreferences: { preload: local('./preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  session.defaultSession.setPermissionRequestHandler((_wc, _p, done) => done(false));
  let selected: string | undefined;
  const handle = (channel: string, fn: (arg: unknown) => unknown) =>
    ipcMain.handle(channel, (e: IpcMainInvokeEvent, arg: unknown) => {
      if (e.senderFrame !== win.webContents.mainFrame) throw new Error('Blocked IPC sender.');
      return fn(arg);
    });
  const select = async (path: unknown) => {
    selected = undefined;
    if (typeof path !== 'string' || !/\.zip$/i.test(path)) throw new Error('Choose a .zip file.');
    const info = await stat(path);
    if (!info.isFile()) throw new Error('Choose a .zip file.');
    selected = path;
    return { name: basename(path), size: info.size };
  };
  handle('app:version', () => app.getVersion());
  handle('zip:pick', async () => {
    const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'ZIP', extensions: ['zip'] }] });
    return r.canceled ? null : select(r.filePaths[0]);
  });
  handle('zip:drop', select);
  handle('zip:clear', () => { selected = undefined; });
  let building = false;
  handle('zip:build', async (arg) => {
    const { index, name, version } = arg as { index: number; name: string; version: string };
    if (!selected || building) throw new Error('Choose a ZIP and wait for any current build.');
    building = true;
    try {
      const r = await dialog.showOpenDialog(win, { title: 'Save installer to', properties: ['openDirectory', 'createDirectory'] });
      return r.canceled ? null : await buildHtml({ zipPath: selected, index, name, version, electronVersion: process.versions.electron, outDir: r.filePaths[0] });
    } finally { building = false; }
  });
  handle('zip:analyze', () => { if (!selected) throw new Error('Choose a ZIP first.'); return analyzeZip(selected); });
  void win.loadFile(local('../dist/index.html'));
});
app.on('window-all-closed', () => app.quit());
