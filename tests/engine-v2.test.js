import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../engine.js';
import { ROLE_NAMES } from '../engine-v2.js';

function make(deck, rng = () => 0) {
  const players = deck.map((_, seat) => ({
    id: 'p' + seat, name: 'Joueur' + seat, seat, bot: false,
  }));
  const roles = Object.fromEntries(deck.map((role, seat) => ['p' + seat, role]));
  return new Game(players, { roles, fast: true, now: 1000, rng });
}
function step(game) {
  const old = game.phaseStartedAt;
  game.tick(game.phaseEndsAt + 1);
  assert.ok(game.phaseStartedAt > old || game.phase === 'ended', 'Phase bloquée ' + game.phase);
}
function reach(game, name) {
  for (let i = 0; i < 90 && game.phase !== name && game.phase !== 'ended'; i++) step(game);
  assert.equal(game.phase, name);
}
function act(game, who, type, target) {
  const result = game.act(who, { type, target }, game.phaseStartedAt + 10);
  assert.equal(result, null, String(result));
}

test('29 rôles disponibles, six places par défaut et quatre à vingt places configurables', () => {
  assert.equal(Object.keys(ROLE_NAMES).length, 29);
  const standard = new Game(Array.from({ length: 6 }, (_, seat) =>
    ({ id: 'p' + seat, name: 'P' + seat, seat, bot: false })),
  { fast: true, now: 1000, rng: () => 0 });
  assert.deepEqual(standard.players.map(p => p.role).sort(),
    ['wolf', 'wolf', 'seer', 'witch', 'hunter', 'villager'].sort());
  for (const n of [4, 20]) {
    const deck = ['wolf', ...Array(n - 1).fill('villager')];
    assert.equal(make(deck).players.length, n);
  }
  assert.throws(() => make(Array(21).fill('villager')));
});

test('Chien-loup rejoint une meute créée après son choix secret', () => {
  const game = make(['dog', 'seer', 'villager', 'hunter']);
  reach(game, 'dog');
  act(game, 'p0', 'join');
  reach(game, 'wolves');
  assert.equal(game.players[0].team, 'wolves');
  assert.equal(game.players[0].wolfPack, true);
  assert.deepEqual(game.view('p0').wolfMates, []);
  assert.deepEqual(game.view('p1').wolfMates, []);
  assert.equal(game.view('p1').roleCounts.dog, 1);
});

test('Enfant sauvage rejoint les loups à la mort de son modèle', () => {
  const game = make(['wild', 'wolf', 'villager', 'seer']);
  reach(game, 'wild');
  act(game, 'p0', 'vote', 'p2');
  reach(game, 'vote');
  for (const id of ['p0', 'p1', 'p3']) act(game, id, 'vote', 'p2');
  reach(game, 'voteResult');
  assert.equal(game.players[0].team, 'wolves');
  assert.equal(game.players[0].wolfPack, true);
  assert.equal(game.view('p3').players[0].publicRole, null);
});

test('Cupidon lie deux joueurs, conserve le rôle vu à l’union et déclenche la mort liée', () => {
  const game = make(['cupid', 'wolf', 'seer', 'villager', 'hunter']);
  reach(game, 'cupid');
  act(game, 'p0', 'vote', 'p1');
  act(game, 'p0', 'vote', 'p2');
  assert.equal(game.players[1].lover, 'p2');
  const card = game.view('p1').me.details.find(s => s.includes('Ton amour'));
  game.players[2].role = 'vampire';
  assert.equal(game.view('p1').me.details.find(s => s.includes('Ton amour')), card);
  game._kill([{ id: 'p1', reason: 'vote' }], game.phaseStartedAt + 20);
  assert.equal(game.players[2].alive, false);
});

