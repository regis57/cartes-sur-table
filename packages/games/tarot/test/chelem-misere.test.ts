import test from 'node:test';
import assert from 'node:assert/strict';
import { Table, seededRng, type Seat } from '@jdc/core';
import {
  tarot as def, createRound, applyMove, legalMoves, view, determinize, miseresOf, announceableMiseres, roundSummary, achievements,
  type TarotState, type Trick,
} from '../src/rules.ts';
import { parseCardKey, sortHand, buildDeck, cardKey, isBout, type Card } from '../src/cartes.ts';

const rng = seededRng(0);
const c = (k: string): Card => parseCardKey(k)!;
const cards = (t: string): Card[] => t.split(' ').filter(Boolean).map(c);

/** `gagnants[i]` a remporté le pli i ; l'avant-dernier peut porter des cartes choisies. */
function plis(gagnants: number[], dernierConnu?: string): Trick[] {
  return gagnants.map((winner, i) => ({ winner, cards: (i === gagnants.length - 1 && dernierConnu ? cards(dernierConnu) : cards('2♠ 3♠ 4♠ 5♠')).map((card, seat) => ({ seat, card })) }));
}

/** Une donne à quatre (ou cinq) au dernier pli, preneur au siège 0, dix-sept (quatorze) plis joués. */
function auDernierPli(gagnants: number[], mains: string[], extra: Partial<TarotState> = {}, dernierConnu?: string): TarotState {
  const seats = mains.length;
  const base = createRound(seats, seededRng(7));
  const tricks = plis(gagnants, dernierConnu);
  const lead = gagnants[gagnants.length - 1]!;
  return {
    ...base, phase: 'play', bestBid: 3, preneur: 0, partner: seats === 5 ? 1 : -1, partnerRevealed: true, bidsPlaced: seats, hands: mains.map(cards), chien: [], ecart: [],
    tricks, tricksPlayed: gagnants.length, totalTricks: gagnants.length + 1, current: lead, leadSeat: lead, lastTrick: tricks[tricks.length - 1]!, won: mains.map(() => []), ...extra,
  };
}

function finir(s: TarotState): TarotState {
  while (!s.roundOver) s = applyMove(s, s.current, { type: 'play', card: s.hands[s.current]![0]! }, rng);
  return s;
}

const A = (n: number): number[] => new Array<number>(n).fill(0);
const D = [1, 2, 3, 1, 2, 3, 1, 2, 3, 1, 2, 3, 1, 2, 3, 1, 2];

test('Chelem : la question suit l\'écart à chaque donne, et l\'annonce donne l\'entame au preneur', () => {
  let s = createRound(4, seededRng(11));
  const donneur = s.dealer;
  s = applyMove(s, s.bidTurn, { type: 'bid', bid: 0 }, rng);
  const preneur = s.bidTurn;
  s = applyMove(s, preneur, { type: 'bid', bid: 1 }, rng);
  while (s.phase === 'bidding') s = applyMove(s, s.bidTurn, { type: 'bid', bid: 0 }, rng);
  while (s.phase === 'ecart') s = applyMove(s, preneur, legalMoves(s, preneur)[0]!, rng);
  assert.equal(s.phase, 'chelem');
  assert.deepEqual(legalMoves(s, preneur).map(def.moveKey), ['chelem:0', 'chelem:1']);
  for (let i = 0; i < 4; i++) if (i !== preneur) assert.equal(legalMoves(s, i).length, 0);
  assert.equal(def.forcedMove(s, preneur), null, 'jamais décidé à sa place');
  const sans = applyMove(s, preneur, { type: 'chelem', announce: false }, rng);
  assert.equal(sans.current, (donneur + 1) % 4);
  const avec = applyMove(s, preneur, { type: 'chelem', announce: true }, rng);
  assert.notEqual(preneur, (donneur + 1) % 4);
  assert.equal(avec.current, preneur);
  assert.equal(view(avec, (preneur + 1) % 4).chelemAnnounced, true, 'toute la table le sait');
});

