const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopBridge', {
  getLicenseStatus: () => ipcRenderer.invoke('txp:get-license-status'),
  activateLicense: (code) => ipcRenderer.invoke('txp:activate-license', code),
  openWhatsAppWindow: (url) => ipcRenderer.invoke('txp:open-whatsapp-window', url),
});
