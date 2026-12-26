/*
 * Jeux de cartes — Copyright (C) 2026 regis57
 * Licensed under the GNU Affero General Public License v3.0 or later.
 *
 * Aucune donnée reçue du réseau n'est interprétée comme du HTML : textContent et
 * createElement seulement. Les réactions sont des codes, dessinés depuis /img/emotes.
 */

/**
 * LA SALLE : tout ce qui entoure une table et qui ne dépend pas du jeu.
 *
 * Identité, choix du mode (solo, en ligne, entre amis), file d'attente, table privée,
 * niveau des bots, nombre de joueurs, règles, menu, réactions, fin de manche, reprise
 * après coupure. Un jeu n'écrit que le rendu de sa table et de son bilan ; le parcours
 * est le même pour tous les jeux, et une correction ici vaut pour tous.
 */

import { $, h, img, show, hide, fill, toast, onAction, openDialog, closeDialog, dernierPliMs } from './ui.ts';
import { loadLocale, t, has } from './i18n.ts';
import { basculerTheme, currentTheme } from './theme.ts';
import { identity } from './profile.ts';
import { avatarSrc } from './avatars.ts';
import { connectGame, saveSeat, loadSeat, type GameSocket } from './net.ts';
import { enregistrerAgent, EVENEMENT_NOUVELLE_VERSION } from './installer.ts';
import type { SeatView, PublicSeat } from '@jdc/core/table.ts';
import type { RoundEndPayload } from '@jdc/core/protocol.ts';

export const EMOJIS = ['sourire', 'rire', 'clin-oeil', 'etonne', 'triste', 'reflechit', 'applaudit', 'pouce', 'coeur', 'bravo', 'dodo', 'grimace'] as const;

export interface SalleContext<V> {
  readonly mySeat: () => number;
  readonly tableId: () => string | null;
  readonly view: () => SeatView<V> | null;
  /** Envoie un coup par sa clé (celle donnée dans `legal`). */
  readonly move: (key: string) => void;
  /** Nom d'un siège, avec « (vous) » pour le sien. */
  readonly seatName: (s: PublicSeat, idx: number) => string;
  /** Remplit l'étiquette standard d'un siège (avatar, nom, score, bot, en attente), en gardant les bulles. */
  readonly seatLabel: (label: HTMLElement, s: PublicSeat, idx: number, score: number, extra: string, options?: { dealer?: boolean }) => void;
  /**
   * Pose (ou retire) l'annonce d'un siège : une bulle qui reste, à côté du joueur, le temps
   * des enchères — « Passe », « Garde », « Je prends ♠ ». C'est la lecture d'une vraie table :
   * on voit qui a dit quoi sans relire une ligne de texte.
   */
  readonly seatAnnounce: (label: HTMLElement, texte: string | null) => void;
}

/** Un pli à revoir : qui a posé quoi, dans l'ordre, et qui l'emporte. */
export interface PliARevoir {
  readonly cartes: readonly { readonly seat: number; readonly el: HTMLElement }[];
  readonly gagnant: number;
}

export interface SalleJeu<V> {
  readonly id: string;
  readonly phrases: readonly string[];
  readonly seatCounts: readonly number[];
  /** Variantes proposées à l'hôte, une case à cocher chacune (textes : `games.<id>.variants.<code>`). */
  readonly variants?: readonly string[];
  /** Zone d'écran (élément `.siege`) qui porte ce siège, pour les bulles de réaction. */
  zoneForSeat(seat: number): HTMLElement | null;
  renderTable(view: SeatView<V>, ctx: SalleContext<V>): void;
  /**
   * Remplit le conteneur du bilan ; le titre et les boutons sont communs. Peut renvoyer
   * un sous-titre propre au jeu (sinon « manche remportée par … »).
   */
  renderRoundEnd(data: RoundEndPayload, container: HTMLElement, ctx: SalleContext<V>): string | void;
  /**
   * Le jeu se joue en plis : à la dernière carte, le bilan attend le temps de voir le dernier
   * pli au centre (sans cela, il s'ouvre par-dessus et la dernière carte n'est jamais vue).
   */
  readonly pauseAvantBilan?: boolean;
  /**
   * Les plis à revoir (facultatif, pour un jeu de levées) : tous une fois la donne finie, dans
   * l'onglet « Plis » du bilan ; le dernier seulement en cours de donne, depuis le menu.
   */
  plis?(view: SeatView<V>): readonly PliARevoir[];
  /** Ce qui était caché et qu'on retourne à la fin (l'écart, le chien), sous les plis. */
  pileFinale?(view: SeatView<V>): { readonly titre: string; readonly cartes: readonly HTMLElement[] } | null;
  /** Boîtes de dialogue propres au jeu, fermées quand la partie est interrompue. */
  readonly dialogs?: readonly string[];
  /** Clé i18n du bandeau quand le socle joue un coup forcé pour la personne. */
  readonly forcedKey?: string;
}

