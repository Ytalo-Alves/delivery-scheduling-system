const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');
const process = require('node:process');

const mode = process.argv[2] || 'dev';
const rootDir = path.resolve(__dirname, '..', '..');
const managedChildren = new Set();

function isPortOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    socket.setTimeout(500);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      resolve(false);
    });
  });
}

async function waitForPort(port, label, host = '127.0.0.1') {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (await isPortOpen(port, host)) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`${label} nao abriu a porta ${port} em ate 30s.`);
}

function spawnCommand(command, args, label, env = {}) {
  const child = spawn(command, args, {
    cwd: rootDir,
    env: { ...process.env, ...env },
    stdio: 'inherit',
    shell: process.platform === 'win32'
  });

  managedChildren.add(child);

  child.once('exit', (code, signal) => {
    managedChildren.delete(child);
    if (label === 'electron' && !shuttingDown) {
      shutdown(code || 0);
      return;
    }
    if (!shuttingDown && code !== 0) {
      console.error(`[${label}] encerrou com codigo ${code ?? signal}.`);
      shutdown(code || 1);
    }
  });

  return child;
}

let shuttingDown = false;

function shutdown(code = 0) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  for (const child of managedChildren) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
  process.exitCode = code;
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
process.on('exit', () => {
  for (const child of managedChildren) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
});

async function ensureApi() {
  if (await isPortOpen(3333)) {
    console.log('[desktop] API ja esta rodando em http://127.0.0.1:3333');
    return;
  }

  console.log('[desktop] Iniciando API mock em http://127.0.0.1:3333');
  spawnCommand('npm', ['run', 'dev:mock', '--workspace', '@deliveries/api'], 'api');
  await waitForPort(3333, 'API mock');
}

async function ensureWebDevServer() {
  if (await isPortOpen(5173)) {
    console.log('[desktop] Web ja esta rodando em http://127.0.0.1:5173');
    return;
  }

  console.log('[desktop] Iniciando Vite em http://127.0.0.1:5173');
  spawnCommand('npm', ['run', 'dev:web'], 'web');
  await waitForPort(5173, 'Vite');
}

async function main() {
  if (mode !== 'dev' && mode !== 'preview') {
    throw new Error(`Modo invalido: ${mode}. Use "dev" ou "preview".`);
  }

  await ensureApi();

  const electronEnv = {
    DELIVERY_API_URL: process.env.DELIVERY_API_URL || 'http://127.0.0.1:3333'
  };

  if (mode === 'dev') {
    await ensureWebDevServer();
    electronEnv.ELECTRON_RENDERER_URL = 'http://127.0.0.1:5173';
  }

  console.log(`[desktop] Abrindo Electron em modo ${mode}`);
  spawnCommand('electron', ['apps/desktop/main.cjs'], 'electron', electronEnv);
}

main().catch((error) => {
  console.error(`[desktop] ${error.message}`);
  shutdown(1);
});
