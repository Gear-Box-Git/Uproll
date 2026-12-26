// The window the game runs in. No network, no node access from the page.
const { app, BrowserWindow, ipcMain, Menu, session } = require('electron'); const path = require('node:path');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling');
if (!app.requestSingleInstanceLock()) app.quit();
let win;
app.whenReady().then(() => {
  Menu.setApplicationMenu(null); session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (d, cb) => cb({ cancel: true }));
  win = new BrowserWindow({ width: 1600, height: 900, minWidth: 960, minHeight: 600, backgroundColor: '#0a4a9f', title: 'Uproll', show: false, icon: path.join(__dirname, 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false } });
  win.once('ready-to-show', () => win.show()); win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && (i.key === 'F11' || (i.alt && i.key === 'Enter'))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } if ((i.control || i.meta) && ['r', 'w', '=', '-', '0'].includes(i.key.toLowerCase())) e.preventDefault(); });
  win.loadFile(path.join(__dirname, '..', 'build', 'index.html'));
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit()); ipcMain.on('quit', () => app.quit()); ipcMain.on('full', (_, v) => win?.setFullScreen(!!v));
