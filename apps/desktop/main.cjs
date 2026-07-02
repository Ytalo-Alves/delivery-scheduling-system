const path = require('node:path');
const { app, BrowserWindow, shell } = require('electron');

const isDev = Boolean(process.env.ELECTRON_RENDERER_URL);
const appIconPath = path.join(__dirname, '..', 'web', isDev ? 'public' : 'dist', 'app-icon.png');

function createMainWindow() {
  const window = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 1180,
    minHeight: 720,
    title: 'Acesso Central',
    icon: appIconPath,
    backgroundColor: '#f8fafc',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  window.once('ready-to-show', () => {
    window.show();
  });

  window.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  if (isDev) {
    window.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    window.loadFile(path.join(__dirname, '..', 'web', 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  if (process.platform === 'darwin' && app.dock) {
    app.dock.setIcon(appIconPath);
  }

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
