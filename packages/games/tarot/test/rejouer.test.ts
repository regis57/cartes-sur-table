import test from 'node:test';
import assert from 'node:assert/strict';
import { Table, seededRng, type Seat, type Outbox, type SeatView, type RoundEndPayload, type RoundEndInfo, type TableOptions } from '@jdc/core';
import { tarot as def, type TarotView, type TarotState } from '../src/rules.ts';
import { cardKey as cle } from '../src/cartes.ts';

const FAST = { botDelay: 0, forcedDelay: 0, afkTimeout: 5000 };

function seat(name: string, human: boolean): Seat {
  return { name, avatar: 0, isBot: !human, humanId: human ? `h-${name}` : null, rejoinKey: human ? Table.newRejoinKey() : null, rejoinDeadline: null, profileId: null };
}

class Recorder implements Outbox {
  states: SeatView<TarotView>[] = [];
  fins: RoundEndPayload[] = [];
  finsSiege: RoundEndPayload[] = [];
  toSeat(s: number, event: string, payload: unknown) {
    if (s === 0 && event === 'state') this.states.push(payload as SeatView<TarotView>);
    if (event === 'roundEnd') this.finsSiege.push(payload as RoundEndPayload);
  }
  toAll(event: string, payload: unknown) { if (event === 'roundEnd') this.fins.push(payload as RoundEndPayload); }
  get vue(): SeatView<TarotView> { return this.states[this.states.length - 1]!; }
}

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

function table(humains: number, opts: Partial<TableOptions> = {}, graine = 1) {
  const out = new Recorder();
  const t = new Table(Table.newId('solo'), def, ['A', 'B', 'C', 'D'].map((n, i) => seat(n, i < humains)), out, { timings: FAST, rng: seededRng(graine), ...opts });
  return { t, out };
}

/** L'humain joue comme le bot (ou passe toujours), jusqu'à la fin de la donne. */
async function finir(t: Table<TarotState, never, TarotView>, passe = false): Promise<void> {
  const rng = seededRng(3);
  for (let g = 0; g < 6000 && t.phase === 'playing'; g++) {
    if (def.currentSeat(t.state) === 0 && !t.seats[0]!.isBot) {
      const legal = def.legalMoves(t.state, 0);
      const m = passe && t.state.phase === 'bidding' ? legal[0]! : def.botMove!(t.state, 0, legal, rng, 'normal')!;
      t.onMove(0, def.moveKey(m));
    }
    await tick();
  }
  assert.notEqual(t.phase, 'playing');
}

const mains = (s: TarotState): string => JSON.stringify([s.dealer, s.hands.map((h) => h.map(cle)), s.chien.map(cle)]);

test('Rejouer la donne : mêmes cartes, même donneur ; ni la marque, ni les statistiques, ni les succès ne bougent', async () => {
  const infos: RoundEndInfo[] = [];
  const { t, out } = table(1, { onRoundEnd: (i) => infos.push(i) });
  const depart = mains(t.state);
  t.start();
  assert.equal(t.replayRound(0), false, 'pas en cours de donne');
  // La donne jouée peut être une redistribution (tout le monde passe) : on garde la dernière.
  let jouee = depart;
  const guet = setInterval(() => { if (def.isFreshDeal!(t.state)) jouee = mains(t.state); }, 0);
  await finir(t as never);
  clearInterval(guet);
  assert.equal(out.vue.canReplay, true);
  const scores = [...t.state.scores];
  const officiel = out.fins[0]!;
  const marque = JSON.stringify(t.rounds);

  assert.equal(t.replayRound(1), false, 'un bot ne demande rien');
  assert.equal(t.replayRound(0), true);
  assert.equal(mains(t.state), jouee, 'la même distribution');
  assert.equal(out.vue.replay, true);
  await finir(t as never);
  const rejouee = out.fins[1]!;
  assert.deepEqual(rejouee.replay?.firstPoints, officiel.summary.perSeat.map((p) => p.roundPoints));
  assert.deepEqual(rejouee.summary.perSeat.map((p) => p.total), scores, 'les totaux restent ceux de la vraie partie');
  assert.equal(rejouee.matchOver, false);
  assert.ok(rejouee.achievements.every((a) => a.length === 0));
  assert.equal(infos.length, 1, 'le serveur n\'inscrit la donne qu\'une fois');
  assert.equal(JSON.stringify(t.rounds), marque);

  // Encore une fois, puis la partie reprend là où elle en était.
  assert.equal(t.replayRound(0), true);
  assert.equal(mains(t.state), jouee);
  await finir(t as never);
  const donneur = JSON.parse(jouee)[0] as number;
  assert.equal(t.nextRound(0), true);
  assert.deepEqual(t.state.scores, scores);
  assert.equal(t.state.roundNumber, 2);
  assert.equal(t.state.history.length, 1);
  assert.ok(t.state.dealer !== donneur || t.state.lastEvent?.type === 'redeal');
  assert.equal(out.vue.replay, false);
  t.destroy();
});

