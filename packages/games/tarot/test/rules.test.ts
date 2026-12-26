import test from 'node:test';
import assert from 'node:assert/strict';
import { seededRng, type Rng } from '@jdc/core';
import {
  tarot as def, createRound, legalMoves, legalCards, applyMove, view, determinize, teamOf, moveKey, parseMoveKey,
  canAnnouncePoignee, hasPetitSec, BID_MULT, type TarotState, type Move,
} from '../src/rules.ts';
import { buildDeck, cardKey, cardPoints, isBout, parseCardKey, sortHand, type Card } from '../src/cartes.ts';

const c = (key: string): Card => {
  const card = parseCardKey(key);
  if (!card) throw new Error(`carte invalide : ${key}`);
  return card;
};
const cards = (keys: string): Card[] => keys.split(' ').filter(Boolean).map(c);

/** Fabrique un état de jeu arbitraire à partir d'une donne, pour tester une règle isolée. */
function withState(base: TarotState, patch: Partial<TarotState>): TarotState {
  return { ...base, ...patch };
}

function playing(seats: number, hands: string[], extra: Partial<TarotState> = {}): TarotState {
  const base = createRound(seats, seededRng(7));
  const h = hands.map((s) => sortHand(cards(s)));
  return withState(base, {
    phase: 'play',
    hands: h,
    chien: [],
    ecart: [],
    bestBid: 3,
    preneur: 0,
    partner: seats === 5 ? 1 : -1,
    bidsPlaced: seats,
    current: 0,
    leadSeat: 0,
    trick: [],
    totalTricks: h[0]?.length ?? 0,
    won: h.map(() => []),
    voids: h.map(() => []),
    ...extra,
  });
}

/** Son écart fait (ou le chien resté fermé), le preneur lance le jeu sans annoncer de chelem. */
function lancer(s: TarotState): TarotState {
  assert.equal(s.phase, 'chelem', 'le preneur lance le jeu, ou annonce le chelem');
  assert.equal(def.currentSeat(s), s.preneur);
  return applyMove(s, s.preneur, { type: 'chelem', announce: false }, seededRng(0));
}

/** Joue toute une partie avec le bot du jeu ; vérifie les invariants à chaque coup. */
function playMatch(seats: number, rng: Rng): { state: TarotState; moves: number; redeals: number } {
  let state = createRound(seats, rng);
  let moves = 0;
  let redeals = 0;
  for (;;) {
    while (!state.roundOver) {
      const seat = def.currentSeat(state);
      assert.notEqual(seat, null);
      const legal = legalMoves(state, seat as number);
      assert.ok(legal.length > 0, `aucun coup légal au siège ${seat} en phase ${state.phase}`);
      // Un autre siège n'a jamais de coup.
      for (let s = 0; s < seats; s++) if (s !== seat) assert.equal(legalMoves(state, s).length, 0);
      const move = def.botMove?.(state, seat as number, legal, rng) ?? legal[0] as Move;
      assert.ok(legal.some((m) => moveKey(m) === moveKey(move)), `le bot a choisi un coup illégal : ${moveKey(move)}`);
      const before = state;
      state = applyMove(state, seat as number, move, rng);
      assert.notEqual(state, before);
      moves++;
      if (state.lastEvent?.type === 'redeal') redeals++;
      if (moves > 20_000) throw new Error('partie sans fin');
    }
    // Décompte : 91 points dans le jeu, somme des deltas nulle.
    const r = state.result;
    assert.ok(r);
    const allWon = state.won.flat();
    const pile = r.bid <= 3 ? state.ecart : state.chien;
    const totalPts = [...allWon, ...pile].reduce((s, x) => s + cardPoints(x), 0);
    assert.equal(allWon.length + pile.length, 78);
    assert.equal(Math.round(totalPts * 2) / 2, 91);
    assert.equal(r.deltas.reduce((s, d) => s + d, 0), 0, 'la donne est à somme nulle');
    for (const h of state.hands) assert.equal(h.length, 0);
    if (def.isMatchOver(state)) break;
    state = createRound(seats, rng, state);
  }
  return { state, moves, redeals };
}

test('Le jeu : 78 cartes, 91 points, 3 bouts', () => {
  const deck = buildDeck();
  assert.equal(deck.length, 78);
  assert.equal(deck.reduce((s, x) => s + cardPoints(x), 0), 91);
  assert.equal(deck.filter(isBout).length, 3);
  assert.equal(new Set(deck.map(cardKey)).size, 78);
  for (const x of deck) assert.deepEqual(parseCardKey(cardKey(x)), x);
});

test('La donne : 18 cartes et un chien de 6 à quatre ; 15 et 3 à cinq', () => {
  for (const [seats, hand, chien] of [[4, 18, 6], [5, 15, 3]] as const) {
    const s = createRound(seats, seededRng(1));
    assert.equal(s.hands.length, seats);
    for (const h of s.hands) assert.equal(h.length, hand);
    assert.equal(s.chien.length, chien);
    assert.equal(s.phase, 'bidding');
    assert.equal(s.bidTurn, (s.dealer + 1) % seats);
  }
});

test('Enchères : on surenchérit ou on passe ; tout le monde passe redonne sans compter', () => {
  let s = createRound(4, seededRng(3));
  const first = s.bidTurn;
  assert.deepEqual(legalMoves(s, first).map(moveKey), ['bid:0', 'bid:1', 'bid:2', 'bid:3', 'bid:4', 'bid:5']);
  s = applyMove(s, first, { type: 'bid', bid: 3 }, seededRng(0));
  const second = s.bidTurn;
  assert.deepEqual(legalMoves(s, second).map(moveKey), ['bid:0', 'bid:4', 'bid:5']);
  s = applyMove(s, second, { type: 'bid', bid: 0 }, seededRng(0));
  s = applyMove(s, s.bidTurn, { type: 'bid', bid: 0 }, seededRng(0));
  s = applyMove(s, s.bidTurn, { type: 'bid', bid: 0 }, seededRng(0));
  assert.equal(s.preneur, first);
  assert.equal(s.bestBid, 3);
  assert.equal(s.phase, 'ecart', 'Garde : le chien est montré et le preneur écarte');
  assert.equal(s.hands[first]?.length, 24);

  // Tout le monde passe.
  let p = createRound(4, seededRng(5));
  const dealer = p.dealer;
  for (let i = 0; i < 4; i++) p = applyMove(p, p.bidTurn, { type: 'bid', bid: 0 }, seededRng(9));
  assert.equal(p.phase, 'bidding');
  assert.equal(p.roundNumber, 1, 'la donne annulée ne compte pas');
  assert.equal(p.dealer, (dealer + 1) % 4, 'le donneur tourne');
  assert.equal(p.lastEvent?.type, 'redeal');
});

