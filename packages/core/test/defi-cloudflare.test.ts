import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../../../scripts/defi-cloudflare.mjs', import.meta.url));

/** Ce que dit la sonde devant un site qui répond ainsi. */
async function sonder(statut: number, entetes: Record<string, string>): Promise<string> {
  const site = http.createServer((_req, res) => { res.writeHead(statut, entetes); res.end(); });
  await new Promise<void>((ok) => { site.listen(0, '127.0.0.1', ok); });
  const { port } = site.address() as AddressInfo;
  const dossier = mkdtempSync(path.join(tmpdir(), 'defi-'));
  const sortie = path.join(dossier, 'sortie');
  try {
    await new Promise<void>((ok, ko) => {
      execFile(process.execPath, [SCRIPT, `http://127.0.0.1:${port}`],
        { env: { ...process.env, NO_PROXY: '127.0.0.1', GITHUB_OUTPUT: sortie } },
        (err) => { if (err) ko(err); else ok(); });
    });
    return readFileSync(sortie, 'utf8');
  } finally {
    site.close();
    rmSync(dossier, { recursive: true, force: true });
  }
}

test('Contrôle hebdomadaire : seul le défi signé par Cloudflare compte comme « non mesuré »', async () => {
  assert.match(await sonder(403, { 'cf-mitigated': 'challenge' }), /defi=oui/);
  assert.match(await sonder(403, {}), /defi=non/, 'un 403 du site reste une panne');
  assert.match(await sonder(200, {}), /defi=non/);
});
