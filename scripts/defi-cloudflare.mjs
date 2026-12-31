#!/usr/bin/env node
/**
 * Le site répond-il lui-même, ou Cloudflare répond-il à sa place ?
 *
 *   node scripts/defi-cloudflare.mjs https://jeuxdecartes.altiplume.com
 *
 * « Bot fight mode » présente un défi (403) aux machines de centres de données, dont celles
 * de GitHub, certains jours et pas d'autres. La page reçue est alors celle de Cloudflare :
 * la juger comme si c'était le site donnerait de faux échecs. Cloudflare signe ces réponses
 * par l'en-tête `cf-mitigated: challenge` ; un 403 sans cet en-tête reste une vraie panne.
 *
 * Écrit `defi=oui` ou `defi=non` pour l'étape suivante du workflow.
 */
import { appendFileSync } from 'node:fs';

/** Vrai si la réponse est le défi de Cloudflare, et non une réponse du site. */
export function estDefi(reponse) {
  return reponse.headers.get('cf-mitigated') === 'challenge';
}

if (import.meta.main) {
  const cible = process.argv[2];
  if (!cible) {
    console.error('Usage : node scripts/defi-cloudflare.mjs <adresse>');
    process.exit(2);
  }
  const r = await fetch(cible, { headers: { 'user-agent': 'jeuxdecartes-securite-check' }, signal: AbortSignal.timeout(20_000) });
  const defi = estDefi(r);
  console.log(`${cible} → ${r.status}, cf-mitigated : ${r.headers.get('cf-mitigated') ?? 'absent'}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `defi=${defi ? 'oui' : 'non'}\n`);
}