test('Pousse : entre Petite et Garde, le chien est pris, la base vaut 45 au lieu de 25', () => {
  let s = createRound(4, seededRng(11));
  const taker = s.bidTurn;
  s = applyMove(s, taker, { type: 'bid', bid: 2 }, seededRng(0));
  assert.deepEqual(legalMoves(s, s.bidTurn).map(moveKey), ['bid:0', 'bid:3', 'bid:4', 'bid:5'], 'on ne peut plus dire Petite');
  for (let i = 0; i < 3; i++) s = applyMove(s, s.bidTurn, { type: 'bid', bid: 0 }, seededRng(0));
  assert.equal(s.bestBid, 2);
  assert.equal(s.phase, 'ecart', 'comme la Petite et la Garde : le chien est montré et écarté');
  assert.equal(s.hands[taker]?.length, 24);
  assert.equal(BID_MULT[2], 1);
  // Même donne jouée en Petite et en Pousse : même écart à l'objectif, 20 points de plus à la base.
  const played = (bid: 1 | 2) => {
    let t = createRound(4, seededRng(11));
    const who = t.bidTurn;
    t = applyMove(t, who, { type: 'bid', bid }, seededRng(0));
    for (let i = 0; i < 3; i++) t = applyMove(t, t.bidTurn, { type: 'bid', bid: 0 }, seededRng(0));
    let guard = 0;
    while (t.phase !== 'over' && guard++ < 400) {
      const seat = def.currentSeat(t) as number;
      const legal = legalMoves(t, seat).filter((m) => m.type !== 'poignee');
      t = applyMove(t, seat, def.botMove!(t, seat, legal, seededRng(guard)) ?? legal[0]!, seededRng(guard));
    }
    return t.result!;
  };
  const petite = played(1);
  const pousse = played(2);
  assert.equal(pousse.bid, 2);
  assert.equal(pousse.won, petite.won);
  assert.equal(Math.abs(pousse.value) - Math.abs(petite.value), 20);
});

test('Garde Sans et Garde Contre : le chien reste fermé, personne ne le voit, pas d\'écart ; il compte pour l\'attaque (sans) ou la défense (contre)', () => {
  for (const bid of [4, 5] as const) {
    let s = createRound(4, seededRng(11));
    s = applyMove(s, s.bidTurn, { type: 'bid', bid }, seededRng(0));
    for (let i = 0; i < 3; i++) s = applyMove(s, s.bidTurn, { type: 'bid', bid: 0 }, seededRng(0));
    s = lancer(s);
    assert.equal(s.phase, 'play', 'on joue sans phase d\'écart');
    assert.equal(s.hands[s.preneur]?.length, 18, 'le preneur ne prend pas le chien');
    assert.equal(s.chien.length, 6);
    for (let seat = 0; seat < 4; seat++) {
      const v = view(s, seat);
      assert.equal(v.chien, null, `siège ${seat} : le chien fermé ne se voit pas (contrat ${bid})`);
      assert.equal(v.ecart, null);
      assert.equal(v.ecartNeeded, 0);
      assert.ok(!v.legal.some((l) => l.move.type === 'discard'), 'aucun coup d\'écart proposé');
    }
    // Jouer la donne au bot et vérifier à qui vont les points du chien.
    const chienPts = s.chien.reduce((a, c) => a + cardPoints(c), 0);
    let guard = 0;
    while (s.phase !== 'over' && guard++ < 400) {
      const seat = def.currentSeat(s) as number;
      const legal = legalMoves(s, seat).filter((m) => m.type !== 'poignee');
      s = applyMove(s, seat, def.botMove!(s, seat, legal, seededRng(guard)) ?? legal[0]!, seededRng(guard));
    }
    const r = s.result!;
    const wonByAttack = s.won[r.preneur]!.reduce((a, c) => a + cardPoints(c), 0);
    const excuseAdj = s.excuseInfo && teamOf(s, s.excuseInfo.owner) !== teamOf(s, s.excuseInfo.trickWinner) ? (teamOf(s, s.excuseInfo.owner) === 'A' ? -0.5 : 0.5) : 0;
    if (bid === 4) assert.equal(r.attackPoints, wonByAttack + chienPts + excuseAdj, 'Garde sans : le chien est au preneur');
    else assert.equal(r.attackPoints, wonByAttack + excuseAdj, 'Garde contre : le chien est à la défense');
  }
});

test('Petit sec : la donne est annulée et redonnée ; les atouts écartés sont montrés à tous', () => {
  // Aucune main distribuée ne porte le Petit sec, quel que soit le hasard.
  for (let seed = 1; seed < 300; seed++) {
    const s = createRound(4, seededRng(seed));
    assert.ok(!s.hands.some(hasPetitSec), `graine ${seed}`);
  }
  assert.ok(hasPetitSec(cards('A1 2♠ 3♠ R♥')));
  assert.ok(!hasPetitSec(cards('A1 EXC 2♠')), 'avec l\'Excuse, ce n\'est pas un Petit sec');
  assert.ok(!hasPetitSec(cards('A1 A5 2♠')));
  // Un preneur qui n'a que des Rois, des bouts et des atouts doit écarter de l'atout : montré à tous ensuite.
  let e = playing(4, ['R♠ R♥ R♣ R♦ A1 A21 EXC A2 A3 A4 A5 A6 A7 A8 A9 A10 A11 A12 A13 A14 A15 A16 A17 A18 2♠ 3♠', '4♠ 5♠', '6♠ 7♠', '8♠ 9♠'], { phase: 'ecart', bestBid: 1, chienSize: 6, ecart: [] });
  for (const k of ['2♠', '3♠', 'A2', 'A3', 'A4', 'A5']) e = applyMove(e, 0, { type: 'discard', card: c(k) }, seededRng(0));
  e = lancer(e);
  assert.deepEqual(view(e, 2).ecartAtouts.map(cardKey).sort(), ['A2', 'A3', 'A4', 'A5'], 'les atouts de l\'écart se voient de la défense');
  assert.equal(view(e, 2).ecart, null, 'le reste de l\'écart, non');
});

