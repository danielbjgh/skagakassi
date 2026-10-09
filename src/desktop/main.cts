import { app, BrowserWindow, dialog, ipcMain, net, protocol, screen, session } from 'electron';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { LocalStore, settingsSchema } from './local-store.cjs';
import { saleReceiptHtml } from './receipt-html.cjs';
import { CustomerDisplay } from './customer-display.cjs';
import type { CustomerDisplayInput } from '../lib/desktop-api.js';
import type { LocalRetailCommand } from '../lib/local-retail.js';
import type { DesktopSettings, DesktopSetup } from '../lib/desktop-api.js';

protocol.registerSchemesAsPrivileged([{ scheme: 'nordur-pos', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);
app.setPath('userData', path.join(app.getPath('appData'), 'NordurPOS'));
let mainWindow: BrowserWindow | null = null;
let displayWindow: BrowserWindow | null = null;
let testDisplayId: number | null = null;
let store: LocalStore;
let backupTimer: ReturnType<typeof setInterval> | undefined;
let shuttingDown = false;
const approvedDirectories = new Set<string>();
const liveDisplay = new CustomerDisplay();
const securePreferences = { contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true };
const escape = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
const csp = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; object-src 'none'; frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

function restrictWindow(window: BrowserWindow) {
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault());
}
function configuration(draft?: DesktopSettings): DesktopSettings {
  const state = store.getState();
  if (!state.initialized && draft) return settingsSchema.parse(draft);
  if (!state.user || !state.settings) throw new Error('Innskráning er nauðsynleg.');
  return state.settings;
}
function approveDirectory(settings: DesktopSettings) {
  const existing = store.getState().settings?.backup.directory;
  if (settings.backup.directory && settings.backup.directory !== existing && !approvedDirectories.has(settings.backup.directory)) throw new Error('Veldu afritamöppu með möppuvalinu.');
}
function closeDisplay() { liveDisplay.close(); if (displayWindow && !displayWindow.isDestroyed()) displayWindow.close(); displayWindow = null; testDisplayId = null; }
async function autoOpenDisplay(state: ReturnType<LocalStore['getState']>) {
  closeDisplay();
  if (!state.user || !state.settings?.hardware.customerDisplay || state.settings.hardware.displayAutoOpen === false) return;
  try { await liveDisplay.open(state.settings); }
  catch (error) { console.warn('[customer-display] Automatic opening failed', error); if (mainWindow) void dialog.showMessageBox(mainWindow, { type: 'warning', message: 'Viðskiptavinaskjár opnaðist ekki. Sala er áfram tiltæk.', detail: error instanceof Error ? error.message : String(error) }); }
}
function registerCommands() {
  const handle = (channel: string, action: (...args: any[]) => unknown) => ipcMain.handle(channel, async (event, ...args) => {
    if (!mainWindow || event.sender !== mainWindow.webContents || event.senderFrame !== mainWindow.webContents.mainFrame || !event.senderFrame.url.startsWith('nordur-pos://app/')) throw new Error('Óheimill aðgangur.');
    return action(...args);
  });
  handle('desktop:state', () => { const state = store.getState(); if (state.initialized && !state.user) closeDisplay(); return state; });
  handle('desktop:retail', async (command: LocalRetailCommand) => {
    let result;
    try { result = store.retail(command); }
    catch (error) { const settings = store.getState().settings; if (settings) void liveDisplay.cancelPayment(settings).catch(displayError => console.warn('[customer-display] Recovery failed', displayError)); throw error; }
    if (command.type === 'sale.checkout' && result.documentId) {
      const sale = result.data.sales.find(s => s.id === result.documentId);
      const settings = store.getState().settings;
      if (sale && settings) void liveDisplay.completed(settings, sale).catch(error => console.warn('[customer-display] Completed sale display failed; sale remains committed', error));
    }
    return result;
  });
  handle('desktop:touch', () => store.touchSession());
  handle('desktop:setup', async (input: DesktopSetup) => { approveDirectory(input.settings); const state = store.setup(input); void autoOpenDisplay(state); return state; });
  handle('desktop:login', async (username: string, password: string) => { const state = store.login(username, password); await autoOpenDisplay(state); return state; });
  handle('desktop:logout', () => { closeDisplay(); return store.logout(); });
  handle('desktop:settings', async (settings: DesktopSettings) => {
    approveDirectory(settings);
    const state = store.saveSettings(settings);
    await autoOpenDisplay(state);
    return state;
  });
  handle('desktop:backup', () => store.backup());
  handle('desktop:integrity', () => store.integrityCheck());
  handle('desktop:print-sale', async (saleId: string) => {
    const settings = configuration();
    const sale = store.retail({ type: 'list' }).data.sales.find(sale => sale.id === saleId);
    if (!sale) throw new Error('Sale not found.');
    if (!settings.hardware.printer || !settings.hardware.printerName) throw new Error('Configure and enable a Windows receipt printer first.');
    const printers = await mainWindow!.webContents.getPrintersAsync();
    if (!printers.some(printer => printer.name === settings.hardware.printerName)) throw new Error('The configured printer is unavailable.');
    const window = new BrowserWindow({ show: false, webPreferences: securePreferences });
    restrictWindow(window);
    try {
      await window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(saleReceiptHtml(sale))}`);
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Print confirmation timed out. Check the Windows queue before reprinting.')), 15_000);
        window.webContents.print({ silent: true, deviceName: settings.hardware.printerName, printBackground: true }, (success, reason) => {
          clearTimeout(timeout);
          if (success) resolve(); else reject(new Error(reason || 'Printing failed. The sale remains completed.'));
        });
      });
    } finally { window.destroy(); }
  });
  handle('desktop:backup-directory', async () => {
    store.authorizeConfiguration();
    const result = await dialog.showOpenDialog(mainWindow!, { title: 'Velja afritamöppu', properties: ['openDirectory', 'createDirectory'] });
    if (result.canceled) return null;
    const directory = result.filePaths[0];
    approvedDirectories.add(directory);
    return directory;
  });
  handle('desktop:logo', async () => {
    store.authorizeConfiguration();
    const result = await dialog.showOpenDialog(mainWindow!, { title: 'Velja lógó', filters: [{ name: 'PNG / JPEG', extensions: ['png', 'jpg', 'jpeg'] }], properties: ['openFile'] });
    if (result.canceled) return null;
    const bytes = await readFile(result.filePaths[0]);
    if (bytes.length > 256_000) throw new Error('Lógó má að hámarki vera 256 KB.');
    const png = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    if (!png && !jpeg) throw new Error('Aðeins PNG og JPEG myndir eru leyfðar.');
    return `data:image/${png ? 'png' : 'jpeg'};base64,${bytes.toString('base64')}`;
  });
  handle('desktop:printers', async () => { store.authorizeConfiguration(); return (await mainWindow!.webContents.getPrintersAsync()).map(printer => ({ name: printer.name, displayName: printer.displayName })); });
  handle('desktop:print-test', async (draft?: DesktopSettings) => {
    const settings = configuration(draft);
    if (!settings.hardware.printer || !settings.hardware.printerName) throw new Error('Virkjaðu og veldu uppsettan Windows-prentara fyrst.');
    const printers = await mainWindow!.webContents.getPrintersAsync();
    if (!printers.some(printer => printer.name === settings.hardware.printerName)) throw new Error('Valinn prentari er ekki tiltækur.');
    const printWindow = new BrowserWindow({ show: false, webPreferences: securePreferences });
    restrictWindow(printWindow);
    try {
      const logo = settings.receipt.logo ? `<img src="${escape(settings.receipt.logo)}" style="max-width:160px;max-height:100px" alt="">` : '';
      await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><style>body{font:14px 'Segoe UI',sans-serif;width:70mm;margin:8mm auto;color:#153a40;text-align:center}p{white-space:pre-wrap}</style>${logo}<h2>${escape(settings.business.name)}</h2><p>${escape(settings.business.address)}</p><p>${escape(settings.receipt.header)}</p><hr><h3>PRUFUPRENTUN — EKKI KVITTUN</h3><p>ÁÐÉÍÓÚÝÞÆÖ<br>áðéíóúýþæö</p><p>349 kr. + 1.499 kr. = 1.848 kr.</p><p>${escape(settings.receipt.footer)}</p>`)}`);
      await new Promise<void>((resolve, reject) => printWindow.webContents.print({ silent: true, deviceName: settings.hardware.printerName, printBackground: true }, (success, reason) => success ? resolve() : reject(new Error(reason || 'Prentun mistókst.'))));
    } finally { printWindow.destroy(); }
  });
  handle('desktop:screens', () => { store.authorizeConfiguration(); const primary = screen.getPrimaryDisplay().id; return screen.getAllDisplays().map(display => ({ id: display.id, label: display.label || `Skjár ${display.id}`, primary: display.id === primary, width: display.bounds.width, height: display.bounds.height })); });
  handle('desktop:display-test', async (draft?: DesktopSettings) => {
    const settings = configuration(draft);
    if (!settings.hardware.customerDisplay) throw new Error('Viðskiptavinaskjár er óvirkur.');
    const display = screen.getAllDisplays().find(item => item.id === settings.hardware.displayId);
    if (!display) throw new Error('Valinn viðskiptavinaskjár er ekki tiltækur.');
    if (display.id === screen.getPrimaryDisplay().id) throw new Error('Veldu annan skjá en aðalskjá gjaldkera fyrir skjáprófun.');
    closeDisplay();
    const window = new BrowserWindow({ ...display.bounds, fullscreen: true, autoHideMenuBar: true, backgroundColor: '#f4f7f5', webPreferences: securePreferences });
    displayWindow = window;
    testDisplayId = display.id;
    restrictWindow(window);
    window.on('closed', () => { if (displayWindow === window) { displayWindow = null; testDisplayId = null; } });
    await window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><style>body{font:24px 'Segoe UI',sans-serif;background:#f4f7f5;color:#16424a;padding:6vw}h1{font-size:56px}article{background:white;padding:32px;border-radius:24px;max-width:900px}p{display:flex;justify-content:space-between}small{font-size:17px}</style><small>PRUFUGÖGN — engin sala, birgðafærsla eða greiðsla</small><h1>${escape(settings.business.name)}</h1><article><p><span>Nýmjólk 1L</span><strong>349 kr.</strong></p><p><span>Kaffi</span><strong>1.499 kr.</strong></p><hr><p><span>VSK innifalinn (11% / 24%)</span><strong>325 kr.</strong></p><p><span>Samtals</span><strong>1.848 kr.</strong></p></article><p>ÁÐÉÍÓÚÝÞÆÖ · áðéíóúýþæö</p><small>Prófunarskjár; ekki tengdur kassasölum. Lokaðu úr stillingum gjaldkera.</small>`)}`);
  });
  handle('desktop:display-open', async () => { const settings = configuration(); closeDisplay(); await liveDisplay.open(settings); });
  handle('desktop:display-update', async (input: CustomerDisplayInput) => { const settings = configuration(); if (!settings.hardware.customerDisplay) return; const products = store.retail({ type: 'list' }).data.products; await liveDisplay.update(settings, products, input); });
  handle('desktop:display-close', () => { store.authorizeConfiguration(); closeDisplay(); });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); } });
  app.whenReady().then(async () => {
    const buildDirectory = path.join(app.getAppPath(), 'dist');
    protocol.handle('nordur-pos', async request => {
      const url = new URL(request.url);
      if (url.hostname !== 'app') return new Response('Forbidden', { status: 403 });
      const target = path.resolve(buildDirectory, '.' + (decodeURIComponent(url.pathname) === '/' ? '/index.html' : decodeURIComponent(url.pathname)));
      if (!target.startsWith(buildDirectory + path.sep)) return new Response('Forbidden', { status: 403 });
      const response = await net.fetch(pathToFileURL(target).href);
      const headers = new Headers(response.headers);
      headers.set('Content-Security-Policy', csp);
      return new Response(response.body, { status: response.status, headers });
    });
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    session.defaultSession.setPermissionCheckHandler(() => false);
    session.defaultSession.webRequest.onBeforeRequest((details, callback) => callback({ cancel: /^(https?|wss?):/i.test(details.url) }));
    store = new LocalStore(app.getPath('userData'));
    registerCommands();
    mainWindow = new BrowserWindow({ width: 1360, height: 900, minWidth: 760, minHeight: 620, backgroundColor: '#f4f7f5', autoHideMenuBar: true, webPreferences: { ...securePreferences, preload: path.join(__dirname, 'preload.cjs'), devTools: !app.isPackaged } });
    restrictWindow(mainWindow);
    mainWindow.on('closed', () => { mainWindow = null; closeDisplay(); });
    screen.on('display-removed', (_event, display) => { if (liveDisplay.removed(display.id) || (displayWindow && testDisplayId === display.id)) { closeDisplay(); dialog.showMessageBox({ type: 'warning', message: 'Viðskiptavinaskjár er ekki tiltækur.', detail: 'Aðalskjár og staðbundin gögn eru áfram tiltæk. Veldu skjá aftur þegar hann er tengdur.' }); } });
    await mainWindow.loadURL('nordur-pos://app/index.html');
    const scheduledBackup = () => store.runScheduledBackup().catch(error => { console.error('[desktop] Scheduled backup failed', error); if (mainWindow) dialog.showMessageBox(mainWindow, { type: 'warning', message: 'Sjálfvirk afritun mistókst.', detail: 'Athugaðu afritamöppu, aðgang og laust diskpláss. Upprunalegur gagnagrunnur var ekki yfirskrifaður.' }); });
    void scheduledBackup();
    backupTimer = setInterval(scheduledBackup, 60 * 60_000);
  }).catch(error => {
    console.error('[desktop] Startup failed', error);
    dialog.showErrorBox('Skaga Kassi gat ekki ræst', 'Gagnagrunnur var ekki yfirskrifaður. ' + (error instanceof Error ? error.message : String(error)));
    app.quit();
  });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', event => {
    if (!shuttingDown && store) {
      event.preventDefault();
      shuttingDown = true;
      if (backupTimer) clearInterval(backupTimer);
      void store.waitForBackup().then(() => { store.close(); app.quit(); });
    }
  });
}
