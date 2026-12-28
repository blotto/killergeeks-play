import {
  createServer,
  request as httpRequest,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import { request as httpsRequest } from 'node:https';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ProxyRoute {
  /** Subfolder mount path without trailing slash, e.g. '/quest' */
  prefix: string;
  /** Upstream service origin, e.g. 'https://prime-roguelike-523750734001.us-east1.run.app' */
  upstream: string;
}

export interface PlayServerOptions {
  publicDir?: string;
  routes?: readonly ProxyRoute[];
  /** Shared secret attached with the real client IP on upstream proxy requests (#137). */
  proxySharedSecret?: string;
}

export const TRUSTED_CLIENT_IP_HEADER = 'x-killergeeks-client-ip';
export const TRUSTED_PROXY_SECRET_HEADER = 'x-killergeeks-proxy-secret';
export const MIN_PROXY_SHARED_SECRET_LEN = 16;

const SERVICE_NAME = 'killergeeks-play';
const SERVICE_VERSION = '1.1.0';
const DEFAULT_QUEST_UPSTREAM =
  process.env.QUEST_UPSTREAM_URL ?? 'https://prime-roguelike-523750734001.us-east1.run.app';
const DEFAULT_SPACE_SURVIVAL_UPSTREAM =
  process.env.SPACE_SURVIVAL_UPSTREAM_URL ??
  'https://prime-space-survival-523750734001.us-east1.run.app';

const currentDir = resolve(fileURLToPath(new URL('.', import.meta.url)));
const defaultPublicDir =
  [
    resolve(currentDir, '../../public'),
    resolve(currentDir, '../public'),
    resolve(process.cwd(), 'public'),
  ].find((d) => existsSync(d)) ?? resolve(process.cwd(), 'public');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
]);

const LANDING_SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://static.cloudflareinsights.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https://www.google-analytics.com",
    "connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com https://cloudflareinsights.com",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
};

function applyLandingHeaders(res: ServerResponse): void {
  for (const [k, v] of Object.entries(LANDING_SECURITY_HEADERS)) {
    res.setHeader(k, v);
  }
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown, method: string): void {
  const body = JSON.stringify(payload);
  applyLandingHeaders(res);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  if (method === 'HEAD') {
    res.end();
    return;
  }
  res.end(body);
}

function resolveSafePublicFile(publicDir: string, requestPath: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(requestPath);
  } catch {
    return null;
  }
  const trimmed = decoded.replace(/^\/+/, '');
  const normalized = normalize(trimmed);
  if (normalized.startsWith('..')) return null;
  const fullPath = resolve(publicDir, normalized);
  if (fullPath !== publicDir && !fullPath.startsWith(`${publicDir}/`)) return null;
  return fullPath;
}

function serveStaticFile(res: ServerResponse, filePath: string, method: string): void {
  const ext = extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
  const cacheControl =
    ext === '.html' || ext === '.json' ? 'no-cache' : 'public, max-age=3600';
  const content = readFileSync(filePath);
  applyLandingHeaders(res);
  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    'Content-Length': content.byteLength,
  });
  if (method === 'HEAD') {
    res.end();
    return;
  }
  res.end(content);
}

function extractIncomingClientIp(req: IncomingMessage): string {
  const rawXff = req.headers['x-forwarded-for'];
  const xffText = Array.isArray(rawXff) ? rawXff.join(',') : (rawXff ?? '');
  if (xffText.length > 0) {
    const parts = xffText
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (parts.length > 0) {
      return parts[parts.length - 1]!;
    }
  }
  return req.socket.remoteAddress ?? 'unknown';
}

