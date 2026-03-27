const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  convertFiles: (filePaths) => ipcRenderer.invoke('convert-files', filePaths),
  openFolder: (filePath) => ipcRenderer.invoke('open-folder', filePath),
  onConversionStart: (callback) => {
    ipcRenderer.on('conversion-start', (event, filename) => callback(filename));
  }
});