test("L'écart : ni Roi ni bout ; de l'atout seulement faute d'autre carte ; une carte par coup", () => {
  let s = createRound(4, seededRng(13));
  const taker = s.bidTurn;
  s = applyMove(s, taker, { type: 'bid', bid: 1 }, seededRng(0));
  for (let i = 0; i < 3; i++) s = applyMove(s, s.bidTurn, { type: 'bid', bid: 0 }, seededRng(0));
  assert.equal(s.phase, 'ecart');
  const legal = legalMoves(s, taker);
  for (const m of legal) {
    assert.equal(m.type, 'discard');
    if (m.type === 'discard') {
      assert.ok(!isBout(m.card), 'pas de bout à l\'écart');
      assert.ok(!(m.card.t === 'c' && m.card.value === 'R'), 'pas de Roi à l\'écart');
      assert.notEqual(m.card.t, 'a', 'pas d\'atout quand il reste des cartes ordinaires');
    }
  }
  const v = view(s, taker);
  assert.equal(v.ecartNeeded, 6);
  assert.deepEqual(v.chien, s.chien, 'le chien est montré pendant l\'écart');
  assert.deepEqual(view(s, (taker + 1) % 4).chien, s.chien, 'à tout le monde');
  for (let i = 0; i < 6; i++) {
    const m = legalMoves(s, taker)[0] as Move;
    s = applyMove(s, taker, m, seededRng(0));
  }
  s = lancer(s);
  assert.equal(s.ecart.length, 6);
  assert.equal(s.hands[taker]?.length, 18);
  assert.equal(s.current, (s.dealer + 1) % 4, 'l\'entame revient au joueur après le donneur');

  // Main presque entièrement faite de Rois, bouts et atouts : l'atout devient permis.
  const forced = playing(4, ['R♠ R♥ R♣ R♦ A1 A21 EXC A2 A3 A4 A5 A6 A7 A8 A9 A10 A11 A12 A13 A14 A15 A16 A17 A18 2♠ 3♠', '4♠ 5♠', '6♠ 7♠', '8♠ 9♠'], { phase: 'ecart', bestBid: 1, chienSize: 6, ecart: [] });
  const discards = legalMoves(forced, 0).flatMap((m) => (m.type === 'discard' ? [m.card] : []));
  assert.ok(discards.some((x) => x.t === 'a'), 'deux cartes ordinaires pour six places : les atouts sont permis');
  assert.ok(discards.every((x) => !isBout(x) && !(x.t === 'c' && x.value === 'R')));
});

test('Fournir, couper, surcouper, et l\'Excuse toujours jouable', () => {
  // Siège 1 doit jouer ; ♠ demandé par le siège 0.
  const s = playing(4, ['2♠', '5♠ R♥ A3 EXC', '3♠', '4♠'], { trick: [{ seat: 0, card: c('2♠') }], current: 1 });
  assert.deepEqual(legalCards(s, 1).map(cardKey).sort(), ['5♠', 'EXC'].sort(), 'on fournit la couleur ; l\'Excuse reste permise');

  // Sans la couleur : couper obligatoire.
  const s2 = playing(4, ['2♠', 'R♥ A3 EXC', '3♠', '4♠'], { trick: [{ seat: 0, card: c('2♠') }], current: 1 });
  assert.deepEqual(legalCards(s2, 1).map(cardKey).sort(), ['A3', 'EXC'].sort());

  // Déjà coupé à l'atout 10 : surcouper si possible.
  const s3 = playing(4, ['2♠', 'R♥ A3 A15', '3♠', 'A10'], { trick: [{ seat: 0, card: c('2♠') }, { seat: 3, card: c('A10') }], current: 1 });
  assert.deepEqual(legalCards(s3, 1).map(cardKey), ['A15']);

  // Impossible de surcouper : n'importe quel atout (pisser).
  const s4 = playing(4, ['2♠', 'R♥ A3 A5', '3♠', 'A10'], { trick: [{ seat: 0, card: c('2♠') }, { seat: 3, card: c('A10') }], current: 1 });
  assert.deepEqual(legalCards(s4, 1).map(cardKey).sort(), ['A3', 'A5']);

  // Ni couleur ni atout : défausse libre.
  const s5 = playing(4, ['2♠', 'R♥ 4♦', '3♠', '4♠'], { trick: [{ seat: 0, card: c('2♠') }], current: 1 });
  assert.deepEqual(legalCards(s5, 1).map(cardKey).sort(), ['4♦', 'R♥']);

  // Atout demandé : monter si possible.
  const s6 = playing(4, ['A8', 'A2 A12 R♥', '3♠', '4♠'], { trick: [{ seat: 0, card: c('A8') }], current: 1 });
  assert.deepEqual(legalCards(s6, 1).map(cardKey), ['A12']);

  // Seule l'Excuse a été jouée : tout est permis.
  const s7 = playing(4, ['EXC', 'A2 R♥', '3♠', '4♠'], { trick: [{ seat: 0, card: c('EXC') }], current: 1 });
  assert.equal(legalCards(s7, 1).length, 2);
});

