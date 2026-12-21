import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, preview } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const viteBin = path.resolve(rootDir, 'node_modules/vite/bin/vite.js');

const appUrl = (process.env.APP_URL || '').trim().toLowerCase();
const isAiStudioPreview = appUrl.includes('.run.app');

function parseCliArgs(argv) {
  let port = 3000;
  let host = '0.0.0.0';

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--port' && argv[i + 1]) {
      const parsed = Number(argv[i + 1]);
      if (Number.isFinite(parsed) && parsed > 0) port = parsed;
      i += 1;
    } else if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isFinite(parsed) && parsed > 0) port = parsed;
    } else if (arg === '--host' && argv[i + 1]) {
      host = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--host=')) {
      host = arg.slice('--host='.length);
    }
  }

  return { port, host };
}

function getLatestMtimeMs(targetPath, ignoredSegments = new Set()) {
  let stat;
  try {
    stat = fs.statSync(targetPath);
  } catch {
    return 0;
  }

  if (stat.isFile()) {
    return stat.mtimeMs;
  }

  if (!stat.isDirectory()) {
    return 0;
  }

  let latest = stat.mtimeMs;
  let entries = [];
  try {
    entries = fs.readdirSync(targetPath, { withFileTypes: true });
  } catch {
    return latest;
  }

  for (const entry of entries) {
    if (ignoredSegments.has(entry.name)) continue;
    const childPath = path.join(targetPath, entry.name);
    if (entry.isDirectory()) {
      const childLatest = getLatestMtimeMs(childPath, ignoredSegments);
      if (childLatest > latest) latest = childLatest;
    } else if (entry.isFile()) {
      try {
        const childStat = fs.statSync(childPath);
        if (childStat.mtimeMs > latest) latest = childStat.mtimeMs;
      } catch {
        // Ignore transient files
      }
    }
  }

  return latest;
}

function isDistFresh() {
  const distIndexPath = path.resolve(rootDir, 'dist/index.html');
  let distMtime = 0;
  try {
    distMtime = fs.statSync(distIndexPath).mtimeMs;
  } catch {
    return false;
  }

  const watchedPaths = [
    path.resolve(rootDir, 'index.html'),
    path.resolve(rootDir, 'vite.config.ts'),
    path.resolve(rootDir, 'package.json'),
    path.resolve(rootDir, 'src'),
  ];

  for (const p of watchedPaths) {
    if (getLatestMtimeMs(p) > distMtime) {
      return false;
    }
  }

  // Check public/ while ignoring ephemeral chat attachments under public/assets/aistudio
  const publicDir = path.resolve(rootDir, 'public');
  if (getLatestMtimeMs(publicDir, new Set(['aistudio'])) > distMtime) {
    return false;
  }

  return true;
}

function attachGracefulShutdown(closeFn) {
  let closing = false;
  const shutdown = async () => {
    if (closing) return;
    closing = true;
    try {
      await closeFn();
    } catch {
      // Ignore close errors during shutdown
    } finally {
      process.exit(0);
    }
  };

  process.on('SIGINT', () => {
    void shutdown();
  });
  process.on('SIGTERM', () => {
    void shutdown();
  });
}

async function main() {
  const { port, host } = parseCliArgs(process.argv.slice(2));

  if (isAiStudioPreview) {
    // Only rebuild dist/ if missing or older than source files; avoids redundant OOM/timeout spikes
    // when compile_applet or a previous warm-up already built dist/.
    if (!isDistFresh()) {
      const buildResult = spawnSync(
        process.execPath,
        [viteBin, 'build', '--minify', 'false', '--logLevel', 'warn'],
        { cwd: rootDir, stdio: 'inherit' }
      );
      if (buildResult.status !== 0) {
        process.exit(buildResult.status ?? 1);
      }
    }

    // Run preview directly in-process (single Node process, no npx/sh wrapper orphans)
    const server = await preview({
      root: rootDir,
      preview: {
        port,
        host,
        strictPort: true,
      },
    });
    server.printUrls();

    attachGracefulShutdown(async () => {
      if (typeof server.close === 'function') {
        await server.close();
      } else {
        await new Promise((resolve) => server.httpServer.close(resolve));
      }
    });
  } else {
    const server = await createServer({
      root: rootDir,
      server: {
        port,
        host,
        strictPort: true,
      },
    });
    await server.listen();
    server.printUrls();

    attachGracefulShutdown(() => server.close());
  }
}

main().catch((err) => {
  console.error('[dev-server] Failed to start:', err);
  process.exit(1);
});