test('Rejouer la donne : on peut s\'arrêter en route, le vrai bilan revient', async () => {
  const { t, out } = table(1);
  t.start();
  await finir(t as never);
  const vrai = t.state;
  assert.equal(t.stopReplay(0), false, 'rien à arrêter');
  t.replayRound(0);
  assert.equal(t.stopReplay(0), true);
  assert.equal(t.state, vrai);
  assert.equal(t.phase, 'roundEnd');
  assert.equal(out.fins.length, 2);
  assert.equal(out.fins[1]!.replay, undefined);
  assert.equal(t.nextRound(0), true);
  t.destroy();
});

test('Rejouer la donne : si personne ne prend, ce sont encore les mêmes cartes', () => {
  const { t } = table(1, { timings: { botDelay: 1e6, forcedDelay: 1e6, afkTimeout: 1e6 } });
  t.start();
  const ici = t as unknown as { apply(seat: number, m: unknown): void };
  const base = t.state;
  // Une donne finie de force, puis rejouée ; tout le monde passe.
  t.state = { ...base, phase: 'play', preneur: 0, bestBid: 1, partner: -1, hands: [[{ t: 'a', rank: 2 }], [{ t: 'a', rank: 3 }], [{ t: 'a', rank: 4 }], [{ t: 'a', rank: 5 }]], tricksPlayed: 17, current: 0, leadSeat: 0 } as TarotState;
  for (const s of [0, 1, 2, 3]) ici.apply(s, { type: 'play', card: t.state.hands[s]![0] });
  assert.equal(t.phase, 'roundEnd');
  assert.equal(t.replayRound(0), true);
  assert.equal(mains(t.state), mains(base));
  for (let i = 0; i < 4; i++) ici.apply(def.currentSeat(t.state)!, { type: 'bid', bid: 0 });
  assert.equal(mains(t.state), mains(base), 'pas une autre distribution');
  t.destroy();
});

test('Rejouer la donne : refusé dès qu\'il y a deux personnes à la table', async () => {
  const { t, out } = table(2);
  t.start();
  t.leave(1, 'disconnect'); // B peut encore revenir : on l'attend
  await finir(t as never);
  assert.equal(out.vue.canReplay, false);
  assert.equal(t.replayRound(0), false);
  t.destroy();
});

test('Page rechargée pendant le bilan : le bilan est renvoyé à qui reprend son siège', async () => {
  const { t, out } = table(1);
  t.start();
  await finir(t as never);
  assert.equal(t.rejoin(t.seats[0]!.rejoinKey!, 'h-nouveau'), 0);
  assert.equal(out.finsSiege.length, 1);
  assert.deepEqual(out.finsSiege[0]!.summary, out.fins[0]!.summary);
  assert.ok(out.finsSiege[0]!.achievements.every((a) => a.length === 0), 'les succès ne sont pas annoncés deux fois');
  t.destroy();
});

test('Plis à revoir : le dernier seulement en cours de donne, tous à la fin, l\'écart retourné', async () => {
  const { t, out } = table(1);
  t.start();
  await finir(t as never);
  for (const v of out.states.filter((x) => !x.game.roundOver)) {
    assert.ok(v.game.tricks.length <= 1, 'pas de plis anciens pendant le jeu');
    assert.equal(v.game.pileFinale, null, 'l\'écart reste caché');
  }
  const g = out.vue.game;
  assert.equal(g.tricks.length, 18);
  assert.deepEqual(g.tricks[17], g.lastTrick);
  const vues = [...g.tricks.flatMap((p) => p.cards.map((c) => cle(c.card))), ...g.pileFinale!.map(cle)];
  assert.equal(new Set(vues).size, 78, 'les 78 cartes, chacune une fois');
  t.destroy();
});