test('Deux Gardes protègent deux cibles et ne peuvent répéter la nuit suivante', () => {
  const game = make(['guard', 'guard', 'wolf', 'villager', 'seer', 'hunter']);
  reach(game, 'guard');
  act(game, 'p0', 'vote', 'p3');
  step(game);
  assert.equal(game.phase, 'guard');
  act(game, 'p1', 'vote', 'p4');
  reach(game, 'wolves');
  act(game, 'p2', 'vote', 'p3');
  reach(game, 'dawn');
  assert.equal(game.players[3].alive, true);
  reach(game, 'guard');
  assert.equal(game.view('p0').eligible.includes('p3'), false);
  assert.equal(game.view('p0').eligible.includes('p4'), true);
});

test('Voyante et Détective conservent leurs résultats privés', () => {
  const game = make(['seer', 'detective', 'white', 'assassin', 'angel', 'wolf', 'villager']);
  reach(game, 'seer');
  act(game, 'p0', 'vote', 'p2');
  assert.equal(game.view('p0').seerResult.role, 'white');
  assert.equal(game.view('p1').seerResult, null);
  reach(game, 'detective');
  act(game, 'p1', 'vote', 'p2');
  act(game, 'p1', 'vote', 'p5');
  assert.equal(game.resultByPlayer.get('p1').same, true, 'Loup blanc et meute');
  reach(game, 'dawn');
  assert.equal(game.view('p0').visions[0].role, 'white');
  assert.deepEqual(game.view('p2').visions, []);
  assert.equal(game.view('p1').events.some(e => e.kind === 'result'), true);
  assert.equal(game.view('p5').events.some(e => e.kind === 'result'), false);
  assert.equal(game.players[4].team, 'village', 'Ange neutre de type, village de victoire');
});

test('Deux Corbeaux sur une même cible ne donnent que deux voix publiques', () => {
  const game = make(['raven', 'raven', 'wolf', 'villager', 'seer', 'hunter']);
  reach(game, 'raven');
  act(game, 'p0', 'vote', 'p3');
  step(game);
  act(game, 'p1', 'vote', 'p3');
  reach(game, 'vote');
  assert.equal(game.view('p4').players.find(p => p.id === 'p3').votes, 2);
  assert.equal(game.view('p4').events.filter(e=>e.text.includes('reçoit deux voix')).length,1);
  assert.equal(game.view('p4').roleCounts.raven, 2);
});

test('Plusieurs Sorcières gèrent séparément leurs potions et causes de mort', () => {
  const game = make(['wolf', 'witch', 'witch', 'villager', 'seer', 'hunter']);
  reach(game, 'wolves');
  act(game, 'p0', 'vote', 'p3');
  reach(game, 'witch');
  act(game, 'p1', 'save');
  step(game);
  assert.equal(game.phase, 'witch');
  assert.equal(game.view('p2').choices.some(c => c.type === 'save'), false);
  act(game, 'p2', 'poison', 'p3');
  reach(game, 'dawn');
  assert.equal(game.players[3].alive, false);
  assert.equal(game.view('p1').me.witchLife, false);
  assert.equal(game.view('p2').me.witchDeath, false);
  assert.equal(game.view('p4').lastDeaths[0].reason, 'night');
});

test('Loup noir convertit sans révéler l’ancien rôle et conserve ses pouvoirs', () => {
  const game = make(['wolf', 'black', 'seer', 'villager', 'hunter', 'witch']);
  reach(game, 'wolves');
  act(game, 'p0', 'vote', 'p2');
  act(game, 'p1', 'vote', 'p2');
  reach(game, 'black');
  act(game, 'p1', 'infect');
  reach(game, 'dawn');
  assert.equal(game.players[2].alive, true);
  assert.equal(game.players[2].role, 'seer');
  assert.equal(game.players[2].team, 'wolves');
  assert.equal(game.view('p3').players[2].publicRole, null);
  assert.equal(game.view('p3').roleCounts.seer, 1);
  reach(game, 'wolves');
  assert.ok(game.view('p0').wolfMates.includes('p2'));
});

