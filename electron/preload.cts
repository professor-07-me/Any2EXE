const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('any2exe', { version: () => ipcRenderer.invoke('app:version'),
  pick: () => ipcRenderer.invoke('zip:pick'),
  drop: (file: File) => ipcRenderer.invoke('zip:drop', webUtils.getPathForFile(file)),
  clear: () => ipcRenderer.invoke('zip:clear'),
  build: (options: object) => ipcRenderer.invoke('zip:build', options),
  analyze: () => ipcRenderer.invoke('zip:analyze'),
});
