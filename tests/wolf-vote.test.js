import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../engine.js';

function setup(roles, rng = () => 0) {
  const players = roles.map((role, seat) => ({
    id: 'p' + seat, name: 'Joueur' + seat, seat, bot: false,
  }));
  const assigned = Object.fromEntries(roles.map((role, seat) => ['p' + seat, role]));
  return new Game(players, { roles: assigned, now: 1000, fast: true, rng });
}
function until(game, phase) {
  for (let i = 0; i < 60 && game.phase !== phase && game.phase !== 'ended'; i++)
    game.tick(game.phaseEndsAt + 1);
  assert.equal(game.phase, phase);
}
function vote(game, wolf, target) {
  assert.equal(game.act('p' + wolf, { type: 'vote', target: 'p' + target },
    game.phaseStartedAt + 10), null);
}

test('Un loup peut se voter lui-même puis la Sorcière peut le sauver en privé', () => {
  const game = setup(['wolf', 'wolf', 'witch', 'seer', 'villager']);
  until(game, 'wolves');
  assert.ok(game.view('p0').eligible.includes('p0'));
  vote(game, 0, 0);
  vote(game, 1, 0);
  until(game, 'witch');
  assert.equal(game.view('p2').wolfTarget, 'p0');
  assert.equal(game.view('p2').choices.find(c => c.type === 'save')?.needsTarget, false);
  assert.equal(game.view('p3').wolfTarget, null);
  assert.equal(game.view('p3').events.some(e => e.kind === 'vote'), false);
  assert.equal(game.act('p2', { type: 'save' }, game.phaseStartedAt + 10), null);
  until(game, 'dawn');
  assert.equal(game.players[0].alive, true);
  assert.deepEqual(game.view('p3').lastDeaths, []);
  assert.equal(game.view('p2').me.witchLife, false);
});

test('Auto-vote retenu sans potion entraîne la mort du seul loup', () => {
  const game = setup(['wolf', 'witch', 'seer', 'villager']);
  until(game, 'wolves');
  vote(game, 0, 0);
  until(game, 'witch');
  assert.equal(game.view('p1').wolfTarget, 'p0');
  assert.equal(game.act('p1', { type: 'pass' }, game.phaseStartedAt + 10), null);
  until(game, 'dawn');
  assert.equal(game.players[0].alive, false);
  assert.equal(game.view('p2').lastDeaths[0].reason, 'night');
  game.tick(game.phaseEndsAt + 1);
  assert.equal(game.winner, 'village');
});

test('La meute peut désigner un autre loup, sans proposer l’infection du Loup noir', () => {
  const game = setup(['wolf', 'black', 'witch', 'seer', 'villager']);
  until(game, 'wolves');
  vote(game, 0, 1);
  vote(game, 1, 1);
  until(game, 'black');
  assert.equal(game.view('p1').choices.some(c => c.type === 'infect'), false);
  until(game, 'witch');
  assert.equal(game.view('p2').wolfTarget, 'p1');
  assert.equal(game.act('p2', { type: 'pass' }, game.phaseStartedAt + 10), null);
  until(game, 'dawn');
  assert.equal(game.players[1].alive, false);
});

test('En cas d’égalité loup et villageois, le tirage retient seulement le villageois', () => {
  const game = setup(['wolf', 'wolf', 'witch', 'villager', 'seer'], () => 0);
  until(game, 'wolves');
  vote(game, 0, 0);
  vote(game, 1, 3);
  until(game, 'witch');
  assert.equal(game.view('p2').wolfTarget, 'p3');
});

test('Une égalité composée seulement de loups ne donne aucune victime', () => {
  const game = setup(['wolf', 'wolf', 'witch', 'villager', 'seer']);
  until(game, 'wolves');
  vote(game, 0, 0);
  vote(game, 1, 1);
  until(game, 'witch');
  assert.equal(game.view('p2').wolfTarget, null);
  assert.equal(game.view('p2').choices.some(c => c.type === 'save'), false);
  until(game, 'dawn');
  assert.deepEqual(game.view('p3').lastDeaths, []);
});

test('Une égalité entre deux non-loups est tirée au sort parmi eux', () => {
  const game = setup(['wolf', 'wolf', 'witch', 'villager', 'seer'], () => 0.99);
  until(game, 'wolves');
  vote(game, 0, 3);
  vote(game, 1, 4);
  until(game, 'witch');
  assert.equal(game.view('p2').wolfTarget, 'p4');
});

test('Un vote nocturne change et s’annule, visible uniquement à la meute', () => {
  const game = setup(['wolf', 'wolf', 'witch', 'villager', 'seer']);
  until(game, 'wolves');
  vote(game, 0, 0);
  assert.equal(game.view('p1').players[0].votes, 1);
  vote(game, 0, 3);
  assert.equal(game.view('p0').selected, 'p3');
  assert.equal(game.view('p1').players[0].votes, 0);
  assert.equal(game.view('p1').players[3].votes, 1);
  assert.ok(game.view('p1').events.some(e => e.text.includes('change son vote')));
  vote(game, 0, 3);
  assert.equal(game.view('p0').selected, null);
  assert.equal(game.view('p1').players[3].votes, 0);
  assert.ok(game.view('p1').events.some(e => e.text.includes('annule son vote')));
  assert.equal(game.view('p2').players.every(p => p.votes === 0), true);
  assert.equal(game.view('p2').events.some(e => e.kind === 'vote'), false);
  until(game, 'witch');
  assert.equal(game.view('p2').wolfTarget, null);
});

test('La meute, le Garde et la Sorcière peuvent se cibler, la Voyante en est exclue', () => {
  const game = setup(['wolf', 'seer', 'witch', 'guard', 'white']);
  until(game, 'guard');
  assert.ok(game.view('p3').eligible.includes('p3'), 'Le Garde peut se protéger');
  until(game, 'seer');
  assert.equal(game.view('p1').eligible.includes('p1'), false);
  until(game, 'wolves');
  assert.equal(game.view('p0').eligible.includes('p0'), true);
  until(game, 'witch');
  assert.equal(game.view('p2').choices.find(c => c.type === 'poison').eligible.includes('p2'), true);
  assert.equal(game.act('p2',{type:'poison',target:'p2'},game.phaseStartedAt+10),null);
  until(game,'dawn');
  assert.equal(game.players[2].alive,false);
});
