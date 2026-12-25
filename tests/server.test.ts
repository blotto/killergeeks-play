import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPlayServer } from '../server/index.js';

describe('KillerGeeks Play gateway & /quest reverse proxy', () => {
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
      routes: [{ prefix: '/quest', upstream: `http://127.0.0.1:${upAddr.port}` }],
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
    expect(html).toContain('Prime Quest');
    expect(html).toContain('href="/quest/"');

    const healthRes = await fetch(`${playBaseUrl}/api/health`);
    expect(healthRes.status).toBe(200);
    const health = (await healthRes.json()) as { ok: boolean; service: string; routes: string[] };
    expect(health.ok).toBe(true);
    expect(health.service).toBe('killergeeks-play');
    expect(health.routes).toContain('/quest');

    const gamesRes = await fetch(`${playBaseUrl}/games.json`);
    expect(gamesRes.status).toBe(200);
    const games = (await gamesRes.json()) as Array<{ id: string; url: string }>;
    expect(games[0]?.id).toBe('prime-quest');
    expect(games[0]?.url).toBe('/quest/');

    for (const asset of ['/favicon.svg', '/favicon.ico', '/favicon-32x32.png', '/apple-touch-icon.png', '/og-card.png']) {
      const r = await fetch(`${playBaseUrl}${asset}`);
      expect(r.status).toBe(200);
    }
  });

  it('redirects /quest to /quest/ while preserving query strings (themes, seeds, QR saves)', async () => {
    const r = await fetch(`${playBaseUrl}/quest?theme=chisai&seed=26861`, { redirect: 'manual' });
    expect(r.status).toBe(308);
    expect(r.headers.get('location')).toBe('/quest/?theme=chisai&seed=26861');
  });

  it('proxies /quest/* GET and POST requests with X-Forwarded-Host and X-Forwarded-Prefix', async () => {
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
  });
});