test('Chelem : +400 annoncé, +200 sans annonce, −200 manqué, +200 à la défense ; jamais multiplié', () => {
  const mains = ['A21', '2♥', '3♥', '4♥'];
  const nu = finir(auDernierPli([...A(16), 1], ['A21', '2♥', '3♥', '4♥'], { current: 0, leadSeat: 0 })).result!;
  assert.equal(nu.chelem, 0);
  const reussi = (annonce: boolean) => finir(auDernierPli(A(17), mains, { chelemAnnounced: annonce }));
  const [a, b] = [reussi(true).result!, reussi(false).result!];
  assert.equal(a.chelem, 400);
  assert.equal(b.chelem, 200);
  assert.equal(a.value - nu.value, 400, 'une Garde ne double pas la prime');
  assert.equal(b.value - nu.value, 200);
  assert.deepEqual(a.deltas, [3 * a.value, -a.value, -a.value, -a.value]);
  const manque = finir(auDernierPli([...A(16), 1], mains, { chelemAnnounced: true, current: 0, leadSeat: 0 })).result!;
  assert.equal(manque.value - nu.value, -200);
  const def1 = finir(auDernierPli(D, ['2♥', '3♥', '4♥', '5♥']));
  assert.equal(def1.result!.chelem, -200);
  assert.match(roundSummary(def1).label!, /Chelem$/);
  assert.ok(achievements(def1, 2, { matchOver: false, wonMatch: false, rounds: 1 }).includes('chelem'));
  assert.ok(!achievements(def1, 0, { matchOver: false, wonMatch: false, rounds: 1 }).includes('chelem'));
  assert.ok(achievements(reussi(false), 0, { matchOver: false, wonMatch: false, rounds: 1 }).includes('chelem'));
});

test('Chelem à cinq : les plis du partenaire comptent, même quand il n\'est pas encore connu', () => {
  const g = [0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0];
  const r = finir(auDernierPli(g, ['A21', '2♥', '3♥', '4♥', '5♥'], { partnerRevealed: false })).result!;
  assert.equal(r.chelem, 200);
  assert.deepEqual(r.deltas, [2 * r.value, r.value, -r.value, -r.value, -r.value]);
});

test('Excuse gardée pour finir un chelem : elle remporte le pli et reste à son camp ; sinon elle est perdue', () => {
  const s = finir(auDernierPli(A(17), ['EXC', 'A5', '3♥', '4♥'], { chelemAnnounced: true }));
  assert.equal(s.lastTrick!.winner, 0);
  assert.ok(s.won[0]!.some((x) => x.t === 'e'));
  assert.equal(s.result!.chelem, 400);
  assert.equal(s.result!.bouts, 1);
  const perdu = finir(auDernierPli([1, ...A(16)], ['EXC', 'A5', '3♥', '4♥']));
  assert.equal(perdu.lastTrick!.winner, 1);
  assert.ok(!perdu.won[0]!.some((x) => x.t === 'e'));
  // Un défenseur ne sauve pas l'attaque : l'Excuse d'en face ne remporte rien.
  const enFace = finir(auDernierPli(A(17), ['A21', 'EXC', '3♥', '4♥']));
  assert.equal(enFace.lastTrick!.winner, 0);
});

test('Petit à l\'avant-dernier pli : au bout seulement si l\'Excuse a fini le chelem', () => {
  const avant = 'A1 3♠ 4♠ 5♠';
  assert.equal(finir(auDernierPli(A(17), ['EXC', '2♥', '3♥', '4♥'], {}, avant)).result!.petitAuBout, 20, '10 × Garde');
  assert.equal(finir(auDernierPli(A(17), ['A21', '2♥', '3♥', '4♥'], {}, avant)).result!.petitAuBout, 0);
  assert.equal(finir(auDernierPli([1, ...A(16)], ['EXC', '2♥', '3♥', '4♥'], {}, avant)).result!.petitAuBout, 0);
});