const LOBBY_SECTIONS = ['modes', 'file', 'privee-choix', 'privee-attente'] as const;
type LobbySection = (typeof LOBBY_SECTIONS)[number];

/** Construit le lobby commun dans `#lobby`. Le HTML du jeu n'a qu'à poser la section vide. */
function buildLobby(jeu: SalleJeu<unknown>): void {
  const lobby = $('lobby');
  lobby.textContent = '';

  const back = h('a', 'retour-jeux', `← ${t('lobby.all_games')}`);
  back.href = '/';
  lobby.append(back);
  const titre = h('h1', '', t(`games.${jeu.id}.name`));
  const beta = h('span', 'beta', t('site.beta'));
  beta.title = t('site.beta_hint');
  titre.append(document.createTextNode(' '), beta);
  lobby.append(titre);
  if (has(`games.${jeu.id}.blurb`)) lobby.append(h('p', '', t(`games.${jeu.id}.blurb`)));
  const ident = h('p', 'lobby-identite');
  ident.id = 'lobby-identite';
  lobby.append(ident);

  const modes = h('div', 'modes');
  modes.id = 'modes';
  for (const [action, key] of [['solo', 'solo'], ['online', 'online'], ['private', 'private']] as const) {
    const b = h('button', 'mode');
    b.type = 'button';
    b.dataset['action'] = action;
    b.append(h('b', '', t(`lobby.${key}`)), h('span', '', t(`lobby.${key}_hint`)));
    modes.append(b);
  }
  lobby.append(modes);

  const options = h('div', 'options');
  options.id = 'options';
  if (jeu.seatCounts.length > 1) {
    const ligne = h('div', 'ligne');
    const lab = h('label', '', t('lobby.seats'));
    lab.htmlFor = 'sieges';
    const sel = h('select', 'champ');
    sel.id = 'sieges';
    for (const n of jeu.seatCounts) {
      const o = h('option', '', t('lobby.seats_n', { n }));
      o.value = String(n);
      sel.append(o);
    }
    ligne.append(lab, sel);
    options.append(ligne);
  }
  const niveau = h('div', 'ligne');
  const labN = h('label', '', t('lobby.level'));
  labN.htmlFor = 'niveau';
  const selN = h('select', 'champ');
  selN.id = 'niveau';
  for (const [v, key] of [['normal', 'level_normal'], ['facile', 'level_facile']] as const) {
    const o = h('option', '', t(`lobby.${key}`));
    o.value = v;
    selN.append(o);
  }
  niveau.append(labN, selN);
  options.append(niveau);
  for (const code of jeu.variants ?? []) {
    const lab = h('label', 'variante');
    const coche = h('input');
    coche.type = 'checkbox';
    coche.dataset['variante'] = code;
    const txt = h('span');
    txt.append(h('b', '', t(`games.${jeu.id}.variants.${code}.name`)), h('small', '', t(`games.${jeu.id}.variants.${code}.hint`)));
    lab.append(coche, txt);
    options.append(lab);
  }
  const regles = h('button', 'btn btn-craie', t('lobby.rules'));
  regles.type = 'button';
  regles.dataset['action'] = 'rules';
  options.append(regles);
  lobby.append(options);

  // File d'attente publique.
  const file = h('div');
  file.id = 'file';
  file.hidden = true;
  file.append(h('h2', '', t('lobby.searching')));
  const compte = h('div', 'compte', '60');
  compte.id = 'compte';
  file.append(compte, h('p', '', t('lobby.waiting')));
  const fileListe = h('ul', 'sans attente-liste');
  fileListe.id = 'file-liste';
  file.append(fileListe);
  file.append(boutons([['force-start', 'lobby.start_now', 'laiton'], ['leave-queue', 'lobby.leave_queue', 'craie']]));
  lobby.append(file);

  // Table privée : créer ou rejoindre.
  const choix = h('div');
  choix.id = 'privee-choix';
  choix.hidden = true;
  choix.append(boutons([['create-private', 'lobby.create_private', 'laiton']]), h('p'));
  const labC = h('label', '', t('lobby.code_label'));
  labC.htmlFor = 'code';
  choix.append(labC);
  const ligneCode = h('div', 'ligne');
  const code = h('input', 'champ code');
  code.id = 'code';
  code.type = 'text';
  code.maxLength = 7;
  code.autocomplete = 'off';
  code.spellcheck = false;
  code.setAttribute('autocapitalize', 'characters');
  const join = h('button', 'btn btn-craie', t('lobby.join_private'));
  join.type = 'button';
  join.dataset['action'] = 'join-private';
  ligneCode.append(code, join);
  choix.append(ligneCode);
  const hint = h('p');
  hint.append(h('small', '', t('lobby.code_hint')));
  choix.append(hint, boutons([['back-modes', 'site.cancel', 'craie']]));
  lobby.append(choix);

  // Table privée : en attente des amis.
  const attente = h('div');
  attente.id = 'privee-attente';
  attente.hidden = true;
  attente.append(h('p', '', t('lobby.your_code')));
  const pCode = h('p');
  const partage = h('span', 'code-partage');
  partage.id = 'code-partage';
  pCode.append(partage);
  attente.append(pCode, boutons([['copy-code', 'lobby.copy_code', 'craie']]), h('p', '', t('lobby.waiting')));
  const privListe = h('ul', 'sans attente-liste');
  privListe.id = 'privee-liste';
  attente.append(privListe);
  const conseil = h('p');
  conseil.id = 'privee-conseil';
  attente.append(conseil);
  const b2 = boutons([['start-private', 'lobby.launch', 'laiton'], ['leave-private', 'lobby.leave_private', 'craie']]);
  const lancer = b2.querySelector<HTMLElement>('[data-action="start-private"]');
  if (lancer) {
    lancer.id = 'btn-lancer';
    lancer.hidden = true;
  }
  attente.append(b2);
  lobby.append(attente);
}

