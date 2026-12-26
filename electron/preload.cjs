const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('uproll', { quit: () => ipcRenderer.send('quit'), full: (v) => ipcRenderer.send('full', v), onFull: (fn) => ipcRenderer.on('full', (_, v) => fn(v)) });
