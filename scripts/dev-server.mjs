import { execSync, spawn } from 'node:child_process';

const appUrl = (process.env.APP_URL || '').trim().toLowerCase();
const isAiStudioPreview = appUrl.includes('.run.app');

const npxBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';

if (isAiStudioPreview) {
  // In AI Studio Dev Preview, serve bundled chunks via vite preview so initial load
  // triggers ~8 HTTP requests instead of ~400 unbundled ESM requests (prevents gateway "Rate exceeded.").
  // Production deploys on Vercel use `npm run build` directly and are completely unaffected.
  execSync('npx vite build --minify false --logLevel warn', {
    stdio: 'inherit',
  });

  const child = spawn(
    npxBin,
    ['vite', 'preview', '--port=3000', '--host=0.0.0.0'],
    { stdio: 'inherit' }
  );

  const forwardSignal = (signal) => {
    if (!child.killed) {
      child.kill(signal);
    }
  };
  process.on('SIGINT', () => forwardSignal('SIGINT'));
  process.on('SIGTERM', () => forwardSignal('SIGTERM'));
  child.on('exit', (code) => process.exit(code ?? 0));
} else {
  const child = spawn(
    npxBin,
    ['vite', '--port=3000', '--host=0.0.0.0'],
    { stdio: 'inherit' }
  );

  const forwardSignal = (signal) => {
    if (!child.killed) {
      child.kill(signal);
    }
  };
  process.on('SIGINT', () => forwardSignal('SIGINT'));
  process.on('SIGTERM', () => forwardSignal('SIGTERM'));
  child.on('exit', (code) => process.exit(code ?? 0));
}