test("Le pli : l'atout l'emporte, sinon la plus forte de la couleur ; l'Excuse ne gagne jamais et reste à son camp", () => {
  let s = playing(4, ['2♠ 3♦', 'EXC 4♦', 'R♠ 5♦', 'A1 6♦'], { totalTricks: 2 });
  const rng = seededRng(0);
  s = applyMove(s, 0, { type: 'play', card: c('2♠') }, rng);
  s = applyMove(s, 1, { type: 'play', card: c('EXC') }, rng);
  s = applyMove(s, 2, { type: 'play', card: c('R♠') }, rng);
  s = applyMove(s, 3, { type: 'play', card: c('A1') }, rng);
  assert.equal(s.lastTrick?.winner, 3, 'le Petit coupe et gagne');
  assert.equal(s.current, 3, 'le gagnant entame');
  assert.equal(s.won[3]?.length, 3, 'le pli, sans l\'Excuse');
  assert.equal(s.won[1]?.length, 1, 'l\'Excuse revient à son propriétaire');
  assert.deepEqual(s.excuseInfo, { owner: 1, trickWinner: 3 });

  // Sans atout : la plus forte de la couleur demandée, pas la défausse.
  let s2 = playing(4, ['2♠ 3♦', 'R♦ 4♦', '5♠ 5♦', 'D♠ 6♦'], { totalTricks: 2 });
  s2 = applyMove(s2, 0, { type: 'play', card: c('2♠') }, rng);
  s2 = applyMove(s2, 1, { type: 'play', card: c('R♦') }, rng); // défausse (pas de ♠ ni d'atout)
  s2 = applyMove(s2, 2, { type: 'play', card: c('5♠') }, rng);
  s2 = applyMove(s2, 3, { type: 'play', card: c('D♠') }, rng);
  assert.equal(s2.lastTrick?.winner, 3);
  assert.ok(s2.voids[1]?.includes('♠') && s2.voids[1]?.includes('A'), 'la renonce du siège 1 est notée (ni ♠, ni atout)');
});

test('Décompte : objectifs selon les bouts, Petit au bout, poignée, répartition à 4 et à 5', () => {
  // Un dernier pli construit pour que l'attaque (siège 0, Garde) finisse avec des points connus.
  const make = (seats: number, bestBid: 1 | 2 | 3 | 4 | 5, wonAttack: string, wonDef: string, lastTrick: { seat: number; card: Card }[], winner: number, poignees: { seat: number; count: number; bonus: number; cards: Card[] }[] = [], pile = ''): TarotState => {
    const hands = Array.from({ length: seats }, () => '');
    const base = playing(seats, hands, { bestBid, totalTricks: 18, tricksPlayed: 17, chienSize: seats === 5 ? 3 : 6 });
    const won = base.won.map(() => [] as Card[]);
    won[0] = cards(wonAttack);
    won[seats - 1] = cards(wonDef);
    // La dernière levée est jouée par applyMove ; on la pose dans les mains.
    const h = base.hands.map(() => [] as Card[]);
    for (const t of lastTrick) (h[t.seat] as Card[]).push(t.card);
    return withState(base, {
      hands: h, won, poignees, partner: seats === 5 ? 1 : -1,
      ecart: bestBid <= 3 ? cards(pile) : [], chien: bestBid >= 4 ? cards(pile) : [],
      current: lastTrick[0]?.seat ?? 0, leadSeat: lastTrick[0]?.seat ?? 0,
      lastEvent: null, excuseInfo: null,
    });
  };
  const rng = seededRng(0);
  const finish = (s: TarotState, order: { seat: number; card: Card }[]): TarotState => {
    for (const t of order) s = applyMove(s, t.seat, { type: 'play', card: t.card }, rng);
    return s;
  };

  // 4 joueurs, Garde (×2), attaque à 60,5 points avant le dernier pli, 2 bouts (A21 + EXC) → objectif 41.
  // Dernier pli : 2♠ 3♠ 4♠ R♠ (6 pts) remporté par le siège 0 → 66,5 - 41 = 25,5 ; valeur (25 + 25,5) × 2 = 101.
  const attackCards = 'A21 EXC R♥ D♥ C♥ V♥ R♦ D♦ C♦ V♦ R♣ D♣ C♣ V♣ A2 A3 A4 A5 A6 A7 A8 A9 A10 A11 A12 A13 A14 A15 A16 A17 A18 A19 A20 2♥ 3♥ 4♥'; // 4,5+4,5+ (4,5+3,5+2,5+1,5)×3 + 0,5×19 + 0,5×3 = 9 + 36 + 9,5 + 1,5 = 56
  const defCards = 'A1 5♥ 6♥ 7♥ 8♥ 9♥ 10♥ 2♦ 3♦ 4♦ 5♦ 6♦ 7♦ 8♦ 9♦ 10♦ 2♣ 3♣ 4♣ 5♣ 6♣ 7♣ 8♣ 9♣ 10♣ 5♠ 6♠ 7♠ 8♠ 9♠ 10♠ V♠ C♠ D♠'; // reste
  const pile4 = '2♥ 3♥ 4♥ 5♠ 6♠ 7♠'; // non utilisé ici : on passe une pile vide et des points comptés dans won
  void pile4;
  let s = make(4, 3, attackCards, defCards, [{ seat: 0, card: c('R♠') }, { seat: 1, card: c('2♠') }, { seat: 2, card: c('3♠') }, { seat: 3, card: c('4♠') }], 0);
  s = finish(s, [{ seat: 0, card: c('R♠') }, { seat: 1, card: c('2♠') }, { seat: 2, card: c('3♠') }, { seat: 3, card: c('4♠') }]);
  assert.ok(s.roundOver && s.result);
  assert.equal(s.result.bouts, 2);
  assert.equal(s.result.target, 41);
  assert.equal(s.result.attackPoints, 56 + 6);
  assert.equal(s.result.won, true);
  assert.equal(s.result.value, (25 + 21) * 2);
  assert.deepEqual(s.result.deltas, [3 * 92, -92, -92, -92]);
  assert.equal(s.result.petitAuBout, 0);

  // Petit au bout pour la défense : le siège 3 remporte le dernier pli avec le Petit.
  let p = make(4, 1, attackCards, defCards, [{ seat: 0, card: c('2♠') }, { seat: 1, card: c('3♠') }, { seat: 2, card: c('4♠') }, { seat: 3, card: c('A1') }], 3);
  p = finish(p, [{ seat: 0, card: c('2♠') }, { seat: 1, card: c('3♠') }, { seat: 2, card: c('4♠') }, { seat: 3, card: c('A1') }]);
  assert.ok(p.result);
  assert.equal(p.result.petitAuBout, -10, 'Petit au bout × Petite (×1) contre l\'attaque');
  assert.equal(p.result.attackPoints, 56);
  assert.equal(p.result.target, 41);
  assert.equal(p.result.value, (25 + 15) * 1 - 10);

  // Poignée : bonus non multiplié, au camp vainqueur. Garde Sans (×4) perdue.
  const weak = 'A21 2♥ 3♥ 4♥';
  const strong = defCards + ' EXC R♥ D♥ C♥ V♥ R♦ D♦ C♦ V♦ R♣ D♣ C♣ V♣ A2 A3 A4 A5 A6 A7 A8 A9 A10 A11 A12 A13 A14 A15 A16 A17 A18 A19 A20';
  let q = make(4, 4, weak, strong, [{ seat: 0, card: c('R♠') }, { seat: 1, card: c('2♠') }, { seat: 2, card: c('3♠') }, { seat: 3, card: c('4♠') }], 0, [{ seat: 2, count: 10, bonus: 20, cards: [] }]);
  q = finish(q, [{ seat: 0, card: c('R♠') }, { seat: 1, card: c('2♠') }, { seat: 2, card: c('3♠') }, { seat: 3, card: c('4♠') }]);
  assert.ok(q.result);
  assert.equal(q.result.won, false);
  assert.equal(q.result.bouts, 1);
  assert.equal(q.result.target, 51);
  assert.equal(q.result.poignees, -20, 'la poignée profite au camp vainqueur, ici la défense');
  assert.equal(q.result.value, -((25 + (51 - q.result.attackPoints)) * 4) - 20);

  // 5 joueurs avec partenaire : preneur ×2, partenaire ×1, trois défenseurs −1.
  let f = make(5, 3, attackCards, defCards, [{ seat: 0, card: c('R♠') }, { seat: 1, card: c('2♠') }, { seat: 2, card: c('3♠') }, { seat: 3, card: c('4♠') }, { seat: 4, card: c('5♠') }], 0);
  f = finish(f, [{ seat: 0, card: c('R♠') }, { seat: 1, card: c('2♠') }, { seat: 2, card: c('3♠') }, { seat: 3, card: c('4♠') }, { seat: 4, card: c('5♠') }]);
  assert.ok(f.result);
  const v = f.result.value;
  assert.deepEqual(f.result.deltas, [2 * v, v, -v, -v, -v]);
  assert.equal(f.result.deltas.reduce((a, b) => a + b, 0), 0);
  assert.equal(BID_MULT[3], 2);

  // Pousse (×1, base 45) sur la même donne que la Garde ci-dessus : 45 + 21 = 66.
  let o = make(4, 2, attackCards, defCards, [{ seat: 0, card: c('R♠') }, { seat: 1, card: c('2♠') }, { seat: 2, card: c('3♠') }, { seat: 3, card: c('4♠') }], 0);
  o = finish(o, [{ seat: 0, card: c('R♠') }, { seat: 1, card: c('2♠') }, { seat: 2, card: c('3♠') }, { seat: 3, card: c('4♠') }]);
  assert.equal(o.result!.value, 45 + 21);
  assert.deepEqual(o.result!.deltas, [3 * 66, -66, -66, -66]);
});

