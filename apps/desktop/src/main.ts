import { app, BrowserWindow, dialog } from 'electron';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdir, readdir } from 'node:fs/promises';
import { delimiter, join } from 'node:path';

app.setName('Finanzas Personales');

let backendProcess: ChildProcess | undefined;
let rendererUrl: string;
let isQuitting = false;

const getAppEnvironment = (): NodeJS.ProcessEnv => ({
  ...process.env,
  ELECTRON_RUN_AS_NODE: '1',
  NODE_PATH: [
    process.env.NODE_PATH,
    join(app.getAppPath(), 'node_modules'),
  ]
    .filter(Boolean)
    .join(delimiter),
});

const runNodeScript = (
  scriptPath: string,
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
): Promise<void> =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath, ...args], {
      cwd,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let settled = false;
    let stderr = '';

    child.stdout.on('data', (chunk: Buffer | string) => {
      process.stdout.write(chunk);
    });
    child.stderr.on('data', (chunk: Buffer | string) => {
      const output = chunk.toString();
      stderr = `${stderr}${output}`.slice(-8000);
      process.stderr.write(output);
    });
    child.once('error', (error: Error) => {
      if (!settled) {
        settled = true;
        reject(error);
      }
    });
    child.once('exit', (code, signal) => {
      if (settled) {
        return;
      }

      settled = true;
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            `Prisma migrations failed (${signal ?? `exit code ${code}`}): ${stderr}`,
          ),
        );
      }
    });
  });

const runMigrations = async (databaseUrl: string): Promise<void> => {
  const appPath = app.getAppPath();
  const configPath = join(process.resourcesPath, 'prisma-runtime.config.cjs');
  const prismaEnginesPath = join(
    process.resourcesPath,
    'app.asar.unpacked',
    'node_modules',
    '@prisma',
    'engines',
  );
  const schemaEngines = (await readdir(prismaEnginesPath)).filter((name) =>
    name.startsWith('schema-engine-'),
  );

  if (schemaEngines.length !== 1) {
    throw new Error(
      `Expected one unpacked Prisma schema engine, found ${schemaEngines.length}`,
    );
  }

  const prismaCliPath = join(appPath, 'prisma-runtime-cli.cjs');

  await runNodeScript(
    prismaCliPath,
    ['migrate', 'deploy', '--config', configPath],
    process.resourcesPath,
    {
      ...getAppEnvironment(),
      DATABASE_URL: databaseUrl,
      FINANZAS_RESOURCES_PATH: process.resourcesPath,
      PRISMA_SCHEMA_ENGINE_BINARY: join(
        prismaEnginesPath,
        schemaEngines[0],
      ),
    },
  );
};

const startBackend = (
  databaseUrl: string,
): Promise<{ child: ChildProcess; url: string }> =>
  new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [join(app.getAppPath(), 'backend-dist', 'src', 'main.js')],
      {
        cwd: process.resourcesPath,
        env: {
          ...getAppEnvironment(),
          DATABASE_URL: databaseUrl,
          FINANZAS_FRONTEND_DIST: join(process.resourcesPath, 'frontend'),
          PORT: '0',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    let settled = false;
    let stdout = '';
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill();
        reject(new Error('Timed out waiting for the local backend to start'));
      }
    }, 60_000);

    child.stdout.on('data', (chunk: Buffer | string) => {
      const output = chunk.toString();
      process.stdout.write(output);
      stdout = `${stdout}${output}`.slice(-4096);

      const match = stdout.match(/FINANZAS_BACKEND_READY:(\d+)/);
      if (!settled && match) {
        settled = true;
        clearTimeout(timeout);
        resolve({
          child,
          url: `http://127.0.0.1:${match[1]}`,
        });
      }
    });
    child.stderr.on('data', (chunk: Buffer | string) => {
      process.stderr.write(chunk);
    });
    child.once('error', (error: Error) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(error);
      }
    });
    child.once('exit', (code, signal) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(
          new Error(
            `The local backend exited before becoming ready (${signal ?? `exit code ${code}`})`,
          ),
        );
      } else if (!isQuitting) {
        dialog.showErrorBox(
          'El backend se detuvo',
          `El backend local terminó inesperadamente (${signal ?? `código ${code}`}).`,
        );
        app.quit();
      }
    });
  });

const startPackagedBackend = async (): Promise<string> => {
  const userDataPath = app.getPath('userData');
  await mkdir(userDataPath, { recursive: true });

  const databaseUrl = `file:${join(userDataPath, 'finanzas-personales.db')}`;

  await runMigrations(databaseUrl);
  const backend = await startBackend(databaseUrl);
  backendProcess = backend.child;
  return backend.url;
};

const createWindow = (): void => {
  const mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    show: false,
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.focus();
  });

  void mainWindow.loadURL(rendererUrl).catch((error: unknown) => {
    console.error(`Failed to load renderer from ${rendererUrl}`, error);
    dialog.showErrorBox(
      'No se pudo abrir la aplicación',
      error instanceof Error ? error.message : String(error),
    );
  });
};

app.on('before-quit', () => {
  isQuitting = true;
  backendProcess?.kill();
});

void app
  .whenReady()
  .then(async () => {
    rendererUrl = app.isPackaged
      ? await startPackagedBackend()
      : (process.env.VITE_DEV_SERVER_URL ?? 'http://localhost:5173');

    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  })
  .catch((error: unknown) => {
    console.error('Failed to start the desktop application', error);
    dialog.showErrorBox(
      'No se pudo iniciar la aplicación',
      error instanceof Error ? error.message : String(error),
    );
    app.quit();
  });

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});