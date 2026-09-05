import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('sysMonitor', {
  getSnapshot: () => ipcRenderer.invoke('monitor:snapshot'),
  getProcesses: () => ipcRenderer.invoke('monitor:processes'),
  getProfile: () => ipcRenderer.invoke('monitor:profile'),
  terminateProcess: (pid: number) => ipcRenderer.invoke('monitor:terminate', pid),
  setPaused: (paused: boolean) => ipcRenderer.invoke('monitor:paused', paused),
});
