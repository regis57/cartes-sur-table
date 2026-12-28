#!/usr/bin/env node
/*
 * Cartes sur table — Copyright (C) 2026 regis57
 * Licensed under the GNU Affero General Public License v3.0 or later.
 */

/**
 * Retire d'une description de pull request la signature qu'un outil peut coller à la fin.
 *
 *   node scripts/pr-description.mjs --pr 67 [--appliquer]
 *   node scripts/pr-description.mjs --toutes [--appliquer]
 *   node scripts/pr-description.mjs --texte          (lit l'entrée standard, écrit le résultat)
 *
 * Sans `--appliquer`, rien n'est écrit : le script dit seulement ce qui changerait. Il lit
 * GITHUB_TOKEN et GITHUB_REPOSITORY, fournis par l'atelier `description-pr.yml`, et ne modifie
 * qu'une chose, le texte d'une pull request. Ce texte est une donnée : il est lu ligne par
 * ligne, jamais exécuté ni passé à un interpréteur.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const SIGNATURE = /^\s*[_*]?(?:🤖\s*)?Generated (?:by|with) \[[^\]]+\]\([^)\s]*\)[_*]?\s*$/iu;
const LIEN_DE_SESSION = /^\s*<?https?:\/\/\S+\/session_[\w-]+>?\s*$/iu;
const TRAIT = /^\s*-{3,}\s*$/u;

/** Le texte sans sa signature : seulement tout à la fin, avec le trait qui la séparait. Tout autre texte ressort identique. */
export function sansSignature(texte) {
  if (typeof texte !== 'string') return '';
  const lignes = texte.split('\n');
  const retirerVides = () => {
    while (lignes.length > 0 && !lignes.at(-1).trim()) lignes.pop();
  };
  let trouvee = false;
  retirerVides();
  while (lignes.length > 0 && (SIGNATURE.test(lignes.at(-1)) || LIEN_DE_SESSION.test(lignes.at(-1)))) {
    trouvee = true;
    lignes.pop();
    retirerVides();
  }
  if (!trouvee) return texte;
  if (lignes.length > 0 && TRAIT.test(lignes.at(-1))) lignes.pop();
  retirerVides();
  return lignes.join('\n').trimEnd();
}

async function principal(args) {
  if (args.includes('--texte')) {
    process.stdout.write(sansSignature(readFileSync(0, 'utf8')));
    return;
  }
  const appliquer = args.includes('--appliquer');
  const toutes = args.includes('--toutes');
  const i = args.indexOf('--pr');
  const numero = i < 0 ? null : args[i + 1];
  const { GITHUB_TOKEN: jeton, GITHUB_REPOSITORY: depot } = process.env;
  if (!jeton || !/^[\w.-]+\/[\w.-]+$/.test(depot ?? '')) throw new Error('GITHUB_TOKEN et GITHUB_REPOSITORY sont requis');
  if (toutes === (numero !== null) || (numero !== null && !/^[1-9]\d{0,8}$/.test(numero ?? ''))) throw new Error('usage : --pr <numéro> ou --toutes, puis --appliquer pour écrire');

  const appel = async (chemin, options = {}) => {
    const r = await fetch(`https://api.github.com/repos/${depot}/pulls${chemin}`, {
      ...options,
      headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${jeton}`, 'x-github-api-version': '2022-11-28', 'user-agent': 'description-pr' },
    });
    if (!r.ok) throw new Error(`${options.method ?? 'GET'} pulls${chemin} : ${r.status}`);
    return r.json();
  };

  const liste = [];
  if (!toutes) liste.push(await appel(`/${numero}`));
  else {
    for (let page = 1; ; page++) {
      const lot = await appel(`?state=all&per_page=100&page=${page}`);
      liste.push(...lot);
      if (lot.length < 100) break;
    }
  }
  let changees = 0;
  for (const pr of liste) {
    const avant = pr.body ?? '';
    const apres = sansSignature(avant);
    if (apres === avant) continue;
    changees += 1;
    if (appliquer) await appel(`/${pr.number}`, { method: 'PATCH', body: JSON.stringify({ body: apres }) });
    console.log(`#${pr.number} : ${appliquer ? 'nettoyée' : 'serait nettoyée'}`);
  }
  console.log(`${liste.length} lue(s), ${changees} ${appliquer ? 'nettoyée(s)' : 'à nettoyer (rien n\'a été écrit)'}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await principal(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