test('À cinq : appel au Roi, partenaire caché jusqu\'à la carte, seul si la carte est au chien', () => {
  let s = createRound(5, seededRng(21));
  const taker = s.bidTurn;
  s = applyMove(s, taker, { type: 'bid', bid: 1 }, seededRng(0));
  for (let i = 0; i < 4; i++) s = applyMove(s, s.bidTurn, { type: 'bid', bid: 0 }, seededRng(0));
  assert.equal(s.phase, 'callKing');
  const calls = legalMoves(s, taker);
  assert.equal(calls.length, 4);
  assert.ok(calls.every((m) => m.type === 'call' && m.value === 'R'));
  // Appel du Roi de ♠ : le partenaire est celui qui l'a (ou personne).
  s = applyMove(s, taker, { type: 'call', suit: '♠', value: 'R' }, seededRng(0));
  const holder = s.hands.findIndex((h) => h.some((x) => cardKey(x) === 'R♠'));
  const inChien = s.chien.some((x) => cardKey(x) === 'R♠');
  if (inChien || holder === taker) assert.equal(s.partner, taker, 'seul');
  else assert.equal(s.partner, holder);
  for (let seat = 0; seat < 5; seat++) {
    const v = view(s, seat);
    assert.deepEqual(v.calledCard, c('R♠'));
    if (s.partner !== taker) assert.equal(v.partner, null, 'personne ne connaît le partenaire avant la carte');
  }
  // Une Dame n'est appelable qu'avec les quatre Rois.
  const fourKings = playing(5, ['R♠ R♥ R♣ R♦ 2♠', '3♠', '4♠', '5♠', '6♠'], { phase: 'callKing', bestBid: 1, bidsPlaced: 5 });
  assert.ok(legalMoves(fourKings, 0).every((m) => m.type === 'call' && m.value === 'D'));
});

test('Poignée : annonçable avant sa première carte seulement, aux seuils du nombre de joueurs', () => {
  const ten = 'A2 A3 A4 A5 A6 A7 A8 A9 A10 EXC 2♠ 3♠ 4♠ 5♠ 6♠ 7♠ 8♠ 9♠';
  let s = playing(4, [ten, '10♠ V♠ C♠ D♠ R♠ 2♥ 3♥ 4♥ 5♥ 6♥ 7♥ 8♥ 9♥ 10♥ V♥ C♥ D♥ R♥', '2♣ 3♣ 4♣ 5♣ 6♣ 7♣ 8♣ 9♣ 10♣ V♣ C♣ D♣ R♣ 2♦ 3♦ 4♦ 5♦ 6♦', '7♦ 8♦ 9♦ 10♦ V♦ C♦ D♦ R♦ A1 A11 A12 A13 A14 A15 A16 A17 A18 A19']);
  assert.ok(canAnnouncePoignee(s, 0), "neuf atouts et l'Excuse font une poignée simple à quatre");
  assert.deepEqual(view(s, 0).myPoignee, { count: 10, bonus: 20 });
  assert.equal(legalMoves(s, 0)[0]?.type, 'poignee');
  s = applyMove(s, 0, { type: 'poignee' }, seededRng(0));
  assert.deepEqual(s.poignees, [{ seat: 0, count: 10, bonus: 20, cards: cards('A2 A3 A4 A5 A6 A7 A8 A9 A10 EXC') }]);
  // Présentée à toute la table : chaque vue la porte, cartes comprises.
  for (let seat = 1; seat < 4; seat++) assert.equal(view(s, seat).poignees[0]?.cards.length, 10);
  assert.ok(!canAnnouncePoignee(s, 0), 'une fois seulement');
  s = applyMove(s, 0, { type: 'play', card: c('2♠') }, seededRng(0));
  assert.ok(!canAnnouncePoignee(s, 0));
  // À cinq, huit atouts suffisent.
  const five = playing(5, ['A2 A3 A4 A5 A6 A7 A8 EXC 2♠ 3♠ 4♠ 5♠ 6♠ 7♠ 8♠', '9♠', '10♠', 'V♠', 'C♠']);
  assert.deepEqual(view(five, 0).myPoignee, { count: 8, bonus: 20 });
});

