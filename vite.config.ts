import 'dotenv/config';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig, type Plugin} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const FALLBACK_BASE_MAJOR_MINOR = '3.7';

interface LatestReleaseManifestSnippet {
  baseVersion: string;
  releaseId: string | null;
  releaseHeadline: string | null;
}

function readLatestReleaseManifest(): LatestReleaseManifestSnippet {
  try {
    const manifestPath = path.resolve(__dirname, 'src/constants/releaseNotes.json');
    const raw = fs.readFileSync(manifestPath, 'utf-8');
    const parsed = JSON.parse(raw) as Array<{
      id?: string;
      version?: string;
      headline?: string;
    }>;
    const latest = Array.isArray(parsed) && parsed.length > 0 ? parsed[0] : null;
    const cleanBase = (latest?.version || '')
      .trim()
      .replace(/^v/i, '')
      .split(/[-(]/)[0]
      .trim();
    return {
      baseVersion: /^\d+\.\d+/.test(cleanBase)
        ? cleanBase
        : FALLBACK_BASE_MAJOR_MINOR,
      releaseId: latest?.id?.trim() || null,
      releaseHeadline: latest?.headline?.trim() || null,
    };
  } catch {
    return {
      baseVersion: FALLBACK_BASE_MAJOR_MINOR,
      releaseId: null,
      releaseHeadline: null,
    };
  }
}

const THAI_SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

function createBuildVersionMetadata() {
  const now = new Date();
  const buildEpochMs = now.getTime();
  const buildIso = now.toISOString();

  // Format in Thailand Time (UTC+7) if possible, or local system time as fallback
  let day = now.getDate();
  let monthIndex = now.getMonth();
  let year = now.getFullYear();
  let hours = now.getHours();
  let minutes = now.getMinutes();
  let seconds = now.getSeconds();

  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hour12: false,
    }).formatToParts(now);
    const map: Record<string, number> = {};
    for (const p of parts) {
      if (p.type !== 'literal') {
        map[p.type] = parseInt(p.value, 10);
      }
    }
    if (map.year && map.month && map.day) {
      year = map.year;
      monthIndex = map.month - 1;
      day = map.day;
      hours = map.hour === 24 ? 0 : (map.hour ?? 0);
      minutes = map.minute ?? 0;
      seconds = map.second ?? 0;
    }
  } catch {
    // Fallback to system clock
  }

  const pad2 = (n: number) => String(n).padStart(2, '0');
  const ymd = `${year}${pad2(monthIndex + 1)}${pad2(day)}`;
  const hms = `${pad2(hours)}${pad2(minutes)}${pad2(seconds)}`;
  const hmLabel = `${pad2(hours)}:${pad2(minutes)}`;
  const thaiMonth = THAI_SHORT_MONTHS[monthIndex] || 'พ.ย.';

  const releaseManifest = readLatestReleaseManifest();
  const baseVersion = releaseManifest.baseVersion;
  const rawCommitSha = (
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.GITHUB_SHA ||
    ''
  ).trim();
  const commitSha = rawCommitSha ? rawCommitSha.slice(0, 7) : null;

  // Monotonically increasing semantic version string on every build/deploy: e.g. 3.7.20261221.153010
  const version = `${baseVersion}.${ymd}.${hms}`;
  // Human-friendly Thai deploy label: e.g. v3.7 (21 ธ.ค. 15:30)
  const displayLabel = `v${baseVersion} (${day} ${thaiMonth} ${hmLabel})`;
  const shortVersion = `v${baseVersion}`;
  const schemaEpoch = `rrl_schema_${version}`;

  return {
    baseVersion,
    version,
    shortVersion,
    displayLabel,
    buildEpochMs,
    buildIso,
    schemaEpoch,
    releaseId: releaseManifest.releaseId,
    releaseHeadline: releaseManifest.releaseHeadline,
    commitSha,
  };
}

function autoDeployVersionManifestPlugin(
  buildMeta: ReturnType<typeof createBuildVersionMetadata>
): Plugin {
  const jsonPayload = JSON.stringify(buildMeta, null, 2);
  const attachVersionMiddleware = (
    middlewares: { use: (route: string, fn: (_req: IncomingMessage, res: ServerResponse) => void) => void }
  ) => {
    middlewares.use('/version.json', (_req, res) => {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.end(jsonPayload);
    });
  };

  return {
    name: 'rrl-auto-deploy-version-manifest',
    configureServer(server) {
      attachVersionMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachVersionMiddleware(server.middlewares);
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: jsonPayload,
      });
    },
  };
}