function boutons(defs: readonly (readonly [string, string, 'laiton' | 'craie' | 'rouge'])[]): HTMLElement {
  const box = h('div', 'boutons');
  for (const [action, key, style] of defs) {
    const b = h('button', `btn btn-${style}`, t(key));
    b.type = 'button';
    b.dataset['action'] = action;
    box.append(b);
  }
  return box;
}

/**
 * Des onglets, au clavier comme au doigt (flèches gauche et droite entre eux). L'onglet choisi se
 * reconnaît à son fond plein et à son trait, pas à la seule couleur.
 */
function buildOnglets(defs: readonly (readonly [string, string, HTMLElement])[]): HTMLElement {
  const barre = h('div', 'onglets');
  barre.id = 'manche-onglets';
  barre.setAttribute('role', 'tablist');
  for (const [nom, key, panneau] of defs) {
    const b = h('button', 'onglet', t(key));
    b.type = 'button';
    b.id = `onglet-${nom}`;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', panneau.id);
    panneau.setAttribute('role', 'tabpanel');
    panneau.setAttribute('aria-labelledby', b.id);
    b.addEventListener('click', () => choisirOnglet(nom));
    b.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const i = defs.findIndex(([n]) => n === nom) + (e.key === 'ArrowRight' ? 1 : -1);
      const suivant = defs[(i + defs.length) % defs.length];
      if (!suivant) return;
      choisirOnglet(suivant[0]);
      $(`onglet-${suivant[0]}`).focus();
    });
    barre.append(b);
  }
  return barre;
}

function choisirOnglet(nom: string): void {
  for (const b of $('manche-onglets').querySelectorAll<HTMLElement>('[role="tab"]')) {
    const actif = b.id === `onglet-${nom}`;
    b.setAttribute('aria-selected', String(actif));
    b.tabIndex = actif ? 0 : -1;
    (actif ? show : hide)($(b.getAttribute('aria-controls') ?? ''));
  }
}