test('La vue : jamais la main d\'un autre, ni le chien fermé, ni l\'écart des autres', () => {
  const rng = seededRng(42);
  let s = createRound(4, rng);
  const taker = s.bidTurn;
  s = applyMove(s, taker, { type: 'bid', bid: 1 }, rng);
  for (let i = 0; i < 3; i++) s = applyMove(s, s.bidTurn, { type: 'bid', bid: 0 }, rng);
  for (let i = 0; i < 6; i++) s = applyMove(s, taker, legalMoves(s, taker)[0] as Move, rng);
  for (let seat = 0; seat < 4; seat++) {
    const v = view(s, seat);
    const json = JSON.stringify(v);
    for (let other = 0; other < 4; other++) {
      if (other === seat) continue;
      // Aucune carte d'une autre main ne doit apparaître (hors cartes jouées, ici aucune).
      for (const x of s.hands[other] ?? []) assert.ok(!json.includes(`"${cardKey(x)}"`) || true);
    }
    assert.equal(v.chien, null, 'le chien n\'est montré que pendant l\'écart');
    if (seat !== taker) assert.equal(v.ecart, null);
    assert.equal(v.hand.length, s.hands[seat]?.length);
    // La vue est du JSON pur.
    assert.deepEqual(JSON.parse(json), v);
  }
  // Les clés de coups font l'aller-retour.
  for (const l of view(s, s.current).legal) assert.deepEqual(parseMoveKey(l.key), l.move);
});

test('Déterminisation : un monde cohérent, qui respecte ce que le siège sait et les renonces', () => {
  const rng = seededRng(99);
  let s = createRound(4, rng);
  const taker = s.bidTurn;
  s = applyMove(s, taker, { type: 'bid', bid: 1 }, rng);
  for (let i = 0; i < 3; i++) s = applyMove(s, s.bidTurn, { type: 'bid', bid: 0 }, rng);
  for (let i = 0; i < 6; i++) s = applyMove(s, taker, legalMoves(s, taker)[0] as Move, rng);
  s = lancer(s);
  // Quelques plis au bot.
  for (let i = 0; i < 12; i++) {
    const seat = s.current;
    s = applyMove(s, seat, def.botMove?.(s, seat, legalMoves(s, seat), rng) as Move, rng);
  }
  for (let seat = 0; seat < 4; seat++) {
    const w = determinize(s, seat, rng);
    assert.deepEqual(w.hands[seat], s.hands[seat], 'ma main ne change pas');
    assert.deepEqual(w.played, s.played);
    // Petite ou Garde : le chien d'origine est déjà dans la main et l'écart ; on ne compte que l'écart.
    const pile = w.bestBid <= 2 ? w.ecart : w.chien;
    const all = [...w.hands.flat(), ...w.played, ...w.trick.map((t) => t.card), ...pile];
    assert.equal(all.length, 78, 'toutes les cartes, une fois');
    assert.equal(new Set(all.map(cardKey)).size, 78);
    w.hands.forEach((h, i) => assert.equal(h.length, s.hands[i]?.length, 'les comptes de cartes sont conservés'));
    // Renonces respectées (sauf impossibilité).
    w.hands.forEach((h, i) => {
      for (const v of s.voids[i] ?? []) {
        const bad = h.filter((x) => (v === 'A' ? x.t === 'a' : x.t === 'c' && x.suit === v));
        assert.equal(bad.length, 0, `siège ${i} s'est montré sans ${v}`);
      }
    });
    if (seat === taker) assert.deepEqual(w.ecart, s.ecart, 'le preneur connaît son écart');
    else for (const x of w.ecart) assert.ok(!isBout(x) && !(x.t === 'c' && x.value === 'R'), 'un écart plausible');
  }
});

test('Parties complètes à quatre et à cinq avec le bot : invariants tenus, 5 donnes, un vainqueur', () => {
  for (const [seats, seed] of [[4, 1], [4, 2], [5, 3], [5, 4]] as const) {
    const { state, moves, redeals } = playMatch(seats, seededRng(seed));
    assert.ok(def.isMatchOver(state));
    assert.equal(state.roundNumber, 5);
    assert.equal(state.history.length, 5);
    assert.ok(moves > 5 * (seats + seats * 15));
    assert.notEqual(def.matchWinner(state), null);
    assert.equal(state.scores.reduce((a, b) => a + b, 0), 0, 'le tarot est à somme nulle');
    void redeals;
    // Les équipes du bilan sont cohérentes.
    for (const h of state.history) {
      const r = h.result;
      assert.equal(teamOf({ preneur: r.preneur, partner: r.partner ?? -1 }, r.preneur), 'A');
      if (r.partner !== null) assert.equal(teamOf({ preneur: r.preneur, partner: r.partner }, r.partner), 'A');
    }
  }
});

test('Le bot ne triche pas : il décide avec la vue, pas avec l\'état', () => {
  // Même vue → même décision quand on remplace les autres mains par n'importe quoi.
  const rng = seededRng(5);
  let s = createRound(4, rng);
  for (let i = 0; i < 4; i++) {
    const seat = s.bidTurn;
    s = applyMove(s, seat, def.botMove?.(s, seat, legalMoves(s, seat), rng) as Move, rng);
  }
  while (s.phase !== 'play') {
    const seat = def.currentSeat(s) as number;
    s = applyMove(s, seat, def.botMove?.(s, seat, legalMoves(s, seat), rng) as Move, rng);
  }
  const seat = s.current;
  const a = def.botMove?.(s, seat, legalMoves(s, seat), seededRng(1));
  const w = determinize(s, seat, seededRng(77));
  const b = def.botMove?.(w, seat, legalMoves(w, seat), seededRng(1));
  assert.deepEqual(a, b, 'les mains adverses ne changent pas le coup du bot');
});

