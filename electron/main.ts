import pkg from 'electron';
const { app, BrowserWindow, ipcMain } = pkg;
import path from 'path';
import { spawn, ChildProcess } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isDev = process.env.NODE_ENV === 'development';

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    title: 'VoiceMaster AI Studio',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    autoHideMenuBar: true,
    backgroundColor: '#0f172a', // Tailwind slate-900
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

let pyProc: ChildProcess | null = null;

function startPythonBackend() {
  const basePath = isDev ? path.join(__dirname, '..') : path.join(process.resourcesPath, 'app.asar.unpacked');
  const pyExe = path.join(basePath, 'backend', 'venv', 'Scripts', 'python.exe');
  const pyScript = path.join(basePath, 'backend', 'engine.py');

  console.log('Starting Python Backend:', pyScript);
  pyProc = spawn(pyExe, [pyScript], {
    cwd: path.join(basePath, 'backend'),
    env: process.env,
    stdio: 'inherit'
  });

  pyProc.on('error', (err) => {
    console.error('Failed to start python backend:', err);
  });
}

function exitPythonBackend() {
  if (pyProc) {
    console.log('Killing Python Backend');
    pyProc.kill();
    pyProc = null;
  }
}

app.whenReady().then(() => {
  startPythonBackend();
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', () => {
  exitPythonBackend();
});

// IPC handlers for UI to Backend communication
ipcMain.handle('get-app-version', () => app.getVersion());