function proxyRequest(
  req: IncomingMessage,
  res: ServerResponse,
  route: ProxyRoute,
  strippedPathWithQuery: string,
  proxySecret: string,
): void {
  const upstreamUrl = new URL(strippedPathWithQuery, route.upstream);
  const isHttps = upstreamUrl.protocol === 'https:';
  const transport = isHttps ? httpsRequest : httpRequest;

  const forwardHeaders: Record<string, string | string[]> = {};
  for (const [key, val] of Object.entries(req.headers)) {
    if (val === undefined) continue;
    const lower = key.toLowerCase();
    if (HOP_BY_HOP_HEADERS.has(lower)) continue;
    // Always strip any visitor-supplied copies of our internal trusted proxy headers (#137)
    if (lower === TRUSTED_CLIENT_IP_HEADER || lower === TRUSTED_PROXY_SECRET_HEADER) continue;
    forwardHeaders[lower] = val;
  }

  const incomingHost =
    (typeof req.headers['x-forwarded-host'] === 'string' && req.headers['x-forwarded-host']) ||
    req.headers.host ||
    'play.killergeeks.com';
  const incomingProto =
    (typeof req.headers['x-forwarded-proto'] === 'string' && req.headers['x-forwarded-proto']) ||
    'https';

  forwardHeaders['host'] = upstreamUrl.host;
  forwardHeaders['x-forwarded-host'] = incomingHost;
  forwardHeaders['x-forwarded-proto'] = incomingProto;
  forwardHeaders['x-forwarded-prefix'] = route.prefix;
  if (proxySecret.length >= MIN_PROXY_SHARED_SECRET_LEN) {
    forwardHeaders[TRUSTED_CLIENT_IP_HEADER] = extractIncomingClientIp(req);
    forwardHeaders[TRUSTED_PROXY_SECRET_HEADER] = proxySecret;
  }
  // Avoid double-compression mismatches when streaming through the proxy
  delete forwardHeaders['accept-encoding'];

  const upstreamReq = transport(
    {
      protocol: upstreamUrl.protocol,
      hostname: upstreamUrl.hostname,
      port: upstreamUrl.port || (isHttps ? 443 : 80),
      method: req.method ?? 'GET',
      path: `${upstreamUrl.pathname}${upstreamUrl.search}`,
      headers: forwardHeaders,
      timeout: 25_000,
    },
    (upstreamRes) => {
      const responseHeaders: Record<string, string | string[]> = {};
      for (const [key, val] of Object.entries(upstreamRes.headers)) {
        if (val === undefined) continue;
        const lower = key.toLowerCase();
        if (HOP_BY_HOP_HEADERS.has(lower)) continue;
        responseHeaders[lower] = val;
      }

      // Rewrite relative Location redirects from upstream to keep the /quest prefix intact
      if (typeof responseHeaders['location'] === 'string' && responseHeaders['location'].startsWith('/')) {
        responseHeaders['location'] = `${route.prefix}${responseHeaders['location']}`;
      }

      res.writeHead(upstreamRes.statusCode ?? 502, responseHeaders);
      if (req.method === 'HEAD') {
        upstreamRes.resume();
        res.end();
        return;
      }
      upstreamRes.pipe(res);
    },
  );

  upstreamReq.on('timeout', () => {
    upstreamReq.destroy(new Error('UPSTREAM_TIMEOUT'));
  });

  upstreamReq.on('error', (err) => {
    console.error(`[${SERVICE_NAME}] upstream proxy error for ${route.prefix}:`, err.message);
    if (!res.headersSent) {
      sendJson(res, 502, { ok: false, error: 'Game service temporarily unavailable.' }, req.method ?? 'GET');
    } else {
      res.end();
    }
  });

  if (req.method === 'GET' || req.method === 'HEAD') {
    upstreamReq.end();
  } else {
    req.pipe(upstreamReq);
  }
}

export function createPlayServer(options: PlayServerOptions = {}): Server {
  const publicDir = options.publicDir ?? defaultPublicDir;
  const proxySecret = (
    options.proxySharedSecret !== undefined
      ? options.proxySharedSecret
      : (process.env.PROXY_SHARED_SECRET ?? '')
  ).trim();
  const routes: readonly ProxyRoute[] = options.routes ?? [
    { prefix: '/quest', upstream: DEFAULT_QUEST_UPSTREAM },
    { prefix: '/space-survival', upstream: DEFAULT_SPACE_SURVIVAL_UPSTREAM },
  ];

  return createServer((req, res) => {
    const method = req.method ?? 'GET';
    const rawUrl = req.url ?? '/';
    const parsed = new URL(rawUrl, `http://${req.headers.host ?? 'localhost'}`);
    const pathname = parsed.pathname;

    if (pathname === '/api/health') {
      if (method !== 'GET' && method !== 'HEAD') {
        sendJson(res, 405, { ok: false, error: 'Method Not Allowed' }, method);
        return;
      }
      sendJson(
        res,
        200,
        {
          ok: true,
          service: SERVICE_NAME,
          version: SERVICE_VERSION,
          routes: routes.map((r) => r.prefix),
        },
        method,
      );
      return;
    }

    // Check mounted game subfolder routes (e.g. /quest and /quest/*)
    for (const route of routes) {
      if (pathname === route.prefix) {
        // Canonical trailing slash so relative ./assets/ and ./api/ resolve cleanly under /quest/
        const location = `${route.prefix}/${parsed.search}`;
        applyLandingHeaders(res);
        res.writeHead(308, { Location: location, 'Cache-Control': 'no-cache' });
        res.end();
        return;
      }
      if (pathname.startsWith(`${route.prefix}/`)) {
        const strippedPath = pathname.slice(route.prefix.length) || '/';
        proxyRequest(req, res, route, `${strippedPath}${parsed.search}`, proxySecret);
        return;
      }
    }

    if (method !== 'GET' && method !== 'HEAD') {
      sendJson(res, 405, { ok: false, error: 'Method Not Allowed' }, method);
      return;
    }

    if (pathname === '/' || pathname === '/index.html') {
      const indexPath = join(publicDir, 'index.html');
      if (existsSync(indexPath)) {
        serveStaticFile(res, indexPath, method);
        return;
      }
    }

    const safePath = resolveSafePublicFile(publicDir, pathname);
    if (safePath && existsSync(safePath) && statSync(safePath).isFile()) {
      serveStaticFile(res, safePath, method);
      return;
    }

    applyLandingHeaders(res);
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  });
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  const PORT = Number.parseInt(process.env.PORT ?? '8080', 10) || 8080;
  const HOST = '0.0.0.0';
  const server = createPlayServer();
  server.listen(PORT, HOST, () => {
    console.log(`[${SERVICE_NAME}] listening on http://${HOST}:${PORT} (/quest -> ${DEFAULT_QUEST_UPSTREAM})`);
  });

  const shutdown = (signal: string) => {
    console.log(`[${SERVICE_NAME}] received ${signal}, shutting down...`);
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