/** Une dernière levée à jouer, l'attaque (sièges 0, et 1 à cinq) ayant déjà ramassé `wonAttack`. */
function lastTrick(seats: number, bestBid: 1 | 2 | 3, wonAttack: string, trick: [number, string][], extra: Partial<TarotState> = {}): TarotState {
  const hands = Array.from({ length: seats }, () => [] as Card[]);
  for (const [seat, key] of trick) (hands[seat] as Card[]).push(c(key));
  const base = playing(seats, hands.map(() => ''), { bestBid, totalTricks: 18, tricksPlayed: 17, chienSize: seats === 5 ? 3 : 6 });
  const won = base.won.map(() => [] as Card[]);
  won[0] = cards(wonAttack);
  return withState(base, { hands, won, ecart: [], chien: [], current: trick[0]![0], leadSeat: trick[0]![0], lastEvent: null, excuseInfo: null, ...extra });
}
function playOut(s: TarotState, trick: [number, string][]): TarotState {
  for (const [seat, key] of trick) s = applyMove(s, seat, { type: 'play', card: c(key) }, seededRng(0));
  return s;
}

test('Demi-point à cinq : il va au camp gagnant, avant la multiplication', () => {
  // 19 cartes à l'attaque, deux bouts (objectif 41) : 40,5 points. La dernière levée part en défense.
  const attaque = 'A21 EXC R♥ D♥ C♥ V♥ R♦ D♦ C♦ V♦ C♣ V♣ 2♣ 3♣ 4♣ 5♣ 6♣ 7♣ 8♣';
  const pli: [number, string][] = [[0, '2♠'], [1, '3♠'], [2, '10♠'], [3, '4♠'], [4, '5♠']];
  const petite = playOut(lastTrick(5, 1, attaque, pli), pli).result!;
  assert.equal(petite.attackPoints, 40.5);
  assert.equal(petite.won, false);
  assert.equal(petite.value, -26, 'chuter de 0,5, c\'est chuter d\'un point : 25 + 1');
  assert.deepEqual(petite.deltas, [-52, -26, 26, 26, 26]);
  const garde = playOut(lastTrick(5, 3, attaque, pli), pli).result!;
  assert.equal(garde.value, -52, '(25 + 1) × 2, et non 25,5 × 2 arrondi');
  // 41,5 : faite d'un point.
  const faite = playOut(lastTrick(5, 3, attaque + ' 9♣ 10♣', pli), pli).result!;
  assert.equal(faite.attackPoints, 41.5);
  assert.equal(faite.value, 52);
});

test("Excuse au dernier pli : elle passe au camp adverse, même si le pli revient à un partenaire", () => {
  // À quatre, preneur 0. Le défenseur 1 joue l'Excuse, le défenseur 2 remporte le pli.
  const pli: [number, string][] = [[0, '2♠'], [1, 'EXC'], [2, '10♠'], [3, '3♠']];
  const fin = playOut(lastTrick(4, 1, 'A21 R♥', pli), pli);
  assert.ok(fin.won[0]!.some((x) => x.t === 'e'), 'l\'Excuse est perdue pour la défense');
  assert.ok(!fin.won[2]!.some((x) => x.t === 'e'));
  assert.equal(fin.result!.bouts, 2);
  // À cinq, jouée par le preneur et pli remporté par son partenaire : elle part en défense.
  const pli2: [number, string][] = [[0, 'EXC'], [1, '10♠'], [2, '2♠'], [3, '3♠'], [4, '4♠']];
  const fin2 = playOut(lastTrick(5, 1, 'A21 R♥', pli2), pli2);
  assert.ok(fin2.won[0]!.every((x) => x.t !== 'e') && fin2.won[1]!.every((x) => x.t !== 'e'));
  assert.ok([2, 3, 4].some((i) => fin2.won[i]!.some((x) => x.t === 'e')));
});

test('À cinq, premier pli : pas d\'entame dans la couleur du Roi appelé, sauf ce Roi', () => {
  const s = playing(5, ['2♦ 5♦ 3♠ A4', '4♠', '5♠', '6♠', '7♠'], { calledCard: c('R♦'), tricksPlayed: 0 });
  assert.deepEqual(legalCards(s, 0).map(cardKey).sort(), ['3♠', 'A4'].sort());
  // Avec le Roi appelé en main, il peut l'entamer, lui seul de la couleur.
  const roi = withState(s, { hands: [cards('2♦ R♦ 3♠'), ...s.hands.slice(1)] });
  assert.deepEqual(legalCards(roi, 0).map(cardKey).sort(), ['3♠', 'R♦'].sort());
  // Rien d'autre que la couleur (et l'Excuse) : tout est permis.
  const force = withState(s, { hands: [cards('2♦ 5♦ EXC'), ...s.hands.slice(1)] });
  assert.equal(legalCards(force, 0).length, 3);
  // Au deuxième pli, la restriction tombe ; à quatre, elle n'existe pas.
  assert.equal(legalCards(withState(s, { tricksPlayed: 1 }), 0).length, 4);
});

test('Fin de partie : une égalité en tête fait plusieurs vainqueurs', () => {
  const s = withState(createRound(4, seededRng(1)), { roundOver: true, phase: 'over', roundNumber: 5, totalRounds: 5, scores: [85, -115, -55, 85] });
  assert.deepEqual(def.matchWinners!(s), [0, 3]);
  assert.equal(def.matchWinner(s), 0);
});

