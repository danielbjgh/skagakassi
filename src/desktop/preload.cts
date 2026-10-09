import { contextBridge, ipcRenderer } from 'electron';
import type { DesktopAPI } from '../lib/desktop-api.js';

const api: DesktopAPI = {
  getState: () => ipcRenderer.invoke('desktop:state'),
  retail: command => ipcRenderer.invoke('desktop:retail', command),
  touchSession: () => ipcRenderer.invoke('desktop:touch'),
  setup: input => ipcRenderer.invoke('desktop:setup', input),
  login: (username, password) => ipcRenderer.invoke('desktop:login', username, password),
  logout: () => ipcRenderer.invoke('desktop:logout'),
  saveSettings: settings => ipcRenderer.invoke('desktop:settings', settings),
  backup: () => ipcRenderer.invoke('desktop:backup'),
  integrityCheck: () => ipcRenderer.invoke('desktop:integrity'),
  chooseBackupDirectory: () => ipcRenderer.invoke('desktop:backup-directory'),
  chooseLogo: () => ipcRenderer.invoke('desktop:logo'),
  printers: () => ipcRenderer.invoke('desktop:printers'),
  printTest: draft => ipcRenderer.invoke('desktop:print-test', draft),
  printSale: saleId => ipcRenderer.invoke('desktop:print-sale', saleId),
  screens: () => ipcRenderer.invoke('desktop:screens'),
  testDisplay: draft => ipcRenderer.invoke('desktop:display-test', draft),
  openDisplay: () => ipcRenderer.invoke('desktop:display-open'),
  updateDisplay: input => ipcRenderer.invoke('desktop:display-update', input),
  closeDisplay: () => ipcRenderer.invoke('desktop:display-close'),
};
contextBridge.exposeInMainWorld('nordurDesktop', Object.freeze(api));
