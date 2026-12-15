const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, session, shell } = require('electron');
const { execSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const ICON_PATH = path.resolve(__dirname, 'icon.png');
const PRELOAD_PATH = path.resolve(__dirname, 'preload.cjs');

// HMAC Secret used for binding app installation to hardware Machine ID
const LOCK_SECRET = 'TXP-FACTORY-ERP-HARDWARE-SALT-9F3A7C21';

if (process.platform === 'linux') {
  app.commandLine.appendSwitch('ozone-platform-hint', 'auto');
}

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let mainWindow = null;
let whatsappWindow = null;

function getOsMachineGuid() {
  try {
    if (process.platform === 'win32') {
      const out = execSync(
        'reg query "HKLM\\SOFTWARE\\Microsoft\\Cryptography" /v MachineGuid',
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
      );
      const match = out.match(/MachineGuid\s+REG_SZ\s+([^\r\n]+)/i);
      if (match && match[1]) return match[1].trim();
    } else if (process.platform === 'linux') {
      if (fs.existsSync('/etc/machine-id')) {
        return fs.readFileSync('/etc/machine-id', 'utf8').trim();
      }
    }
  } catch {
    // Fallback to OS hardware traits below
  }
  return '';
}

function computeHardwareFingerprint() {
  const guid = getOsMachineGuid();
  const cpus = os.cpus();
  const cpuSig = cpus && cpus[0] ? `${cpus[0].model}:${cpus.length}` : 'cpu';
  const netIfs = os.networkInterfaces();
  const macs = [];
  for (const name of Object.keys(netIfs)) {
    for (const iface of netIfs[name] || []) {
      if (!iface.internal && iface.mac && iface.mac !== '00:00:00:00:00:00') {
        macs.push(iface.mac);
      }
    }
  }
  macs.sort();
  const raw = `${guid}|${os.hostname()}|${os.platform()}|${os.arch()}|${cpuSig}|${macs[0] || ''}`;
  const hash = crypto
    .createHmac('sha256', LOCK_SECRET)
    .update(raw)
    .digest('hex')
    .toUpperCase();
  return `TXP-${hash.slice(0, 4)}-${hash.slice(4, 8)}-${hash.slice(8, 12)}`;
}

function computeActivationCode(machineId) {
  const sig = crypto
    .createHmac('sha256', LOCK_SECRET)
    .update(`ACTIVATE::${machineId}`)
    .digest('hex')
    .toUpperCase();
  return `${sig.slice(0, 4)}-${sig.slice(4, 8)}-${sig.slice(8, 12)}`;
}

function signRecord(machineId) {
  return crypto
    .createHmac('sha256', LOCK_SECRET)
    .update(`BIND::${machineId}`)
    .digest('hex');
}

function readWindowsInstallStamp() {
  if (process.platform !== 'win32') return null;
  try {
    const out = execSync(
      'reg query "HKCU\\Software\\TextilePro" /v InstallStamp',
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    );
    const match = out.match(/InstallStamp\s+REG_SZ\s+([^\r\n]+)/i);
    return match && match[1] ? match[1].trim() : null;
  } catch {
    return null;
  }
}

function writeWindowsInstallStamp(val) {
  if (process.platform !== 'win32') return;
  try {
    execSync(
      `reg add "HKCU\\Software\\TextilePro" /v InstallStamp /t REG_SZ /d "${val}" /f`,
      { stdio: ['ignore', 'ignore', 'ignore'] }
    );
  } catch {
    // ignore
  }
}

function verifyDeviceLock() {
  const currentMachineId = computeHardwareFingerprint();
  const expectedSig = signRecord(currentMachineId);
  const userLockPath = path.join(app.getPath('userData'), 'license.dat');
  const execDirLockPath = path.join(path.dirname(process.execPath), '.txp.lock');

  // 1. If executable folder already holds a lock for another PC -> reject immediately
  if (app.isPackaged && fs.existsSync(execDirLockPath)) {
    try {
      const data = JSON.parse(fs.readFileSync(execDirLockPath, 'utf8'));
      if (data.machineId !== currentMachineId || data.sig !== expectedSig) {
        if (fs.existsSync(userLockPath)) {
          const uData = JSON.parse(fs.readFileSync(userLockPath, 'utf8'));
          if (uData.machineId === currentMachineId && uData.sig === expectedSig) {
            return { locked: false, licensed: true, machineId: currentMachineId };
          }
        }
        return { locked: true, licensed: false, machineId: currentMachineId };
      }
    } catch {
      return { locked: true, licensed: false, machineId: currentMachineId };
    }
  }

  // 2. If userData already holds a license -> verify it matches THIS hardware
  if (fs.existsSync(userLockPath)) {
    try {
      const data = JSON.parse(fs.readFileSync(userLockPath, 'utf8'));
      if (data.machineId === currentMachineId && data.sig === expectedSig) {
        return { locked: false, licensed: true, machineId: currentMachineId };
      }
      return { locked: true, licensed: false, machineId: currentMachineId };
    } catch {
      return { locked: true, licensed: false, machineId: currentMachineId };
    }
  }

  // 3. On packaged Windows build, require the Setup.exe Registry InstallStamp!
  //    If someone copies the installed folder to a second PC and even deletes .txp.lock,
  //    the second PC will NOT have InstallStamp in its Windows Registry, so it stays LOCKED.
  if (app.isPackaged && process.platform === 'win32') {
    const stamp = readWindowsInstallStamp();
    if (!stamp) {
      return { locked: true, licensed: false, machineId: currentMachineId };
    }
    if (stamp !== 'PENDING_BIND' && stamp !== expectedSig) {
      return { locked: true, licensed: false, machineId: currentMachineId };
    }
  }

  // Clean first launch right after official Setup installation -> bind strictly to this PC
  const payload = JSON.stringify({
    machineId: currentMachineId,
    sig: expectedSig,
    boundAt: new Date().toISOString(),
  });
  try {
    fs.writeFileSync(userLockPath, payload, 'utf8');
  } catch {
    // ignore
  }
  if (app.isPackaged) {
    try {
      fs.writeFileSync(execDirLockPath, payload, 'utf8');
    } catch {
      // ignore if Program Files is read-only
    }
    writeWindowsInstallStamp(expectedSig);
  }
  return { locked: false, licensed: true, machineId: currentMachineId };
}

function blockDevToolsAndSourceInspection(win) {
  win.webContents.on('before-input-event', (event, input) => {
    const key = (input.key || '').toLowerCase();
    const isInspectShortcut =
      input.key === 'F12' ||
      ((input.control || input.meta) && input.shift && (key === 'i' || key === 'j' || key === 'c')) ||
      ((input.control || input.meta) && key === 'u');
    if (isInspectShortcut) {
      event.preventDefault();
    }
  });
  win.webContents.on('devtools-opened', () => {
    win.webContents.closeDevTools();
  });
  win.webContents.on('context-menu', (e) => {
    e.preventDefault();
  });
}

function openWhatsAppWindow(targetUrl = 'https://web.whatsapp.com') {
  const safeUrl =
    typeof targetUrl === 'string' &&
    (targetUrl.startsWith('https://web.whatsapp.com') ||
      targetUrl.startsWith('https://wa.me/') ||
      targetUrl.startsWith('https://api.whatsapp.com/'))
      ? targetUrl
      : 'https://web.whatsapp.com';

  if (whatsappWindow && !whatsappWindow.isDestroyed()) {
    whatsappWindow.loadURL(safeUrl);
    whatsappWindow.focus();
    return;
  }

  whatsappWindow = new BrowserWindow({
    width: 1120,
    height: 760,
    title: 'WhatsApp — تواصل العملاء والمكاتب',
    icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      devTools: false,
    },
  });

  // Modern Chrome User-Agent required by web.whatsapp.com
  whatsappWindow.webContents.setUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
  );
  whatsappWindow.loadURL(safeUrl);
  whatsappWindow.on('closed', () => {
    whatsappWindow = null;
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: 'تيكستايل برو — نظام إدارة مصنع الملابس وتوريد المكاتب والبالات',
    icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
    backgroundColor: '#0b1120',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: false,
      spellcheck: false,
    },
  });

  Menu.setApplicationMenu(null);
  blockDevToolsAndSourceInspection(mainWindow);

  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (
      url.startsWith('https://wa.me/') ||
      url.startsWith('https://api.whatsapp.com/') ||
      url.startsWith('https://web.whatsapp.com')
    ) {
      openWhatsAppWindow(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('app://factory/')) {
      event.preventDefault();
      if (
        url.startsWith('https://wa.me/') ||
        url.startsWith('https://api.whatsapp.com/') ||
        url.startsWith('https://web.whatsapp.com')
      ) {
        openWhatsAppWindow(url);
      }
    }
  });

  mainWindow.loadURL('app://factory/index.html');
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  protocol.handle('app', (request) => {
    const reqUrl = new URL(request.url);
    let relPath = decodeURIComponent(reqUrl.pathname || '/').replace(/^\/+/, '');
    if (!relPath) relPath = 'index.html';

    let filePath = path.resolve(DIST_DIR, relPath);
    if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, 'index.html');
    }

    return net.fetch(pathToFileURL(filePath).toString());
  });

  ipcMain.handle('txp:get-license-status', () => {
    return verifyDeviceLock();
  });

  ipcMain.handle('txp:activate-license', (_event, code) => {
    const currentMachineId = computeHardwareFingerprint();
    const expectedCode = computeActivationCode(currentMachineId);
    if (String(code || '').trim().toUpperCase() === expectedCode) {
      const sig = signRecord(currentMachineId);
      const payload = JSON.stringify({
        machineId: currentMachineId,
        sig,
        boundAt: new Date().toISOString(),
      });
      try {
        fs.writeFileSync(path.join(app.getPath('userData'), 'license.dat'), payload, 'utf8');
        if (app.isPackaged) {
          fs.writeFileSync(path.join(path.dirname(process.execPath), '.txp.lock'), payload, 'utf8');
          writeWindowsInstallStamp(sig);
        }
      } catch {
        // ignore
      }
      return { ok: true, message: 'تم تفعيل النسخة وربطها بهذا الجهاز بنجاح' };
    }
    return { ok: false, message: 'كود التفعيل غير صحيح لهذا الجهاز' };
  });

  ipcMain.handle('txp:open-whatsapp-window', (_event, url) => {
    openWhatsAppWindow(url);
    return { ok: true };
  });

  session.defaultSession.on('will-download', (_event, item) => {
    const defaultName = item.getFilename() || 'factory_backup';
    const downloadsDir = app.getPath('downloads');
    const chosen = dialog.showSaveDialogSync(mainWindow, {
      title: 'حفظ الملف',
      defaultPath: path.join(downloadsDir, defaultName),
    });

    if (chosen) {
      item.setSavePath(chosen);
    } else {
      item.cancel();
    }
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
