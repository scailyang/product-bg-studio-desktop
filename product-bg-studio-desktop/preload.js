const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  info: () => ipcRenderer.invoke('desktop:info'),
  isDirectory: target => ipcRenderer.invoke('desktop:is-directory', target),
  listFolderImages: folder => ipcRenderer.invoke('desktop:list-folder-images', folder),
  readImage: filePath => ipcRenderer.invoke('desktop:read-image', filePath),
  chooseExportDir: () => ipcRenderer.invoke('desktop:choose-export-dir'),
  saveFiles: (dir, files) => ipcRenderer.invoke('desktop:save-files', { dir, files }),
  openCacheDir: () => ipcRenderer.invoke('desktop:open-cache-dir'),
  onOpenFiles: callback => {
    ipcRenderer.on('desktop:open-files', (_, paths) => callback(paths));
    return () => ipcRenderer.removeAllListeners('desktop:open-files');
  }
});
