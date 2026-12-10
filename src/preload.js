const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('diskora', {
  pickFolder: () => ipcRenderer.invoke('pick-folder'),
  systemRoot: () => ipcRenderer.invoke('system-root'),
  scanFolder: (folder) => ipcRenderer.invoke('scan-folder', folder),
  cancelScan: () => ipcRenderer.invoke('cancel-scan'),
  openPermissions: () => ipcRenderer.invoke('open-permissions'),
  platform: process.platform,
  onProgress: (handler) => ipcRenderer.on('scan-progress', (_event, value) => handler(value))
});