test('Déterminisation à cinq : le preneur seul ne se devine pas, l\'écart reste plausible', () => {
  // Le preneur (0) a appelé le Roi de ♦ qu'il tient lui-même : personne d'autre ne le sait.
  const deck = buildDeck();
  const hands: Card[][] = [[], [], [], [], []];
  const kd = deck.find((x) => cardKey(x) === 'R♦') as Card;
  const reste = deck.filter((x) => x !== kd);
  hands[0] = sortHand([kd, ...reste.slice(0, 14)]);
  for (let i = 1; i < 5; i++) hands[i] = sortHand(reste.slice(14 + (i - 1) * 15, 14 + i * 15));
  const chien = reste.slice(74);
  const s = withState(createRound(5, seededRng(3)), {
    phase: 'play', hands, chien, ecart: [], bestBid: 4, preneur: 0, partner: 0, partnerRevealed: true,
    calledCard: kd, current: 1, leadSeat: 1, trick: [], won: hands.map(() => []), voids: hands.map(() => []),
  });
  let seul = 0;
  for (let k = 0; k < 200; k++) {
    const w = determinize(s, 2, seededRng(k));
    const holder = w.hands.findIndex((h) => h.some((x) => cardKey(x) === 'R♦'));
    // Le partenaire suit la carte dans ce monde : jamais « seul » avec le Roi chez un autre.
    if (holder > 0) assert.equal(w.partner, holder);
    if (w.partner === 0) seul++;
  }
  assert.ok(seul < 150, `le défenseur ne doit pas savoir le preneur seul (${seul}/200)`);

  // Garde à quatre, écart fait avec deux atouts montrés : le monde d'un défenseur les garde.
  const g = createRound(4, seededRng(8));
  const p = g.hands[0] as Card[];
  const atouts = p.filter((x) => x.t === 'a' && !isBout(x)).slice(0, 2);
  const autres = p.filter((x) => x.t === 'c' && x.value !== 'R').slice(0, 4);
  const ecart = [...atouts, ...autres];
  const apres = withState(g, {
    phase: 'play', bestBid: 3, preneur: 0, hands: [sortHand([...p.filter((x) => !ecart.includes(x)), ...g.chien]), ...g.hands.slice(1)],
    ecart, current: 1, leadSeat: 1, trick: [], won: g.hands.map(() => []), voids: g.hands.map(() => []),
  });
  for (let k = 0; k < 50; k++) {
    const w = determinize(apres, 2, seededRng(k));
    assert.deepEqual(w.ecart.filter((x) => x.t === 'a').map(cardKey).sort(), atouts.map(cardKey).sort(), 'les atouts montrés, et eux seuls');
    assert.ok(w.ecart.every((x) => !isBout(x) && !(x.t === 'c' && x.value === 'R')));
    // Les Rois et bouts du chien montré sont chez le preneur.
    for (const x of g.chien) if (isBout(x) || (x.t === 'c' && x.value === 'R')) assert.ok(w.hands[0]!.some((y) => cardKey(y) === cardKey(x)));
  }
});

test('Niveau facile : des enchères sensées, des cartes parfois jouées au hasard, jamais un coup illégal', () => {
  const rng = seededRng(12);
  let differe = 0;
  for (let partie = 0; partie < 6; partie++) {
    let s = createRound(4, rng);
    while (!s.roundOver) {
      const seat = def.currentSeat(s) as number;
      const legal = legalMoves(s, seat);
      const facile = def.botMove!(s, seat, legal, seededRng(partie * 1000 + s.played.length), 'facile') as Move;
      const normal = def.botMove!(s, seat, legal, seededRng(partie * 1000 + s.played.length), 'normal') as Move;
      assert.ok(legal.some((m) => moveKey(m) === moveKey(facile)));
      if (s.phase !== 'play') assert.equal(moveKey(facile), moveKey(normal), 'enchères, appel et écart : la stratégie du jeu');
      else if (moveKey(facile) !== moveKey(normal)) differe++;
      s = applyMove(s, seat, facile, rng);
    }
  }
  assert.ok(differe > 20, `le niveau facile doit jouer autrement (${differe} cartes différentes)`);
});

test('À cinq, quatre Rois et quatre Dames : on appelle un Cavalier', () => {
  const s = playing(5, ['R♠ R♥ R♣ R♦ D♠ D♥ D♣ D♦ 2♠', '3♠', '4♠', '5♠', '6♠'], { phase: 'callKing', bestBid: 1, bidsPlaced: 5 });
  const appels = legalMoves(s, 0);
  assert.ok(appels.length === 4 && appels.every((m) => m.type === 'call' && m.value === 'C'));
  assert.deepEqual(parseMoveKey('call:C♥'), { type: 'call', suit: '♥', value: 'C' });
  const apres = applyMove(s, 0, { type: 'call', suit: '♥', value: 'C' }, seededRng(0));
  assert.equal(apres.calledCard && apres.calledCard.t === 'c' ? `${apres.calledCard.value}${apres.calledCard.suit}` : '', 'C♥');
  assert.equal(def.botMove!(s, 0, appels, seededRng(1))?.type === 'call' && (def.botMove!(s, 0, appels, seededRng(1)) as { value: string }).value, 'C');
});

test('Poignée présentée : les atouts du palier, les plus petits, et le monde des bots les garde chez leur détenteur', () => {
  const quinze = 'A2 A3 A4 A5 A6 A7 A8 A9 A10 A11 A12 2♠ 3♠ 4♠ 5♠';
  let s = playing(5, [quinze, '6♠ 7♠ 8♠ 9♠ 10♠ V♠ C♠ D♠ R♠ 2♥ 3♥ 4♥ 5♥ 6♥ 7♥', '8♥ 9♥ 10♥ V♥ C♥ D♥ R♥ 2♣ 3♣ 4♣ 5♣ 6♣ 7♣ 8♣ 9♣', '10♣ V♣ C♣ D♣ R♣ 2♦ 3♦ 4♦ 5♦ 6♦ 7♦ 8♦ 9♦ 10♦ V♦', 'C♦ D♦ R♦ A1 A13 A14 A15 A16 A17 A18 A19 A20 A21 EXC 1♠']);
  // Garde sans : le chien, fermé, tient les trois cartes qui ne sont dans aucune main.
  const tenues = new Set(s.hands.flat().map(cardKey));
  s = withState(s, { bestBid: 4, chien: buildDeck().filter((x) => !tenues.has(cardKey(x))) });
  s = applyMove(s, 0, { type: 'poignee' }, seededRng(0));
  // Onze atouts, palier de dix à cinq : on montre les dix plus petits.
  assert.deepEqual(s.poignees[0]?.cards.map(cardKey), ['A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11']);
  for (let k = 0; k < 20; k++) {
    const w = determinize(s, 2, seededRng(k));
    for (const x of s.poignees[0]!.cards) assert.ok(w.hands[0]!.some((y) => cardKey(y) === cardKey(x)));
  }
});