test('Ange gagne au premier vote, le Dictateur victorieux garde la mairie', () => {
  const angel = make(['angel', 'wolf', 'villager', 'seer', 'hunter']);
  reach(angel, 'vote');
  for (const id of ['p1', 'p2', 'p3', 'p4']) act(angel, id, 'vote', 'p0');
  reach(angel, 'ended');
  assert.equal(angel.winner, 'angel');
  assert.deepEqual(angel.winners, ['p0']);
  const dictator = make(['dictator', 'wolf', 'wolf', 'villager', 'seer', 'hunter']);
  reach(dictator, 'dictator');
  act(dictator, 'p0', 'coup');
  reach(dictator, 'dictatorChoice');
  act(dictator, 'p0', 'vote', 'p1');
  assert.equal(dictator.captain, 'p0');
  assert.equal(dictator.captainElectionPending, false);
  reach(dictator, 'dawn');
  step(dictator);
  assert.notEqual(dictator.phase, 'captain');
});

test('Départ explicite tue le joueur et peut terminer immédiatement la partie', () => {
  const game = make(['wolf', 'seer', 'villager', 'hunter']);
  reach(game, 'seer');
  assert.equal(game.forfeit('p0', game.phaseStartedAt + 5), null);
  assert.equal(game.phase, 'ended');
  assert.equal(game.winner, 'village');
  assert.equal(game.view('p0').players[0].publicTeam, 'wolves');
});

test('Vampires convertissent, se reposent une nuit et perdent un membre face au Chasseur de vampires', () => {
  const game = make(['vampire', 'wolf', 'villager', 'slayer', 'hunter']);
  reach(game, 'vampires');
  act(game, 'p0', 'vote', 'p2');
  reach(game, 'dawn');
  assert.equal(game.players[2].role, 'vampire');
  assert.equal(game.players[2].team, 'vampires');
  reach(game, 'vote');
  reach(game, 'dawn');
  assert.equal(game.day, 2);
  assert.ok(game.events.filter(e => e.text.includes('Les Vampires votent')).length === 1);
  reach(game, 'vampires');
  assert.equal(game.day, 3);
  act(game, 'p0', 'vote', 'p3');
  act(game, 'p2', 'vote', 'p3');
  reach(game, 'dawn');
  assert.equal(game.players[3].alive, true);
  assert.equal(game.players[2].alive, false, 'Le plus jeune vampire est tué');
});

test('Pyromane enduit deux joueurs, Assassin résiste au carburant et embrasement tue', () => {
  const game = make(['pyro', 'assassin', 'wolf', 'villager', 'hunter']);
  reach(game, 'pyro');
  act(game, 'p0', 'douse', 'p1');
  act(game, 'p0', 'douse', 'p3');
  reach(game, 'dawn');
  assert.equal(game.players[1].doused, false);
  assert.equal(game.players[3].doused, true);
  reach(game, 'pyro');
  act(game, 'p0', 'ignite');
  reach(game, 'dawn');
  assert.equal(game.players[3].alive, false);
});

test('Pirate remplace sa mort au vote par celle de son otage', () => {
  const game = make(['pirate', 'wolf', 'villager', 'hunter', 'seer']);
  reach(game, 'pirate');
  act(game, 'p0', 'vote', 'p2');
  reach(game, 'vote');
  for (const id of ['p1', 'p2', 'p3', 'p4']) act(game, id, 'vote', 'p0');
  reach(game, 'voteResult');
  assert.equal(game.players[0].alive, true);
  assert.equal(game.players[2].alive, false);
  assert.equal(game.view('p4').players[0].publicRole, 'pirate');
});

test('Prêtre saute son tour vide puis ressuscite un villageois sans ancien pouvoir', () => {
  const game = make(['priest', 'wolf', 'villager', 'hunter', 'seer']);
  reach(game, 'wolves');
  assert.equal(game.events.some(e => e.text.includes('Prêtre étudie')), false);
  act(game, 'p1', 'vote', 'p2');
  reach(game, 'dawn');
  assert.equal(game.players[2].alive, false);
  reach(game, 'priest');
  act(game, 'p0', 'vote', 'p2');
  reach(game, 'dawn');
  assert.equal(game.players[2].alive, true);
  assert.equal(game.players[2].role, 'villager');
  assert.equal(game.view('p3').players[2].publicRole, 'villager');
});