/** Les boîtes de dialogue communes à tous les jeux : menu, règles, réactions, bilan, information. */
function buildDialogs(jeu: SalleJeu<unknown>): void {
  const dlg = (id: string, ...children: Node[]): HTMLDialogElement => {
    const d = h('dialog');
    d.id = id;
    d.append(...children);
    document.body.append(d);
    return d;
  };
  dlg('dlg-menu', h('h2', '', t('table.menu')), boutons([['close-menu', 'table.resume', 'craie'], ['last-trick', 'table.last_trick', 'craie'], ['scoresheet', 'table.scoresheet', 'craie'], ['rules', 'lobby.rules', 'craie'], ['theme', 'table.theme', 'craie'], ['stop-replay', 'table.stop_replay', 'craie'], ['quit', 'table.quit', 'rouge']]));

  const marque = h('div', 'marque');
  marque.id = 'marque-tableau';
  dlg('dlg-marque', h('h2', '', t('table.scoresheet_title')), marque, boutons([['close-scoresheet', 'site.close', 'craie']]));

  const dernier = h('div', 'plis-revus');
  dernier.id = 'dernier-pli';
  dlg('dlg-dernier-pli', h('h2', '', t('table.last_trick')), dernier, boutons([['close-last-trick', 'site.close', 'craie']]));

  const btnTheme = document.querySelector<HTMLButtonElement>('[data-action="theme"]');
  if (btnTheme) btnTheme.textContent = t(currentTheme() === 'dark' ? 'table.theme_light' : 'table.theme_dark');

  const regles = h('div', 'regles');
  regles.id = 'regles-texte';
  dlg('dlg-regles', h('h2', '', t('lobby.rules_title', { game: t(`games.${jeu.id}.name`) })), regles, boutons([['close-rules', 'site.close', 'craie']]));
  for (let i = 1; i <= 30; i++) {
    const key = `games.${jeu.id}.rules.${i}`;
    if (!has(key)) break;
    regles.append(h('p', '', t(key)));
  }

  const grille = h('div', 'choix-grille');
  grille.id = 'emojis';
  dlg('dlg-emojis', h('h2', '', t('table.emotes')), grille, h('p'), boutons([['close-emotes', 'site.close', 'craie']]));
  const liste = h('div', 'choix-liste');
  liste.id = 'phrases';
  dlg('dlg-phrases', h('h2', '', t('table.phrases')), liste, h('p'), boutons([['close-emotes', 'site.close', 'craie']]));

  const titre = h('h2');
  titre.id = 'manche-titre';
  // La boîte s'ouvre sur son titre : le premier bouton, tout en bas, la faisait défiler d'office.
  titre.tabIndex = -1;
  titre.autofocus = true;
  const sous = h('p');
  sous.id = 'manche-sous';
  const tableau = h('div');
  tableau.id = 'manche-tableau';
  const plis = h('div', 'plis-revus');
  plis.id = 'manche-plis';
  const onglets = buildOnglets([['resultat', 'table.tab_result', tableau], ['plis', 'table.tab_tricks', plis]]);
  const bm = boutons([['next-round', 'table.next_round', 'laiton'], ['restart', 'table.play_again', 'laiton'], ['replay', 'table.replay', 'craie']]);
  (bm.querySelector('[data-action="next-round"]') as HTMLElement).id = 'btn-manche';
  const rejouer = bm.querySelector('[data-action="restart"]') as HTMLElement;
  rejouer.id = 'btn-rejouer';
  rejouer.hidden = true;
  (bm.querySelector('[data-action="replay"]') as HTMLElement).id = 'btn-refaire';
  const home = h('a', 'btn btn-craie', t('site.back_home'));
  home.href = '/';
  bm.append(home);
  dlg('dlg-manche', titre, sous, onglets, tableau, plis, bm);

  const info = h('p');
  info.id = 'info-texte';
  const bi = boutons([['rejoin', 'table.rejoin', 'laiton']]);
  const reprendre = bi.querySelector('[data-action="rejoin"]') as HTMLElement;
  reprendre.id = 'btn-reprendre';
  reprendre.hidden = true;
  const home2 = h('a', 'btn btn-craie', t('site.back_home'));
  home2.href = '/';
  bi.append(home2);
  dlg('dlg-info', info, bi);

  // Rappel discret, tant qu'on rejoue une donne : ce qui se passe ne compte pas.
  const bandeau = h('div', 'rejouee-bandeau', t('table.replay_banner'));
  bandeau.id = 'rejouee-bandeau';
  bandeau.hidden = true;
  document.querySelector('#table .centre')?.prepend(bandeau);
}

