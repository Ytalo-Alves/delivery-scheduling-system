const path = require('node:path');
const { app, BrowserWindow, ipcMain, screen, shell } = require('electron');

const isDev = Boolean(process.env.ELECTRON_RENDERER_URL);
const appIconPath = path.join(__dirname, '..', 'web', isDev ? 'public' : 'dist', 'app-icon.png');
let operationTvWindow = null;

function loadRendererRoute(window, route = '') {
  if (isDev) {
    window.loadURL(`${process.env.ELECTRON_RENDERER_URL}${route}`);
    return;
  }

  window.loadFile(path.join(__dirname, '..', 'web', 'dist', 'index.html'), {
    hash: route.replace(/^#\/?/, '')
  });
}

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

  loadRendererRoute(window);
}

function createOperationTvWindow() {
  if (operationTvWindow && !operationTvWindow.isDestroyed()) {
    operationTvWindow.show();
    operationTvWindow.focus();
    if (!operationTvWindow.isFullScreen()) {
      operationTvWindow.setFullScreen(true);
    }
    return operationTvWindow;
  }

  const primaryDisplay = screen.getPrimaryDisplay();
  const targetDisplay = screen.getAllDisplays().find((display) => display.id !== primaryDisplay.id) || primaryDisplay;
  const { x, y, width, height } = targetDisplay.workArea;

  operationTvWindow = new BrowserWindow({
    x,
    y,
    width: Math.max(1280, width),
    height: Math.max(720, height),
    minWidth: 1100,
    minHeight: 650,
    title: 'Acesso Central - Painel TV',
    icon: appIconPath,
    backgroundColor: '#f1f5f9',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  operationTvWindow.once('ready-to-show', () => {
    operationTvWindow.show();
    operationTvWindow.setFullScreen(true);
  });

  operationTvWindow.on('closed', () => {
    operationTvWindow = null;
  });

  operationTvWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  loadRendererRoute(operationTvWindow, '#/painel-tv');
  return operationTvWindow;
}

app.whenReady().then(() => {
  if (process.platform === 'darwin' && app.dock) {
    app.dock.setIcon(appIconPath);
  }

  createMainWindow();

  ipcMain.handle('operation-tv:open-window', () => {
    createOperationTvWindow();
  });

  ipcMain.handle('operation-tv:close-window', (event) => {
    const senderWindow = BrowserWindow.fromWebContents(event.sender);
    if (senderWindow && senderWindow === operationTvWindow) {
      senderWindow.close();
      return;
    }

    if (operationTvWindow && !operationTvWindow.isDestroyed()) {
      operationTvWindow.close();
    }
  });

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
