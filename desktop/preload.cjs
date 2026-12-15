const { contextBridge, ipcRenderer } = require('electron');
const info = ipcRenderer.sendSync('alg-machine-id');
// Used by the app to bind the licence to the real Windows MachineGuid (window.algammalHost.machineId)
contextBridge.exposeInMainWorld('algammalHost', { machineId: info.id, platform: info.platform });
