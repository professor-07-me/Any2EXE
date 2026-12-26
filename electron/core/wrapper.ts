/** Main process of every generated app. Serves the site from app://site/ so fetch and modules work. */
export const WRAPPER = `const { app, BrowserWindow, protocol, net, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const root = path.join(__dirname, 'site');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.whenReady().then(() => {
  protocol.handle('app', (request) => {
    let file = path.join(root, decodeURIComponent(new URL(request.url).pathname));
    if (file !== root && !file.startsWith(root + path.sep)) return new Response('Forbidden', { status: 403 });
    if (request.url.endsWith('/')) file = path.join(file, 'index.html');
    return net.fetch(pathToFileURL(file).toString());
  });
  const win = new BrowserWindow({ width: 1024, height: 720, autoHideMenuBar: true, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  const external = (url) => { if (/^https?:/.test(url)) shell.openExternal(url); };
  win.webContents.setWindowOpenHandler(({ url }) => { external(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://site/')) { e.preventDefault(); external(url); } });
  win.loadURL('app://site/' + __ENTRY__.split('/').map(encodeURIComponent).join('/'));
});
app.on('window-all-closed', () => app.quit());
`;
