import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../engine.js';
import { access } from '../communications.js';

function make(deck, fast = true, solo = false) {
  const players = deck.map((_, seat) => ({
    id: String(seat), name: 'Joueur ' + seat, seat, bot: solo && seat !== 1,
  }));
  const roles = Object.fromEntries(deck.map((role, seat) => [seat, role]));
  return new Game(players, { roles, fast, now: 0, rng: () => 0 });
}
function step(game) {
  game.tick(game.phaseEndsAt);
}
function vote(game, id, target) {
  assert.equal(game.act(id, { type: 'vote', target }, game.now + 1), null);
}

for (const [mode, fast, solo] of [['standard', false, false], ['rapide', true, false], ['solo', true, true]]) {
  test('Riposte immédiate à l’aube, 15 secondes en mode ' + mode, () => {
    const game = make(['wolf','hunter','villager','villager'], fast, solo);
    step(game);
    vote(game, '0', '1');
    const dawn = game.phaseEndsAt;
    step(game);
    const view = game.view('1');
    assert.equal(view.phase, 'hunter');
    assert.equal(view.phaseStartedAt, dawn);
    assert.equal(view.phaseEndsAt, dawn + 15000);
    assert.ok(view.events.some(e => e.kind === 'death' && e.at === dawn));
    assert.deepEqual(view.choices.map(c => c.type), ['vote']);
    assert.deepEqual(view.eligible, ['0','2','3']);
    assert.deepEqual(game.view().pendingHunters, ['1']);
    assert.ok(game.act('1', {type:'pass'}, dawn + 1));
    assert.ok(game.act('1', {type:'vote', target:'1'}, dawn + 2));
    assert.ok(game.act('2', {type:'vote', target:'0'}, dawn + 3));
    game.tick(dawn + 14999);
    assert.equal(game.phase, 'hunter');
    step(game);
    assert.equal(game.phase, 'captain');
    assert.deepEqual(game.view().pendingHunters, []);
    assert.ok(game.events.some(e => e.at === dawn + 15000 && e.text.includes('pas tiré')));
  });
}

test('Le Chasseur capitaine déclenche une seconde riposte avant la succession', () => {
  const game = make(['wolf','hunter','hunter','villager','villager','villager']);
  step(game); step(game); step(game);
  vote(game, '0', '1');
  step(game); step(game);
  vote(game, '0', '1');
  step(game);
  assert.equal(game.phase, 'hunter');
  assert.equal(game.view().lastVote.target, '1');
  vote(game, '1', '2');
  assert.deepEqual(game.view().pendingHunters, ['2']);
  assert.equal(game.view('1').canAct, false);
  assert.equal(game.view('2').canAct, true);
  assert.equal(game.phaseEndsAt, game.now + 15000);
  vote(game, '2', '3');
  assert.equal(game.phase, 'succession');
  vote(game, '1', '4');
  assert.equal(game.phase, 'wolves');
  assert.equal(game.day, 2);
});

test('Deux Chasseurs amoureux meurent ensemble et jouent dans l’ordre avant la victoire', () => {
  const game = make(['wolf','hunter','hunter','villager']);
  game.players[1].lover = '2';
  game.players[2].lover = '1';
  step(game);
  vote(game, '0', '1');
  step(game);
  assert.deepEqual(game.view().pendingHunters, ['1','2']);
  assert.equal(game.view('2').canAct, false);
  vote(game, '1', '0');
  assert.equal(game.winner, null);
  vote(game, '2', '3');
  assert.equal(game.winner, 'draw');
});

test('Le forfait exclut le partant mais laisse riposter son amoureux puis reprend le tour', () => {
  const game = make(['wolf','hunter','hunter','villager','villager']);
  game.players[1].lover = '2';
  game.players[2].lover = '1';
  step(game);
  const end = game.phaseEndsAt;
  game.forfeit('1', game.now + 100);
  assert.deepEqual(game.view().pendingHunters, ['2']);
  assert.equal(game.phase, 'hunter');
  step(game);
  assert.equal(game.phase, 'wolves');
  assert.equal(game.phaseEndsAt, end + 15000);
});

test('La victoire de l’Ange attend la riposte de son amoureux', () => {
  const game = make(['wolf','hunter','angel','villager']);
  game.players[1].lover = '2';
  game.players[2].lover = '1';
  step(game); step(game); step(game); step(game); step(game);
  assert.equal(game.phase, 'vote');
  vote(game, '0', '2');
  step(game);
  assert.equal(game.phase, 'hunter');
  assert.equal(game.winner, null);
  vote(game, '1', '0');
  assert.equal(game.winner, 'angel');
  assert.deepEqual(game.winners, ['2']);
});

test('Le dernier loup éliminé pendant une pause nocturne ne peut effacer une infection validée',()=>{
  const g=make(['black','hunter','villager','villager','witch','villager']);
  g.players[1].lover='2'; g.players[2].lover='1';
  step(g);
  vote(g,'0','3');
  step(g);
  assert.equal(g.phase,'black');
  assert.equal(g.act('0',{type:'infect'},g.now+10),null);
  step(g);
  assert.equal(g.phase,'witch');
  g.forfeit('2',g.now+10);
  assert.equal(g.phase,'hunter');
  assert.equal(g.view('4').night,true);
  const observer=access({game:g},'4');
  assert.equal(observer.voice,null);
  assert.ok(!observer.writing.includes('day'));
  assert.equal(g.view('1').awake,true);
  vote(g,'1','0');
  assert.equal(g.phase,'witch');
  assert.equal(g.winner,null);
  step(g);
  assert.equal(g.phase,'dawn');
  assert.equal(g.view('3').me.wolfPack,true);
  step(g);
  assert.notEqual(g.phase,'ended');
});
