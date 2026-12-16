// ALGAMMAL 3D DESIGN STUDIO — Windows desktop shell (Electron). Offline, GPU accelerated, crash-resilient.
const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execSync } = require('child_process');

app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-features', 'Vulkan');

function machineId() {
  try {
    if (process.platform === 'win32') {
      const out = execSync('reg query HKLM\\SOFTWARE\\Microsoft\\Cryptography /v MachineGuid', { encoding: 'utf8', windowsHide: true });
      const m = out.match(/MachineGuid\s+REG_SZ\s+([0-9a-fA-F-]+)/);
      if (m) return m[1].toLowerCase();
    }
  } catch (_) { /* fall through */ }
  return crypto.createHash('sha256').update([os.hostname(), os.cpus()[0] && os.cpus()[0].model, os.totalmem()].join('|')).digest('hex');
}
ipcMain.on('alg-machine-id', (e) => { e.returnValue = { id: machineId(), platform: `${os.type()} ${os.release()} ${os.arch()}` }; });

let win;
function create() {
  win = new BrowserWindow({
    width: 1560, height: 940, minWidth: 1100, minHeight: 680, backgroundColor: '#07070a', title: 'ALGAMMAL 3D DESIGN STUDIO', show: false,
    icon: path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.once('ready-to-show', () => win.show());
  // never close abruptly on renderer problems: offer reload
  win.webContents.on('render-process-gone', async (_e, d) => {
    const r = await dialog.showMessageBox(win, { type: 'error', buttons: ['Reload', 'Quit'], message: 'The 3D view stopped unexpectedly (' + d.reason + '). Your last automatic backup is kept.' });
    if (r.response === 0) win.reload(); else app.quit();
  });
  win.webContents.on('console-message', () => {});
}
process.on('uncaughtException', (err) => { try { dialog.showErrorBox('ALGAMMAL 3D DESIGN STUDIO', String(err && err.stack || err)); } catch (_) { /* ignore */ } });

const lock = app.requestSingleInstanceLock();
if (!lock) app.quit(); else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(create);
  app.on('window-all-closed', () => app.quit());
}