test('Bot : il n\'annonce le chelem qu\'avec une main maîtresse, et garde alors l\'Excuse pour la fin', () => {
  const base = { ...createRound(4, seededRng(7)), phase: 'chelem', preneur: 0, bestBid: 3 } as TarotState;
  const avec = (h: string): string => { const s = { ...base, hands: [cards(h), [], [], []] }; return def.moveKey(def.botMove!(s, 0, legalMoves(s, 0), rng, 'normal')!); };
  const gros = 'EXC A21 A20 A19 A18 A17 A16 A15 A14 A13 A12 A11 A10 A9';
  assert.equal(avec(`${gros} R♠ D♠ R♥ R♦`), 'chelem:1');
  assert.equal(avec(`${gros} R♠ C♠ R♥ R♦`), 'chelem:0', 'le Cavalier sans la Dame est une perdante');
  assert.equal(avec('EXC A21 A19 A18 A17 A16 A15 A14 A13 A12 A11 A10 A9 A8 R♠ D♠ R♥ R♦'), 'chelem:0');
  const fin = auDernierPli(A(16), ['EXC A21', '2♥ 5♥', '3♥ 6♥', '4♥ 7♥'], { totalTricks: 18 });
  assert.equal(def.moveKey(def.botMove!(fin, 0, legalMoves(fin, 0), rng, 'normal')!), 'play:A21');
  const rate = auDernierPli([1, ...A(15)], ['EXC A21', '2♥ 5♥', '3♥ 6♥', '4♥ 7♥'], { totalTricks: 18 });
  assert.equal(def.moveKey(def.botMove!(rate, 0, legalMoves(rate, 0), rng, 'normal')!), 'play:EXC');
});

test('Misères : ce qui en est une', () => {
  assert.deepEqual(miseresOf(cards('R♠ 2♠ 3♥')), ['atout']);
  assert.deepEqual(miseresOf(cards('A5 2♠ 10♥')), ['tetes']);
  assert.deepEqual(miseresOf(cards('2♠ 10♥')), ['atout', 'tetes']);
  assert.deepEqual(miseresOf(cards('EXC 2♠')), [], 'l\'Excuse est un atout, et un bout');
  assert.deepEqual(miseresOf(cards('A1 V♠')), []);
  assert.deepEqual(miseresOf(cards('A21 2♠')), []);
});

const BASSES = '1♠ 2♠ 3♠ 4♠ 5♠ 6♠ 7♠ 8♠ 9♠ 1♥ 2♥ 3♥ 4♥ 5♥ 6♥ 7♥ 8♥ 9♥';

function avecMisere(on: boolean): TarotState {
  const base = createRound(4, seededRng(7), undefined, on ? ['miseres'] : []);
  const reste = buildDeck().filter((x) => !cards(BASSES).some((y) => cardKey(y) === cardKey(x)));
  const hands = [reste.slice(0, 18), sortHand(cards(BASSES)), reste.slice(18, 36), reste.slice(36, 54)];
  return { ...base, phase: 'play', bestBid: 4, preneur: 0, bidsPlaced: 4, hands, chien: reste.slice(54), current: 1, leadSeat: 1 };
}

