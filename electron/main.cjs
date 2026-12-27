// The window the game runs in. No web access and no node access from the page. Games with
// friends use a direct WebRTC line, which only opens from the Play with friends menu.
const { app, BrowserWindow, clipboard, ipcMain, Menu, session } = require('electron'); const path = require('node:path');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling,WebRtcHideLocalIpsWithMdns');
// Old or odd graphics cards: try them anyway, and draw in software if there is nothing else. The page is all ours, so this is safe.
app.commandLine.appendSwitch('ignore-gpu-blocklist'); app.commandLine.appendSwitch('enable-unsafe-swiftshader');
let win;
const first = app.requestSingleInstanceLock(); if (!first) app.quit();
if (first) app.whenReady().then(() => {
  Menu.setApplicationMenu(null); session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (d, cb) => cb({ cancel: true }));
  win = new BrowserWindow({ width: 1600, height: 900, minWidth: 960, minHeight: 600, backgroundColor: '#0a4a9f', title: 'Uproll', show: false, icon: path.join(__dirname, 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, backgroundThrottling: false } });
  win.once('ready-to-show', () => win.show()); win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && !i.isAutoRepeat && (i.key === 'F11' || (i.alt && i.key === 'Enter'))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } if ((i.control || i.meta) && ['r', 'w', '=', '-', '0'].includes(i.key.toLowerCase())) e.preventDefault(); });
  // Keep the setting in step with F11, and come back by ourselves if the picture process dies. The voyage is saved.
  for (const [e, v] of [['enter-full-screen', true], ['leave-full-screen', false]]) win.on(e, () => win.webContents.send('full', v));
  let died = 0; win.webContents.on('render-process-gone', (_, d) => { if (d.reason !== 'clean-exit' && died++ < 3) win.webContents.reload(); });
  win.on('closed', () => { win = null; });
  win.loadFile(path.join(__dirname, '..', 'build', 'index.html'));
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit()); ipcMain.on('quit', () => app.quit()); ipcMain.handle('copy', async (_, t) => { await clipboard.writeText(String(t).slice(0, 2000)); }); ipcMain.handle('paste', async () => String(await clipboard.readText()).slice(0, 5000)); ipcMain.on('full', (_, v) => win?.setFullScreen(!!v));
