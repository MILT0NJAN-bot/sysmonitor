import { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage } from 'electron';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import si from 'systeminformation';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let paused = false;
let quitting = false;
let previousDisk = { read: 0, write: 0, at: Date.now() };
const criticalProcesses = new Set(['system', 'registry', 'smss.exe', 'csrss.exe', 'wininit.exe', 'winlogon.exe', 'services.exe', 'lsass.exe', 'dwm.exe']);

const available = (value: unknown) => value === null || value === undefined || value === '' ? null : value;
const gb = (bytes: number) => bytes / 1024 ** 3;
const execFileAsync = promisify(execFile);
const safely = async <T,>(operation: () => Promise<T>): Promise<T | null> => {
  try { return await operation(); } catch { return null; }
};

type CounterSample = { CookedValue: number };
async function windowsNetworkRates(): Promise<{ download: number; upload: number } | null> {
  if (process.platform !== 'win32') return null;
  const counterPairs = [
    ['\\Interfaz de red(*)\\Bytes recibidos/s', '\\Interfaz de red(*)\\Bytes enviados/s'],
    ['\\Network Interface(*)\\Bytes Received/sec', '\\Network Interface(*)\\Bytes Sent/sec'],
  ];
  for (const [received, sent] of counterPairs) {
    try {
      const command = `Get-Counter -Counter '${received}','${sent}' | Select-Object -ExpandProperty CounterSamples | Select-Object CookedValue | ConvertTo-Json -Compress`;
      const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-Command', command], { windowsHide: true, timeout: 4000 });
      const samples = JSON.parse(stdout) as CounterSample | CounterSample[];
      const values = (Array.isArray(samples) ? samples : [samples]).map((sample) => Number(sample.CookedValue) || 0);
      const midpoint = values.length / 2;
      return { download: values.slice(0, midpoint).reduce((sum, value) => sum + value, 0), upload: values.slice(midpoint).reduce((sum, value) => sum + value, 0) };
    } catch { /* Try the next localized counter name. */ }
  }
  return null;
}

async function snapshot() {
  if (paused) return { paused: true, timestamp: Date.now() };
  try {
    const [load, speed, temp, memory, graphics, filesystems, disk, networks, networkRates] = await Promise.all([
      safely(() => si.currentLoad()), safely(() => si.cpuCurrentSpeed()), safely(() => si.cpuTemperature()), safely(() => si.mem()),
      safely(() => si.graphics()), safely(() => si.fsSize()), safely(() => si.disksIO()), safely(() => si.networkStats()),
      safely(windowsNetworkRates),
    ]);
    if (!load || !memory) return { error: 'No se pudieron consultar CPU o memoria.', timestamp: Date.now() };
    const now = Date.now();
    const seconds = Math.max((now - previousDisk.at) / 1000, 0.5);
    const diskRead = disk ? Math.max(0, (disk.rIO - previousDisk.read) / seconds) : null;
    const diskWrite = disk ? Math.max(0, (disk.wIO - previousDisk.write) / seconds) : null;
    if (disk) previousDisk = { read: disk.rIO, write: disk.wIO, at: now };
    const gpu = graphics?.controllers.find((entry) => entry.vram || entry.utilizationGpu !== null) ?? graphics?.controllers[0];
    const net = networks?.find((entry) => entry.operstate === 'up') ?? networks?.[0];
    const drive = filesystems?.find((entry) => entry.mount === 'C:') ?? filesystems?.[0];
    return {
      timestamp: now,
      cpu: { usage: load.currentLoad, frequency: speed?.avg ?? 0, temperature: available(temp?.main) },
      memory: { used: memory.active, available: memory.available, total: memory.total, usage: (memory.active / memory.total) * 100 },
      gpu: gpu ? { model: gpu.model || 'GPU no identificada', usage: available(gpu.utilizationGpu), used: gpu.memoryUsed, total: gpu.vram ? gpu.vram * 1024 * 1024 : null, temperature: available(gpu.temperatureGpu), frequency: available(gpu.clockCore) } : null,
      disk: drive ? { mount: drive.mount, used: drive.used, available: drive.available, total: drive.size, usage: drive.use, read: diskRead, write: diskWrite } : null,
      network: net || networkRates ? { interface: net?.iface || 'Interfaz de red', download: networkRates?.download ?? net?.rx_sec ?? null, upload: networkRates?.upload ?? net?.tx_sec ?? null, received: net?.rx_bytes ?? null, sent: net?.tx_bytes ?? null } : null,
    };
  } catch (error) { return { error: 'No se pudieron consultar las métricas del sistema.', timestamp: Date.now() }; }
}

async function profile() {
  const [os, cpu, mem, graphics, baseboard, system, disks, time] = await Promise.all([si.osInfo(), si.cpu(), si.memLayout(), si.graphics(), si.baseboard(), si.system(), si.diskLayout(), si.time()]);
  return { os: { name: os.distro, version: os.release, arch: os.arch, uptime: time.uptime }, cpu, memory: mem, graphics: graphics.controllers, baseboard, system, disks };
}

ipcMain.handle('monitor:snapshot', snapshot);
ipcMain.handle('monitor:profile', profile);
ipcMain.handle('monitor:processes', async () => {
  const data = await si.processes();
  return data.list.map((p) => ({ name: p.name, pid: p.pid, cpu: p.cpu, memory: p.memRss, state: p.state, user: p.user, path: p.path })).sort((a, b) => b.cpu - a.cpu);
});
ipcMain.handle('monitor:paused', (_event, value: boolean) => { paused = Boolean(value); return paused; });
ipcMain.handle('monitor:terminate', async (_event, pid: number) => {
  const processes = await si.processes(); const target = processes.list.find((p) => p.pid === pid);
  if (!target) return { ok: false, message: 'El proceso ya no está disponible.' };
  if (criticalProcesses.has(target.name.toLowerCase()) || pid < 1000) return { ok: false, message: 'Proceso protegido: Windows podría volverse inestable.' };
  try { process.kill(pid); return { ok: true }; } catch { return { ok: false, message: 'No se pudo finalizar el proceso. Puede requerir permisos.' }; }
});

function createWindow() {
  mainWindow = new BrowserWindow({ width: 1440, height: 900, minWidth: 1050, minHeight: 680, backgroundColor: '#0b1020', webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  const url = process.env.VITE_DEV_SERVER_URL || (!app.isPackaged ? 'http://127.0.0.1:5173' : undefined);
  if (url) mainWindow.loadURL(url); else mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  mainWindow.on('close', (event) => { if (!quitting) { event.preventDefault(); mainWindow?.hide(); } });
}
function createTray() {
  tray = new Tray(nativeImage.createEmpty());
  tray.setToolTip('SysMonitor');
  tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Abrir SysMonitor', click: () => { mainWindow?.show(); mainWindow?.focus(); } }, { label: 'Pausar monitoreo', type: 'checkbox', click: (item) => { paused = item.checked; } }, { type: 'separator' }, { label: 'Salir', click: () => { quitting = true; app.quit(); } }]));
}
app.whenReady().then(() => { createWindow(); createTray(); app.on('activate', () => mainWindow?.show()); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