test('Misères : une variante. Sans elle, rien n\'est proposé ; avec, 10 points de chacun, une seule fois', () => {
  assert.deepEqual(announceableMiseres(avecMisere(false), 1), []);
  assert.ok(!legalMoves(avecMisere(false), 1).some((m) => m.type === 'misere'));
  assert.equal(createRound(4, seededRng(1)).withMiseres, false, 'éteinte par défaut');
  let s = avecMisere(true);
  assert.deepEqual(view(s, 1).myMiseres, ['atout', 'tetes']);
  assert.deepEqual(view(s, 2).myMiseres, [], 'un autre siège n\'en apprend rien avant l\'annonce');
  s = applyMove(s, 1, { type: 'misere' }, rng);
  assert.equal(s.current, 1, 'il lui reste à jouer');
  assert.ok(!legalMoves(s, 1).some((m) => m.type === 'misere'), 'pas deux fois');
  assert.equal(view(s, 3).miseres.length, 2);
  const apres = applyMove({ ...avecMisere(true) }, 1, { type: 'play', card: c('1♠') }, rng);
  assert.deepEqual(announceableMiseres({ ...apres, current: 1 }, 1), [], 'plus après la première carte');

  // Au décompte : deux misères au siège 1, indépendantes du camp et du contrat.
  const sans = finir(auDernierPli([...A(16), 1], ['A21', '2♥', '3♥', '4♥'], { current: 0, leadSeat: 0 })).result!;
  const avec = finir(auDernierPli([...A(16), 1], ['A21', '2♥', '3♥', '4♥'], { current: 0, leadSeat: 0, miseres: [{ seat: 1, kind: 'atout' }, { seat: 1, kind: 'tetes' }] })).result!;
  assert.equal(avec.value, sans.value);
  assert.deepEqual(avec.deltas.map((d, i) => d - sans.deltas[i]!), [-20, 60, -20, -20]);
  assert.equal(avec.deltas.reduce((x, y) => x + y, 0), 0);
});

test('Misères : les mondes que les bots imaginent en tiennent compte', () => {
  const s = applyMove(avecMisere(true), 1, { type: 'misere' }, rng);
  for (let k = 0; k < 30; k++) {
    const w = determinize(s, 0, seededRng(k));
    assert.ok(w.hands[1]!.every((x) => x.t === 'c' && !isBout(x) && x.rank < 11));
    assert.equal(w.hands[1]!.length, 18);
  }
});

test('Variantes : gardées d\'une donne à l\'autre et à la nouvelle partie ; un code inconnu est ignoré', () => {
  const seats: Seat[] = ['A', 'B', 'C', 'D'].map((name, i) => ({ name, avatar: 0, isBot: i > 0, humanId: i ? null : 'h', rejoinKey: null, rejoinDeadline: null, profileId: null }));
  const out = { toSeat: () => undefined, toAll: () => undefined };
  const t = new Table('solo_x', def, seats, out, { variants: ['miseres', 'triche'], rng: seededRng(1), timings: { botDelay: 1e6, afkTimeout: 1e6 } });
  assert.equal(t.state.withMiseres, true);
  t.phase = 'roundEnd';
  t.nextRound(0);
  assert.equal(t.state.withMiseres, true);
  t.phase = 'matchEnd';
  t.restartMatch(0);
  assert.equal(t.state.withMiseres, true);
  t.destroy();
  const u = new Table('solo_y', def, seats, out, { variants: ['triche'], rng: seededRng(1) });
  assert.equal(u.state.withMiseres, false);
  u.destroy();
});

test('Parties entières au bot, avec et sans misères : jamais bloquées, toujours à somme nulle', () => {
  let miseres = 0;
  for (const [seats, variants] of [[4, ['miseres']], [5, ['miseres']], [4, []], [5, []]] as const) {
    const r = seededRng(seats * 10 + variants.length);
    for (let partie = 0; partie < 12; partie++) {
      let s = createRound(seats, r, undefined, variants);
      for (;;) {
        for (let g = 0; !s.roundOver; g++) {
          assert.ok(g < 5000);
          const seat = def.currentSeat(s)!;
          const legal = legalMoves(s, seat);
          const m = def.botMove!(s, seat, legal, r, 'normal')!;
          assert.ok(legal.some((x) => def.moveKey(x) === def.moveKey(m)));
          assert.deepEqual(def.moveKey(m), def.moveKey(legal.find((x) => def.moveKey(x) === def.moveKey(m))!));
          s = applyMove(s, seat, m, r);
        }
        miseres += s.result!.miseres.length;
        if (!variants.length) assert.equal(s.result!.miseres.length, 0);
        assert.equal(s.result!.deltas.reduce((x, y) => x + y, 0), 0);
        if (def.isMatchOver(s)) break;
        s = createRound(seats, r, s);
      }
    }
  }
  assert.ok(miseres > 0, 'des misères ont été annoncées');
});
