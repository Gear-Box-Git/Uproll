const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('uproll', { quit: () => ipcRenderer.send('quit'), full: (v) => ipcRenderer.send('full', v) });