test('Faucheur éliminé par vote emporte ses deux voisins, Chasseur garde sa riposte', () => {
  const game = make(['reaper', 'wolf', 'villager', 'seer', 'hunter']);
  reach(game, 'vote');
  for (const id of ['p1', 'p2', 'p3', 'p4']) act(game, id, 'vote', 'p0');
  step(game);
  assert.equal(game.players[0].alive, false);
  assert.equal(game.players[1].alive, false);
  assert.equal(game.players[4].alive, false);
  assert.equal(game.phase, 'hunter');
  assert.equal(game.view('p4').canAct, true);
});

test('Grand méchant loup chasse deux fois, puis perd son bonus après une mort de meute', () => {
  const game = make(['big', 'wolf', 'villager', 'seer', 'hunter', 'witch']);
  reach(game, 'wolves');
  act(game, 'p0', 'vote', 'p2');
  act(game, 'p1', 'vote', 'p2');
  reach(game, 'big');
  act(game, 'p0', 'vote', 'p3');
  reach(game, 'dawn');
  assert.equal(game.players[2].alive, false);
  assert.equal(game.players[3].alive, false);
  reach(game, 'vote');
  for (const id of ['p0', 'p4', 'p5']) act(game, id, 'vote', 'p1');
  reach(game, 'voteResult');
  assert.equal(game.players[1].alive, false);
  const seen=game.events.filter(e=>e.text.includes('Grand méchant loup chasse')).length;
  reach(game, 'dawn');
  assert.equal(game.events.filter(e=>e.text.includes('Grand méchant loup chasse')).length,seen);
});

test('Loup blanc agit une nuit sur deux et peut éliminer un membre de la meute', () => {
  const game = make(['white', 'wolf', 'villager', 'seer', 'hunter']);
  reach(game, 'dawn');
  assert.equal(game.events.some(e=>e.text.includes('Loup blanc chasse')),false);
  reach(game, 'white');
  assert.equal(game.day, 2);
  act(game, 'p0', 'vote', 'p1');
  reach(game, 'dawn');
  assert.equal(game.players[1].alive, false);
  assert.equal(game.players[0].team, 'solo');
});

test('Le Bouffon gagne à l’ouverture de sa revanche la nuit suivante', () => {
  const game = make(['jester', 'wolf', 'villager', 'seer', 'hunter']);
  reach(game, 'vote');
  for (const id of ['p1', 'p2', 'p3', 'p4']) act(game, id, 'vote', 'p0');
  reach(game, 'voteResult');
  assert.equal(game.players[0].alive, false);
  assert.ok(!game.specialWinners.has('p0'));
  reach(game, 'jester');
  assert.ok(game.specialWinners.has('p0'));
  assert.equal(game.view('p0').canAct, true);
  act(game, 'p0', 'vote', 'p2');
  reach(game, 'dawn');
  assert.equal(game.players[2].alive, false);
});

test('Survivant utilise deux protections sans en regagner', () => {
  const game = make(['survivor', 'wolf', 'villager', 'hunter']);
  reach(game, 'survivor');
  act(game, 'p0', 'shield');
  reach(game, 'wolves');
  act(game, 'p1', 'vote', 'p0');
  reach(game, 'dawn');
  assert.equal(game.players[0].alive, true);
  assert.equal(game.players[0].shields, 1);
  reach(game, 'survivor');
  act(game, 'p0', 'shield');
  assert.equal(game.players[0].shields, 0);
  reach(game, 'dawn');
  reach(game, 'wolves');
  assert.equal(game.events.filter(e=>e.text.includes('Survivant se protège')).length,2);
});

test('Dictateur qui tue un villageois reste vivant jusqu’à la prochaine aube', () => {
  const game = make(['dictator', 'wolf', 'wolf', 'villager', 'seer', 'hunter']);
  reach(game, 'dictator');
  act(game, 'p0', 'coup');
  reach(game, 'dictatorChoice');
  act(game, 'p0', 'vote', 'p3');
  assert.equal(game.players[3].alive, false);
  assert.equal(game.players[0].alive, true);
  reach(game, 'dawn');
  assert.equal(game.players[0].alive, false);
});