function devApiRoutesPlugin(): Plugin {
  const routes: Array<{ path: string; modulePath: string }> = [
    { path: '/api/line-webhook', modulePath: '/api/line-webhook.ts' },
    { path: '/api/team-users', modulePath: '/api/team-users.ts' },
    { path: '/api/google-drive-auth', modulePath: '/api/google-drive-auth.ts' },
  ];

  return {
    name: 'rrl-dev-api-routes',
    configureServer(server) {
      for (const route of routes) {
        server.middlewares.use(route.path, async (req, res, next) => {
          try {
            const mod = (await server.ssrLoadModule(route.modulePath)) as {
              default: (req: IncomingMessage, res: ServerResponse) => Promise<void>;
            };
            await mod.default(req, res);
          } catch (err) {
            next(err);
          }
        });
      }
    },
  };
}

/**
 * Dev & AI Studio Preview middleware (never runs in Vercel Production):
 * 1) Serves a self-destroying Service Worker at /dev-sw.js & /sw.js so any browser
 *    previously stuck on an old dev SW unregisters itself and clears stale Workbox caches.
 * 2) Prevents dev HTML navigations from being cached with stale asset hashes.
 */
function devServiceWorkerCleanupPlugin(): Plugin {
  const selfDestructSwScript = `
self.addEventListener('install', () => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    } catch {}
    try {
      await self.registration.unregister();
    } catch {}
    try {
      const clients = await self.clients.matchAll({ type: 'window' });
      clients.forEach((client) => client.navigate(client.url));
    } catch {}
  })());
});
`.trim();

  const attachCleanup = (
    middlewares: {
      use: (
        fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void
      ) => void;
    }
  ) => {
    middlewares.use((req, res, next) => {
      const rawUrl = req.url || '';
      const pathname = rawUrl.split('?')[0];
      if (pathname === '/dev-sw.js' || pathname === '/sw.js') {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader(
          'Cache-Control',
          'no-store, no-cache, must-revalidate, proxy-revalidate'
        );
        res.end(selfDestructSwScript);
        return;
      }
      if (pathname === '/' || pathname === '/index.html') {
        res.setHeader(
          'Cache-Control',
          'no-store, no-cache, must-revalidate, proxy-revalidate'
        );
      }
      next();
    });
  };

  const isAiStudioPreview = (process.env.APP_URL || '')
    .toLowerCase()
    .includes('.run.app');

  return {
    name: 'rrl-dev-sw-cleanup',
    configureServer(server) {
      attachCleanup(server.middlewares);
    },
    configurePreviewServer(server) {
      if (isAiStudioPreview) {
        attachCleanup(server.middlewares);
      }
    },
  };
}

export default defineConfig(() => {
  const buildMeta = createBuildVersionMetadata();

  return {
    define: {
      __APP_BUILD_METADATA__: JSON.stringify(buildMeta),
    },
    plugins: [
      react(),
      tailwindcss(),
      autoDeployVersionManifestPlugin(buildMeta),
      devApiRoutesPlugin(),
      devServiceWorkerCleanupPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: false,
        includeAssets: [
          'favicon.png',
          'logo.png',
          'apple-touch-icon.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'เรียงเรื่องลั่น - ระบบคลังและจัดคลิป 5 อันดับ',
          short_name: 'เรียงเรื่องลั่น',
          description:
            'ระบบจัดการคลังฟุตเทจ รับแชร์ลิงก์จาก Social รอฝาก Google Drive และวางแผนผลิตคลิปจัดอันดับ 5 อันดับ',
          theme_color: '#3b6845',
          background_color: '#f8fafc',
          display: 'standalone',
          orientation: 'portrait-primary',
          scope: '/',
          start_url: '/',
          launch_handler: {
            client_mode: ['navigate-existing', 'auto'],
          },
          icons: [
            {
              src: '/favicon.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/logo.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          share_target: {
            action: '/?share-target=1',
            method: 'GET',
            enctype: 'application/x-www-form-urlencoded',
            params: {
              title: 'title',
              text: 'text',
              url: 'url',
            },
          },
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          globIgnores: ['**/version.json'],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          navigateFallback: '/index.html',
          navigateFallbackAllowlist: [/^\//],
          navigateFallbackDenylist: [/^\/api\//, /^\/version\.json/],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    preview: {
      port: 3000,
      host: '0.0.0.0',
      allowedHosts: true as const,
    },
  };
});
