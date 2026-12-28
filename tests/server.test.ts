import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPlayServer } from '../server/index.js';

describe('KillerGeeks Play gateway & /quest + /space-survival reverse proxy', () => {
  let mockUpstream: Server;
  let playServer: Server;
  let playBaseUrl: string;

  beforeAll(async () => {
    mockUpstream = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            method: req.method,
            url: req.url,
            forwardedHost: req.headers['x-forwarded-host'],
            forwardedPrefix: req.headers['x-forwarded-prefix'],
            body,
          }),
        );
      });
    });

    await new Promise<void>((res) => mockUpstream.listen(0, '127.0.0.1', () => res()));
    const upAddr = mockUpstream.address() as AddressInfo;

    playServer = createPlayServer({
      routes: [
        { prefix: '/quest', upstream: `http://127.0.0.1:${upAddr.port}` },
        { prefix: '/space-survival', upstream: `http://127.0.0.1:${upAddr.port}` },
      ],
    });
    await new Promise<void>((res) => playServer.listen(0, '127.0.0.1', () => res()));
    const playAddr = playServer.address() as AddressInfo;
    playBaseUrl = `http://127.0.0.1:${playAddr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((res) => playServer.close(() => res()));
    await new Promise<void>((res) => mockUpstream.close(() => res()));
  });

  it('serves the KillerGeeks Play landing page, games.json, favicon pack, and health endpoint', async () => {
    const homeRes = await fetch(`${playBaseUrl}/`);
    expect(homeRes.status).toBe(200);
    const html = await homeRes.text();
    expect(html).toContain('KillerGeeks Play');
    expect(html).toContain('Dungeon Quest');
    expect(html).toContain('href="/quest/"');
    expect(html).toContain('Space Survival');
    expect(html).toContain('href="/space-survival/"');

    const healthRes = await fetch(`${playBaseUrl}/api/health`);
    expect(healthRes.status).toBe(200);
    const health = (await healthRes.json()) as { ok: boolean; service: string; routes: string[] };
    expect(health.ok).toBe(true);
    expect(health.service).toBe('killergeeks-play');
    expect(health.routes).toContain('/quest');
    expect(health.routes).toContain('/space-survival');

    const gamesRes = await fetch(`${playBaseUrl}/games.json`);
    expect(gamesRes.status).toBe(200);
    const games = (await gamesRes.json()) as Array<{ id: string; url: string }>;
    expect(games[0]?.id).toBe('prime-quest');
    expect(games[0]?.url).toBe('/quest/');
    expect(games[1]?.id).toBe('prime-desert');
    expect(games[1]?.url).toBe('/space-survival/');

    for (const asset of ['/favicon.svg', '/favicon.ico', '/favicon-32x32.png', '/apple-touch-icon.png', '/og-card.png']) {
      const r = await fetch(`${playBaseUrl}${asset}`);
      expect(r.status).toBe(200);
    }
  });

  it('redirects /quest and /space-survival to trailing slash while preserving query strings', async () => {
    const r = await fetch(`${playBaseUrl}/quest?theme=chisai&seed=26861`, { redirect: 'manual' });
    expect(r.status).toBe(308);
    expect(r.headers.get('location')).toBe('/quest/?theme=chisai&seed=26861');

    const s = await fetch(`${playBaseUrl}/space-survival?theme=christmas&seed=31397`, {
      redirect: 'manual',
    });
    expect(s.status).toBe(308);
    expect(s.headers.get('location')).toBe('/space-survival/?theme=christmas&seed=31397');
  });

  it('proxies /quest/* and /space-survival/* GET and POST requests with X-Forwarded-Host and X-Forwarded-Prefix', async () => {
    const getRes = await fetch(`${playBaseUrl}/quest/api/og-card.png?kind=run&seed=26861`, {
      headers: { Host: 'play.killergeeks.com' },
    });
    expect(getRes.status).toBe(200);
    const getData = (await getRes.json()) as {
      method: string;
      url: string;
      forwardedPrefix: string;
    };
    expect(getData.method).toBe('GET');
    expect(getData.url).toBe('/api/og-card.png?kind=run&seed=26861');
    expect(getData.forwardedPrefix).toBe('/quest');

    const postRes = await fetch(`${playBaseUrl}/quest/api/scores`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle: 'NICK', initialSeed: 101 }),
    });
    expect(postRes.status).toBe(200);
    const postData = (await postRes.json()) as {
      method: string;
      url: string;
      forwardedPrefix: string;
      body: string;
    };
    expect(postData.method).toBe('POST');
    expect(postData.url).toBe('/api/scores');
    expect(postData.forwardedPrefix).toBe('/quest');
    expect(postData.body).toContain('NICK');

    const spaceGetRes = await fetch(`${playBaseUrl}/space-survival/api/og-card.png?kind=seed&seed=113`, {
      headers: { Host: 'play.killergeeks.com' },
    });
    expect(spaceGetRes.status).toBe(200);
    const spaceGetData = (await spaceGetRes.json()) as {
      method: string;
      url: string;
      forwardedPrefix: string;
    };
    expect(spaceGetData.method).toBe('GET');
    expect(spaceGetData.url).toBe('/api/og-card.png?kind=seed&seed=113');
    expect(spaceGetData.forwardedPrefix).toBe('/space-survival');

    const spacePostRes = await fetch(`${playBaseUrl}/space-survival/api/scores`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle: 'PILOT', initialSeed: 113 }),
    });
    expect(spacePostRes.status).toBe(200);
    const spacePostData = (await spacePostRes.json()) as {
      method: string;
      url: string;
      forwardedPrefix: string;
      body: string;
    };
    expect(spacePostData.method).toBe('POST');
    expect(spacePostData.url).toBe('/api/scores');
    expect(spacePostData.forwardedPrefix).toBe('/space-survival');
    expect(spacePostData.body).toContain('PILOT');
  });

  it('strips untrusted visitor proxy headers and forwards rightmost X-Forwarded-For with shared secret (#137)', async () => {
    const secret = 'test-shared-secret-0123456789abcdef';
    const echoServer = createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          clientIp: req.headers['x-killergeeks-client-ip'] ?? null,
          proxySecret: req.headers['x-killergeeks-proxy-secret'] ?? null,
          xff: req.headers['x-forwarded-for'] ?? null,
        }),
      );
    });
    await new Promise<void>((r) => echoServer.listen(0, '127.0.0.1', () => r()));
    const echoPort = (echoServer.address() as AddressInfo).port;

    const authedProxy = createPlayServer({
      proxySharedSecret: secret,
      routes: [{ prefix: '/quest', upstream: `http://127.0.0.1:${echoPort}` }],
    });
    const unauthedProxy = createPlayServer({
      proxySharedSecret: '',
      routes: [{ prefix: '/quest', upstream: `http://127.0.0.1:${echoPort}` }],
    });
    await new Promise<void>((r) => authedProxy.listen(0, '127.0.0.1', () => r()));
    await new Promise<void>((r) => unauthedProxy.listen(0, '127.0.0.1', () => r()));
    const authedPort = (authedProxy.address() as AddressInfo).port;
    const unauthedPort = (unauthedProxy.address() as AddressInfo).port;

    try {
      // 1. Visitor spoofs leftmost XFF AND spoofs internal headers -> proxy takes rightmost XFF & overwrites headers!
      const res1 = await fetch(`http://127.0.0.1:${authedPort}/quest/api/level-ranks`, {
        headers: {
          'X-Forwarded-For': '9.9.9.9, 203.0.113.42',
          'X-Killergeeks-Client-IP': '1.1.1.1',
          'X-Killergeeks-Proxy-Secret': 'wrong-secret',
        },
      });
      expect(res1.status).toBe(200);
      const data1 = (await res1.json()) as {
        clientIp: string | null;
        proxySecret: string | null;
      };
      expect(data1.clientIp).toBe('203.0.113.42');
      expect(data1.proxySecret).toBe(secret);

      // 2. When no secret is configured, proxy STILL strips any spoofed visitor headers!
      const res2 = await fetch(`http://127.0.0.1:${unauthedPort}/quest/api/level-ranks`, {
        headers: {
          'X-Forwarded-For': '203.0.113.42',
          'X-Killergeeks-Client-IP': '1.1.1.1',
          'X-Killergeeks-Proxy-Secret': 'spoofed-secret-0123456789',
        },
      });
      expect(res2.status).toBe(200);
      const data2 = (await res2.json()) as {
        clientIp: string | null;
        proxySecret: string | null;
      };
      expect(data2.clientIp).toBeNull();
      expect(data2.proxySecret).toBeNull();
    } finally {
      await new Promise<void>((r) => authedProxy.close(() => r()));
      await new Promise<void>((r) => unauthedProxy.close(() => r()));
      await new Promise<void>((r) => echoServer.close(() => r()));
    }
  });
});
