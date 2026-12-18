// Mac-appen: et tynt skall rundt de samme filene som nettsiden bruker (public/).
// Sidene serveres fra app://regnskap med samme sikkerhetshoder som på Vercel.
const { app, BrowserWindow, protocol, net, shell, Menu } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const ROT = path.join(__dirname, '..', 'public');
const START = 'app://regnskap/';
const HODER = Object.fromEntries(require('../public/vercel.json').headers[0].headers
  .filter(h => !['Strict-Transport-Security', 'X-Robots-Tag'].includes(h.key)).map(h => [h.key, h.value]));

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

function vindu() {
  const v = new BrowserWindow({
    width: 1280, height: 820, minWidth: 380, minHeight: 500, title: 'Regnskap',
    backgroundColor: '#141414',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, plugins: true }, // plugins: PDF-visning
  });
  // Appen skal bare vise seg selv. Vedlegg (blob:) åpnes i eget vindu, alt annet på nett i nettleseren.
  v.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(START)) e.preventDefault(); });
  v.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('blob:' + START.slice(0, -1))) return { action: 'allow', overrideBrowserWindowOptions: { width: 900, height: 1000, title: 'Vedlegg', webPreferences: { sandbox: true, plugins: true } } };
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  v.loadURL(START);
}

app.whenReady().then(() => {
  protocol.handle('app', async req => {
    const sti = decodeURIComponent(new URL(req.url).pathname);
    const fil = path.normalize(path.join(ROT, sti === '/' ? 'index.html' : sti));
    if (!fil.startsWith(ROT + path.sep)) return new Response('Ikke funnet', { status: 404 });
    try {
      const svar = await net.fetch(pathToFileURL(fil).toString());
      const hoder = new Headers(svar.headers);
      for (const [k, verdi] of Object.entries(HODER)) hoder.set(k, verdi);
      return new Response(svar.body, { status: svar.status, headers: hoder });
    } catch { return new Response('Ikke funnet', { status: 404 }); }
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'appMenu' }, { role: 'editMenu' },
    { label: 'Vis', submenu: [{ role: 'reload', label: 'Last på nytt' }, { role: 'togglefullscreen', label: 'Fullskjerm' }, { type: 'separator' }, { role: 'resetZoom', label: 'Vanlig størrelse' }, { role: 'zoomIn', label: 'Større' }, { role: 'zoomOut', label: 'Mindre' }] },
    { role: 'windowMenu' },
  ]));
  vindu();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) vindu(); });
});
app.on('window-all-closed', () => app.quit());
