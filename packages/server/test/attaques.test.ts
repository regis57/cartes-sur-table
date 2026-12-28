/*
 * Cartes sur table — Copyright (C) 2026 regis57
 * Licensed under the GNU Affero General Public License v3.0 or later.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { connect as tcp } from 'node:net';
import { io as connect } from 'socket.io-client';
import { generateProfileToken } from '@jdc/core';
import { createApp } from '../src/app.ts';

/**
 * Des attaques connues, rejouées contre le vrai serveur à chaque version. Chacune doit
 * échouer ; un test qui tombe ici dit qu'une porte s'est rouverte.
 */

const ORIGIN = 'https://jeux.example';
const PROD = { port: 0, host: '127.0.0.1', trustProxy: 'cloudflare' as const, publicOrigin: ORIGIN, allowedOrigins: [ORIGIN], production: true };

async function boot(extra: Record<string, unknown> = {}) {
  const server = createApp({ ...PROD, ...extra });
  const { port } = await server.start();
  const url = `http://127.0.0.1:${port}`;
  const post = (path: string, body: string, headers: Record<string, string> = {}) =>
    fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body });
  const newProfile = async (headers: Record<string, string>) => (await post('/api/profil', JSON.stringify({ token: generateProfileToken(), pseudo: 'a', avatar: 0 }), headers)).status;
  return { server, port, url, post, newProfile };
}

test('changer d\'adresse IPv6 à chaque demande ne contourne pas les limites', async () => {
  const { server, newProfile } = await boot();
  try {
    const codes: number[] = [];
    for (let i = 0; i < 12; i++) codes.push(await newProfile({ 'cf-connecting-ip': `2001:db8:1:2::${i.toString(16)}`, 'x-forwarded-for': `198.51.100.${i}` }));
    assert.deepEqual(codes, [...Array<number>(10).fill(201), 429, 429]);
    assert.equal(await newProfile({ 'cf-connecting-ip': '2001:db8:1:3::1' }), 201, 'le voisin n\'est pas puni');
  } finally {
    await server.close();
  }
});

test('derrière un proxy local, une adresse inventée dans X-Forwarded-For ne compte pas', async () => {
  const { server, newProfile } = await boot({ trustProxy: 'xff' });
  try {
    const codes: number[] = [];
    for (let i = 0; i < 12; i++) codes.push(await newProfile({ 'x-forwarded-for': `198.51.100.${i}, 203.0.113.9` }));
    assert.deepEqual(codes.slice(9), [201, 429, 429]);
  } finally {
    await server.close();
  }
});

test('les connexions de jeu d\'un même abonné IPv6 sont comptées ensemble', async () => {
  const { server, url } = await boot({ maxConnPerIp: 2 });
  const open = (ip: string, origin = ORIGIN) =>
    new Promise<string>((done) => {
      const s = connect(`${url}/jeu/belote`, { transports: ['websocket'], reconnection: false, forceNew: true, extraHeaders: { 'cf-connecting-ip': ip, origin } });
      sockets.push(s);
      s.once('connect', () => done('ouverte'));
      s.once('connect_error', (e) => done(e.message));
    });
  const sockets: { close(): unknown }[] = [];
  try {
    assert.equal(await open('2001:db8:1:2::1'), 'ouverte');
    assert.equal(await open('2001:db8:1:2::2'), 'ouverte');
    assert.equal(await open('2001:db8:1:2::3'), 'too_many_connections');
    assert.equal(await open('2001:db8:9:9::1'), 'ouverte');
    // Détournement de WebSocket : une page d'un autre site ne se connecte pas au nom du joueur.
    for (const origin of ['https://pirate.example', 'https://jeux.example.pirate.example', 'null']) assert.notEqual(await open('2001:db8:7:7::1', origin), 'ouverte', origin);
  } finally {
    for (const s of sockets) s.close();
    await server.close();
  }
});

test('une requête glissée dans une autre est refusée, et rien ne répond à sa place', async () => {
  const { server, port } = await boot();
  const inner = 'GET /healthz HTTP/1.1\r\nHost: x\r\n\r\n';
  const raw = (headers: string, body: string) =>
    new Promise<string[]>((done) => {
      let out = '';
      const c = tcp(port, '127.0.0.1', () => c.write(`POST /api/profil HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\n${headers}\r\n\r\n${body}`));
      c.setTimeout(1500, () => c.destroy());
      c.on('data', (d) => (out += d.toString()));
      c.on('error', () => undefined);
      c.on('close', () => done(out.match(/HTTP\/1\.1 \d+/g) ?? []));
    });
  try {
    const tricks: [string, string][] = [
      ['Content-Length: 5\r\nTransfer-Encoding: chunked', '0\r\n\r\n'],
      ['Content-Length: 5\r\nTransfer-Encoding: xchunked', '0\r\n\r\n'],
      ['Content-Length: 2\r\nContent-Length: 40', '{}'],
      ['Transfer-Encoding : chunked', '0\r\n\r\n'],
      ['Transfer-Encoding: chunked', '2\n{}\r\n0\r\n\r\n'],
    ];
    for (const [headers, body] of tricks) assert.deepEqual(await raw(headers, body + inner), ['HTTP/1.1 400'], headers);
  } finally {
    await server.close();
  }
});

test('aucun en-tête du visiteur ne change une page, un renvoi ou le domaine des passkeys', async () => {
  const { server, url, post } = await boot();
  const forged = ['x-forwarded-host', 'x-original-url', 'x-rewrite-url', 'x-http-method-override', 'forwarded'];
  const seen = async (headers: Record<string, string>) => {
    const r = await fetch(`${url}/`, { headers, redirect: 'manual' });
    return `${r.status} ${r.headers.get('location') ?? ''} ${await r.text()}`;
  };
  try {
    const plain = await seen({});
    const clear = await seen({ 'x-forwarded-proto': 'http' });
    assert.ok(clear.startsWith(`301 ${ORIGIN}/`));
    for (const h of forged) {
      assert.equal(await seen({ [h]: 'pirate.example' }), plain, h);
      assert.equal(await seen({ 'x-forwarded-proto': 'http', [h]: 'pirate.example' }), clear, h);
    }
    const options = (await (await post('/api/passkeys/auth/options', '{}', { 'x-forwarded-host': 'pirate.example' })).json()) as { rpId: string };
    assert.equal(options.rpId, 'jeux.example');
    // Une réponse personnelle n'est jamais gardée par un cache, même sous un faux nom de fichier.
    assert.equal((await fetch(`${url}/api/profil`)).headers.get('cache-control'), 'no-store');
    assert.equal((await fetch(`${url}/api/profil/style.css`)).status, 404);
  } finally {
    await server.close();
  }
});

test('un corps piégé ne donne rien : ni propriété cachée, ni requête géante', async () => {
  const { server, post } = await boot();
  try {
    const token = generateProfileToken();
    const r = await post('/api/profil', `{"token":"${token}","pseudo":"Ad\\u202emin","avatar":0,"__proto__":{"admin":true},"constructor":{"prototype":{"admin":true}}}`);
    assert.equal(r.status, 201);
    assert.equal(((await r.json()) as { profile: { pseudo: string } }).profile.pseudo, 'Admin');
    assert.equal(({} as { admin?: boolean }).admin, undefined);
    assert.equal((await post('/api/profil', `{"token":"${'A'.repeat(5000)}"}`)).status, 413);
    assert.equal((await post('/api/profil', '<!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><x>&e;</x>', { 'content-type': 'application/xml' })).status, 400);
  } finally {
    await server.close();
  }
});