export async function demarrerSalle<V>(jeu: SalleJeu<V>): Promise<void> {
  await loadLocale();
  enregistrerAgent();
  buildLobby(jeu as SalleJeu<unknown>);
  buildDialogs(jeu as SalleJeu<unknown>);

  let socket: GameSocket<V>;
  let me: { name: string; avatar: number } = { name: '', avatar: 0 };
  let tableId: string | null = null;
  let mySeat = -1;
  let view: SeatView<V> | null = null;
  const bubbles = new Map<number, ReturnType<typeof setTimeout>>();

  const ctx: SalleContext<V> = {
    mySeat: () => mySeat,
    tableId: () => tableId,
    view: () => view,
    move: (key) => {
      if (tableId) socket.emit('move', { tableId, key });
    },
    seatName: (s, idx) => (idx === mySeat ? `${s.name} (${t('table.you').toLowerCase()})` : s.name),
    seatLabel: (label, s, idx, score, extra, options) => {
      const bulles = [...label.querySelectorAll('.bulle')];
      label.textContent = '';
      label.append(img(avatarSrc(s.avatar), '', 'avatar'));
      label.append(h('span', 'nom', ctx.seatName(s, idx)));
      if (options?.dealer) {
        // Le jeton du donneur, comme à la table : posé sur l'avatar, il reste visible même
        // quand la place manque pour écrire le nom.
        const jeton = h('span', 'jeton-donneur', 'D');
        jeton.title = t('table.dealer_title');
        jeton.setAttribute('aria-label', t('table.dealer_title'));
        label.append(jeton);
      }
      // Chaque morceau d'information est insécable : quand la place manque, l'étiquette va à
      // la ligne entre deux morceaux (« 13 cartes » reste d'un seul tenant), sans déborder.
      const infos = h('span', 'infos');
      infos.append(h('span', 'pts', t('table.score', { n: score })));
      for (const bout of extra ? extra.split(' · ') : []) infos.append(document.createTextNode(' · '), h('span', 'bout', bout));
      if (s.awaiting || s.isBot) {
        const etat = h('span', 'etat-groupe');
        etat.append(document.createTextNode(' · '), h('span', 'etat', t(s.awaiting ? 'table.awaiting' : 'table.bot')));
        infos.append(etat);
      }
      label.append(infos);
      label.append(...bulles);
    },
    seatAnnounce: (label, texte) => {
      const ancienne = label.querySelector('.bulle.annonce');
      if (texte === null) {
        ancienne?.remove();
        return;
      }
      if (ancienne) {
        ancienne.textContent = texte;
        return;
      }
      label.append(h('div', 'bulle annonce', texte));
    },
  };

  const showLobbySection = (id: LobbySection): void => {
    for (const x of LOBBY_SECTIONS) (x === id ? show : hide)($(x));
    (id === 'modes' ? show : hide)($('options'));
  };

  const renderQueue = (list: HTMLElement, players: { name: string; avatar: number }[]): void => {
    list.textContent = '';
    for (const p of players) {
      const li = h('li');
      li.append(img(avatarSrc(p.avatar), '', 'avatar'), document.createTextNode(p.name));
      list.append(li);
    }
  };

  const render = (): void => {
    if (!view) return;
    hide($('lobby'));
    show($('table'));
    document.body.classList.toggle('donne-rejouee', view.replay);
    ($('rejouee-bandeau') as HTMLElement).hidden = !view.replay;
    jeu.renderTable(view, ctx);
  };

  /** Un texte de la table, que le jeu peut remplacer (au tarot, on dit « donne », pas « manche »). */
  const tg = (key: string, params: Record<string, string | number> = {}): string =>
    (has(`games.${jeu.id}.ui.${key}`) ? t(`games.${jeu.id}.ui.${key}`, params) : t(`table.${key}`, params));

  /** Remplit `box` avec des plis : un titre (numéro, vainqueur), puis la carte de chacun. */
  const renderPlis = (box: HTMLElement, v: SeatView<V>, plis: readonly PliARevoir[], premier: number): void => {
    box.textContent = '';
    const liste = h('ol', 'sans');
    plis.forEach((p, i) => {
      const li = h('li', 'pli-revu');
      li.append(h('b', 'pli-titre', t('table.trick_won', { n: premier + i, name: v.seats[p.gagnant]?.name ?? '' })));
      const rangee = h('div', 'pli-cartes');
      for (const c of p.cartes) {
        const cellule = h('div', `pli-case${c.seat === p.gagnant ? ' remporte' : ''}`);
        cellule.append(h('span', 'pli-nom', v.seats[c.seat]?.name ?? ''), c.el);
        rangee.append(cellule);
      }
      li.append(rangee);
      liste.append(li);
    });
    box.append(liste);
  };

  const renderRoundEnd = (data: RoundEndPayload): void => {
    $('manche-titre').textContent = data.replay ? tg('replay_end') : data.matchOver ? t('table.match_end') : tg('round_end');
    const winnerName = data.summary.roundWinner !== null ? data.seats[data.summary.roundWinner]?.name ?? '' : '';
    const box = $('manche-tableau');
    box.textContent = '';
    const custom = jeu.renderRoundEnd(data, box, ctx);
    $('manche-sous').textContent = data.matchOver && data.winner !== null
      // Plusieurs vainqueurs : des partenaires (belote), ou une égalité en tête (tarot). Le
      // sous-titre propre au jeu, qui parle de la donne, céderait ici la place qui revient à la partie.
      ? (data.winners.length > 1 ? t('table.match_winners', { names: data.winners.map((w) => data.seats[w]?.name ?? '').join(' & ') }) : t('table.match_winner', { name: data.seats[data.winner]?.name ?? '' }))
      : custom ?? (winnerName ? tg('round_won_by', { name: winnerName }) : tg('round_no_winner'));
    if (data.replay) {
      const signe = (n: number): string => `${n > 0 ? '+' : ''}${n}`;
      $('manche-sous').textContent = t('table.replay_compare', {
        avant: signe(data.replay.firstPoints[mySeat] ?? 0),
        apres: signe(data.summary.perSeat[mySeat]?.roundPoints ?? 0),
      });
    }
    // L'onglet des plis : la vue de fin de donne, arrivée juste avant, les contient tous.
    const plis = view && jeu.plis ? jeu.plis(view) : [];
    (plis.length ? show : hide)($('manche-onglets'));
    if (view && plis.length) {
      const boite = $('manche-plis');
      renderPlis(boite, view, plis, 1);
      const pile = jeu.pileFinale?.(view);
      if (pile) {
        const rangee = h('div', 'pli-cartes');
        rangee.append(...pile.cartes);
        boite.append(h('b', 'pli-titre', pile.titre), rangee);
      }
    }
    choisirOnglet('resultat');
    // Après une donne rejouée, la partie peut déjà être finie : la vue le dit, pas l'annonce.
    const finie = data.replay ? view?.phase === 'matchEnd' : data.matchOver;
    $('btn-manche').textContent = tg('next_round');
    (finie ? hide : show)($('btn-manche'));
    (finie ? show : hide)($('btn-rejouer'));
    $('btn-refaire').textContent = tg('replay');
    (view?.canReplay ? show : hide)($('btn-refaire'));
    if (!jeu.pauseAvantBilan) {
      openDialog('dlg-manche');
      return;
    }
    // La table a pu bouger pendant la pause (retour à l'accueil, partie interrompue) : on ne
    // rouvre le bilan que si la manche est toujours finie.
    setTimeout(() => {
      const phase = ctx.view()?.phase;
      if (phase === undefined || phase === 'roundEnd' || phase === 'matchEnd') openDialog('dlg-manche');
    }, dernierPliMs());
  };

  /**
   * La feuille de marque, commune à tous les jeux : une ligne par manche finie (avec le mot du
   * jeu : contrat, atout…), les points de chacun, et les totaux. Les noms des sièges remplacent
   * les jetons « {n} » de la ligne, qui vient des règles et ne connaît pas les noms.
   */
  const renderScoresheet = (): void => {
    const box = $('marque-tableau');
    box.textContent = '';
    if (!view) return;
    const seats = view.seats;
    const names = (txt: string): string => txt.replace(/\{(\d+)\}/g, (_m, n: string) => seats[Number(n)]?.name ?? '');
    if (view.rounds.length === 0) {
      box.append(h('p', '', t('table.scoresheet_empty')));
      return;
    }
    const table = h('table', 'tableau marque-grille');
    const head = h('tr');
    head.append(h('th', '', tg('scoresheet_round')));
    seats.forEach((s) => {
      const th = h('th');
      th.append(img(avatarSrc(s.avatar), '', 'avatar'), h('span', 'nom-court', s.name));
      head.append(th);
    });
    table.append(head);
    for (const r of view.rounds) {
      const row = h('tr');
      const first = h('td', 'manche-nom');
      first.append(h('b', '', String(r.round)));
      if (r.label) first.append(h('span', 'libelle', names(r.label)));
      row.append(first);
      r.points.forEach((p, i) => {
        const td = h('td', p > 0 ? 'gagne' : p < 0 ? 'perdu' : '', `${p > 0 ? '+' : ''}${p}`);
        if (r.winner === i) td.classList.add('gagnant');
        row.append(td);
      });
      table.append(row);
    }
    const last = view.rounds[view.rounds.length - 1];
    const tot = h('tr', 'totaux');
    tot.append(h('td', '', t('table.scoresheet_total')));
    (last?.totals ?? []).forEach((v) => tot.append(h('td', '', String(v))));
    table.append(tot);
    box.append(table);
  };

  const showBubble = (seat: number, node: Node): void => {
    const zone = jeu.zoneForSeat(seat);
    const label = zone?.querySelector<HTMLElement>('.etiquette');
    if (!label) return;
    label.querySelector('.bulle:not(.annonce)')?.remove();
    const b = h('div', 'bulle');
    b.append(node);
    label.append(b);
    const old = bubbles.get(seat);
    if (old) clearTimeout(old);
    bubbles.set(seat, setTimeout(() => b.remove(), 3500));
  };

  const info = (text: string, canRejoin: boolean): void => {
    $('info-texte').textContent = text;
    (canRejoin ? show : hide)($('btn-reprendre'));
    for (const id of ['dlg-manche', 'dlg-emojis', 'dlg-phrases', 'dlg-menu', 'dlg-regles', 'dlg-marque', 'dlg-dernier-pli', ...(jeu.dialogs ?? [])]) closeDialog(id);
    openDialog('dlg-info');
  };

  // Une nouvelle version du site a pris la main pendant la partie : on l'applique au
  // premier moment calme (manche suivante, retour au lobby), le siège est repris ensuite.
  let nouvelleVersion = false;
  window.addEventListener(EVENEMENT_NOUVELLE_VERSION, () => {
    nouvelleVersion = true;
    toast(t('site.new_version'), 'info');
  });

  const backToLobby = (): void => {
    if (nouvelleVersion) {
      location.reload();
      return;
    }
    tableId = null;
    mySeat = -1;
    view = null;
    saveSeat(null);
    hide($('table'));
    show($('lobby'));
    showLobbySection('modes');
  };

  const id = await identity();
  me = { name: id.name || t('site.guest'), avatar: id.avatar };
  fill($('lobby-identite'), img(avatarSrc(me.avatar), '', 'avatar'), ` ${me.name}`);

  const emojis = $('emojis');
  for (const code of EMOJIS) {
    const b = h('button');
    b.type = 'button';
    b.setAttribute('aria-label', t(`emotes.${code}`));
    b.append(img(`/img/emotes/${code}.svg`, ''));
    b.addEventListener('click', () => {
      if (tableId) socket.emit('emote', { tableId, kind: 'emoji', code });
      closeDialog('dlg-emojis');
    });
    emojis.append(b);
  }
  const phrases = $('phrases');
  for (const code of jeu.phrases) {
    const b = h('button', '', t(`phrases.${jeu.id}.${code}`));
    b.type = 'button';
    b.addEventListener('click', () => {
      if (tableId) socket.emit('emote', { tableId, kind: 'phrase', code });
      closeDialog('dlg-phrases');
    });
    phrases.append(b);
  }

  socket = await connectGame<V>(jeu.id, id.token);
  const ident = (): { name: string; avatar: number } => ({ name: me.name, avatar: me.avatar });
  const seatsChoice = (): number | undefined => {
    const sel = document.getElementById('sieges') as HTMLSelectElement | null;
    return sel ? Number(sel.value) : undefined;
  };

  const variantsChoice = (): { variants?: string[] } => {
    const codes = [...document.querySelectorAll<HTMLInputElement>('[data-variante]:checked')].map((c) => c.dataset['variante'] ?? '');
    return codes.length ? { variants: codes } : {};
  };

  socket.on('connect_error', () => toast(t('site.offline'), 'erreur'));
  socket.on('serverBusy', () => {
    toast(t('site.busy'), 'erreur');
    showLobbySection('modes');
  });
  socket.on('error', (e) => {
    const key = e.code === 'code-invalide' ? 'lobby.code_invalid' : e.code === 'table-introuvable' ? 'lobby.table_not_found' : 'table.rejoin_failed';
    toast(t(key), 'erreur');
    if (e.code === 'reprise-impossible') backToLobby();
  });
  socket.on('queueStatus', (d) => {
    showLobbySection('file');
    $('compte').textContent = String(d.countdown);
    renderQueue($('file-liste'), d.players);
  });
  socket.on('privateStatus', (d) => {
    showLobbySection('privee-attente');
    $('code-partage').textContent = d.code;
    renderQueue($('privee-liste'), d.players);
    // Les invités doivent savoir à quelle règle ils vont jouer avant que l'hôte lance.
    const regles = d.variants.map((v) => t(`games.${jeu.id}.variants.${v}.name`)).join(', ');
    $('privee-conseil').textContent = `${regles ? `${regles}. ` : ''}${d.isHost ? t('lobby.host_hint') : t('lobby.guest_hint')}`;
    (d.isHost ? show : hide)($('btn-lancer'));
  });
  socket.on('privateDissolved', () => {
    toast(t('lobby.dissolved'), 'info');
    showLobbySection('modes');
  });
  socket.on('seat', (d) => {
    tableId = d.tableId;
    mySeat = d.seat;
    if (d.rejoinKey) saveSeat({ gameId: jeu.id, tableId: d.tableId, rejoinKey: d.rejoinKey });
    closeDialog('dlg-info');
  });
  socket.on('tableStarted', () => closeDialog('dlg-manche'));
  socket.on('state', (v) => {
    // Une manche commence (un autre joueur de la table a demandé la suivante) : le bilan de
    // la précédente, encore ouvert ici, se referme, sinon il masquerait la nouvelle donne et
    // le joueur risquerait d'être remplacé pour inactivité en le lisant.
    const debutManche = v.phase === 'playing' && view !== null && view.phase !== 'playing';
    view = v;
    mySeat = v.seat;
    tableId = v.tableId;
    if (debutManche) {
      closeDialog('dlg-manche');
      if (nouvelleVersion) {
        location.reload(); // la reprise rend le siège, avec la vue à jour
        return;
      }
    }
    render();
  });
  socket.on('seats', (d) => {
    if (view && d.tableId === view.tableId) {
      view = { ...view, seats: d.seats };
      render();
    }
  });
  socket.on('roundEnd', renderRoundEnd);
  socket.on('forced', () => {
    if (jeu.forcedKey) $('statut').textContent = t(jeu.forcedKey);
  });
  socket.on('emote', (d) => {
    if (d.kind === 'emoji') showBubble(d.seat, img(`/img/emotes/${d.code}.svg`, t(`emotes.${d.code}`)));
    else showBubble(d.seat, document.createTextNode(has(`phrases.${jeu.id}.${d.code}`) ? t(`phrases.${jeu.id}.${d.code}`) : d.code));
  });
  socket.on('afk', () => info(t('table.afk'), true));
  socket.on('tableClosed', (d) => {
    if (d.tableId !== tableId) return;
    saveSeat(null);
    info(t('table.closed'), false);
  });
  socket.on('seatTaken', (d) => {
    if (d.tableId !== tableId) return;
    saveSeat(null);
    tableId = null;
    info(t('table.seat_taken'), false);
  });
  socket.on('achievements', (d) => {
    for (const code of d.codes) toast(t('achievements.unlocked', { name: t(`achievements.${code}.name`) }), 'succes');
  });

  // Reprise du siège à chaque connexion : après un rechargement de la page, mais aussi après
  // une coupure (réseau qui change, téléphone en veille), quand Socket.io se reconnecte de
  // lui-même avec un nouvel identifiant que le serveur ne relie à aucun siège.
  socket.on('connect', () => {
    const saved = loadSeat(jeu.id);
    if (saved) socket.emit('rejoin', { tableId: saved.tableId, rejoinKey: saved.rejoinKey });
  });
  // Le serveur oublie la file d'attente et la table privée d'une connexion perdue : plutôt
  // qu'un compte à rebours figé, on revient au choix du mode.
  socket.on('disconnect', () => {
    if (!tableId) showLobbySection('modes');
  });

  onAction({
    'solo': () => {
      const level = $<HTMLSelectElement>('niveau').value === 'facile' ? 'facile' : 'normal';
      const seats = seatsChoice();
      socket.emit('solo', { ...ident(), level, ...(seats ? { seats } : {}), ...variantsChoice() });
    },
    'online': () => {
      showLobbySection('file');
      $('file-liste').textContent = '';
      socket.emit('joinQueue', ident());
    },
    'private': () => showLobbySection('privee-choix'),
    'back-modes': () => showLobbySection('modes'),
    'force-start': () => socket.emit('forceStart'),
    'leave-queue': () => {
      socket.emit('leaveQueue');
      showLobbySection('modes');
    },
    'create-private': () => {
      const seats = seatsChoice();
      socket.emit('createPrivate', { ...ident(), ...(seats ? { seats } : {}), ...variantsChoice() });
    },
    'join-private': () => socket.emit('joinPrivate', { ...ident(), code: $<HTMLInputElement>('code').value.trim().toUpperCase() }),
    'copy-code': () => {
      navigator.clipboard?.writeText($('code-partage').textContent ?? '').then(() => toast(t('site.copied'), 'succes'), () => undefined);
    },
    'start-private': () => socket.emit('startPrivate'),
    'leave-private': () => {
      socket.emit('leavePrivate');
      showLobbySection('modes');
    },
    'rules': () => {
      closeDialog('dlg-menu');
      openDialog('dlg-regles');
    },
    'scoresheet': () => {
      closeDialog('dlg-menu');
      renderScoresheet();
      openDialog('dlg-marque');
    },
    'close-scoresheet': () => closeDialog('dlg-marque'),
    'theme': () => {
      const suivant = basculerTheme();
      const b = document.querySelector<HTMLButtonElement>('[data-action="theme"]');
      if (b) b.textContent = t(suivant === 'dark' ? 'table.theme_light' : 'table.theme_dark');
    },
    'close-rules': () => closeDialog('dlg-regles'),
    'menu': () => {
      const enJeu = view?.phase === 'playing';
      (enJeu && view && jeu.plis?.(view).length ? show : hide)(document.querySelector('[data-action="last-trick"]') as HTMLElement);
      (enJeu && view?.replay ? show : hide)(document.querySelector('[data-action="stop-replay"]') as HTMLElement);
      openDialog('dlg-menu');
    },
    'last-trick': () => {
      closeDialog('dlg-menu');
      const plis = view ? jeu.plis?.(view) ?? [] : [];
      const dernier = plis[plis.length - 1];
      if (!view || !dernier) return;
      const numero = (view.game as { tricksPlayed?: number }).tricksPlayed ?? plis.length;
      renderPlis($('dernier-pli'), view, [dernier], numero);
      openDialog('dlg-dernier-pli');
    },
    'close-last-trick': () => closeDialog('dlg-dernier-pli'),
    'replay': () => {
      closeDialog('dlg-manche');
      if (tableId) socket.emit('replay', { tableId });
    },
    'stop-replay': () => {
      closeDialog('dlg-menu');
      if (tableId) socket.emit('stopReplay', { tableId });
    },
    'close-menu': () => closeDialog('dlg-menu'),
    'quit': () => {
      if (!tableId || !confirm(t('table.quit_confirm'))) return;
      socket.emit('quit', { tableId });
      closeDialog('dlg-menu');
      backToLobby();
    },
    'open-emojis': () => openDialog('dlg-emojis'),
    'open-phrases': () => openDialog('dlg-phrases'),
    'close-emotes': () => {
      closeDialog('dlg-emojis');
      closeDialog('dlg-phrases');
    },
    'next-round': () => {
      closeDialog('dlg-manche');
      if (tableId) socket.emit('nextRound', { tableId });
      if (nouvelleVersion) location.reload(); // la reprise rend le siège, avec la vue à jour
    },
    'restart': () => {
      closeDialog('dlg-manche');
      if (tableId) socket.emit('restart', { tableId });
      if (nouvelleVersion) location.reload();
    },
    'rejoin': () => {
      const s = loadSeat(jeu.id);
      if (s) socket.emit('rejoin', { tableId: s.tableId, rejoinKey: s.rejoinKey });
      closeDialog('dlg-info');
    },
  });
}
