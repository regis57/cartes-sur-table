import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { CLIENT_DIR } from '../src/app.ts';

const css = (f: string): string => readFileSync(path.join(CLIENT_DIR, 'css', f), 'utf8');

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const x = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Les variables de couleur (« --nom: #rrggbb ») d'un bloc de règles. */
function couleurs(bloc: string): Record<string, string> {
  return Object.fromEntries([...bloc.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6});/g)].map((m) => [m[1] as string, m[2] as string]));
}

test('Lisibilité : une boîte de dialogue garde la palette de nuit, à 4,5 de contraste au moins', () => {
  const site = css('site.css');
  const boite = couleurs(/\ndialog \{([^}]*)\}/.exec(site)?.[1] ?? '');
  for (const nom of ['texte', 'texte-doux', 'laiton', 'lien']) {
    assert.ok(boite[nom], `la boîte fixe --${nom} elle-même, sans dépendre du thème`);
    assert.ok(contraste(boite[nom], boite['tapis-sombre']!) >= 4.5, `--${nom} sur le fond de la boîte`);
  }
  assert.ok(contraste(boite['laiton-texte']!, boite['laiton']!) >= 4.5, 'texte des boutons');
  for (const f of ['tarot.css', 'belote.css', 'jeu.css']) {
    for (const m of css(f).matchAll(/\.(gagne|perdu) \{ color: (#[0-9a-f]{6});/g)) {
      assert.ok(contraste(m[2]!, boite['tapis-sombre']!) >= 4.5, `${f} : .${m[1]}`);
    }
  }
  // Le thème clair ne doit pas reprendre la main sur les boîtes : c'était la cause du défaut.
  assert.doesNotMatch(site, /data-theme="(light|dark)"\]\)?\s+dialog/);
});

test('Lisibilité : les points d\'une étiquette se lisent dans les deux thèmes', () => {
  const site = css('site.css');
  const nuit = couleurs(/:root \{([^}]*)\}/.exec(site)?.[1] ?? '');
  const jour = couleurs(/:root\[data-theme="light"\] \{([^}]*)\}/.exec(site)?.[1] ?? '');
  const jourAuto = couleurs(/:root:not\(\[data-theme="dark"\]\) \{([^}]*)\}/.exec(site)?.[1] ?? '');
  assert.deepEqual(jourAuto, jour, 'le mode jour est le même, choisi ou suivi du système');
  for (const [nom, t] of [['nuit', nuit], ['jour', jour]] as const) {
    assert.ok(contraste(t['or-lisible']!, t['toast-fond']!) >= 4.5, nom);
    assert.ok(contraste(t['laiton-texte']!, t['or-lisible']!) >= 4.5, `jeton du donneur, ${nom}`);
  }
});
