const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('uproll', { quit: () => ipcRenderer.send('quit'), full: (v) => ipcRenderer.send('full', v), copy: (t) => ipcRenderer.invoke('copy', String(t)), paste: () => ipcRenderer.invoke('paste'), onFull: (fn) => ipcRenderer.on('full', (_, v) => fn(v)) });
