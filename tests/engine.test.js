import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../engine.js';

const people = [
  { id: 'a', name: 'Aline', seat: 0, bot: false },
  { id: 'b', name: 'Basile', seat: 1, bot: false },
  { id: 'c', name: 'Camille', seat: 2, bot: false },
  { id: 'd', name: 'Denis', seat: 3, bot: false },
  { id: 'e', name: 'Émile', seat: 4, bot: false },
  { id: 'f', name: 'Fatou', seat: 5, bot: false },
];
const roles = { a: 'seer', b: 'wolf', c: 'wolf', d: 'witch', e: 'hunter', f: 'villager' };
const timings = Object.fromEntries(['role', 'seer', 'wolves', 'witch', 'dawn', 'captain', 'vote', 'voteResult', 'tiebreak', 'hunter', 'succession'].map(p => [p, 100]));

function setup(overrides = {}) {
  const game = new Game(overrides.players ?? people, { roles, timings, rng: () => 0, fast: true, now: 1000, ...overrides });
  return { game, time: 1000 };
}

function phase(ctx, desired, max = 30) {
  for (let i = 0; i < max; i++) {
    if (ctx.game.phase === desired) return;
    assert.notEqual(ctx.game.phase, 'ended', `Ended before ${desired}`);
    const end = ctx.game.view('a').phaseEndsAt;
    assert.ok(Number.isFinite(end) && end >= ctx.time, `No valid deadline in ${ctx.game.phase}`);
    ctx.time = end + 1;
    ctx.game.tick(ctx.time);
  }
  assert.fail(`Did not reach ${desired}, reached ${ctx.game.phase}`);
}

function advance(ctx) {
  const previous = ctx.game.phase;
  const end = ctx.game.view('a').phaseEndsAt;
  assert.ok(Number.isFinite(end), `No deadline in ${previous}`);
  ctx.time = Math.max(ctx.time + 1, end + 1);
  ctx.game.tick(ctx.time);
  assert.notEqual(ctx.game.phase, previous, `Timer did not advance ${previous}`);
}

function vote(ctx, voter, target) {
  assert.equal(ctx.game.act(voter, { type: 'vote', target }, ctx.time), null, `${voter} -> ${target} during ${ctx.game.phase}`);
}

test('Every participant sees their own role and no living opponent role', () => {
  const { game } = setup();
  for (const person of people) {
    const state = game.view(person.id);
    assert.equal(state.me.role, roles[person.id]);
    assert.equal(state.players.length, 6);
    for (const other of state.players) {
      assert.equal(other.publicRole, null, `Premature reveal of ${other.id} to ${person.id}`);
      assert.equal(Object.hasOwn(other, 'role'), false, `Secret role field in public players list`);
    }
    assert.equal(state.seerResult, null);
    assert.equal(state.wolfTarget, null);
  }
});

test('Night information is available only to the relevant role', () => {
  const ctx = setup();
  phase(ctx, 'seer');
  vote(ctx, 'a', 'b');
  assert.equal(ctx.game.view('a').seerResult?.target, 'b');
  assert.equal(ctx.game.view('a').seerResult?.role, 'wolf');
  for (const id of ['b', 'c', 'd', 'e', 'f']) assert.equal(ctx.game.view(id).seerResult, null);
  phase(ctx, 'wolves');
  assert.deepEqual(new Set(ctx.game.view('b').wolfMates), new Set(['c']));
  assert.equal(ctx.game.view('a').wolfMates?.length ?? 0, 0);
  vote(ctx, 'b', 'f');
  vote(ctx, 'c', 'f');
  const outsider = ctx.game.view('a');
  assert.equal(outsider.selected, null);
  assert.ok(outsider.players.every(p => p.votes === 0));
  assert.equal(outsider.events.some(e => e.kind === 'vote' || /vote pour|annulé son vote/.test(e.text)), false,
    'Night voting leaked through public events');
  phase(ctx, 'witch');
  assert.equal(ctx.game.view('d').wolfTarget, 'f');
  for (const id of ['a', 'b', 'c', 'e', 'f']) assert.equal(ctx.game.view(id).wolfTarget, null);
});

test('Witch can save a wolf target once and poison once', () => {
  const ctx = setup();
  phase(ctx, 'wolves');
  vote(ctx, 'b', 'f');
  vote(ctx, 'c', 'f');
  phase(ctx, 'witch');
  assert.equal(ctx.game.act('d', { type: 'save' }, ctx.time), null);
  assert.equal(ctx.game.view('d').me.witchLife, false);
  assert.ok(ctx.game.act('d', { type: 'save' }, ctx.time));
  phase(ctx, 'dawn');
  assert.equal(ctx.game.view('a').players.find(p => p.id === 'f').alive, true);
});

test('Poison kills the chosen player and reveals their role at dawn', () => {
  const ctx = setup();
  phase(ctx, 'wolves');
  vote(ctx, 'b', 'f');
  vote(ctx, 'c', 'f');
  phase(ctx, 'witch');
  assert.equal(ctx.game.act('d', { type: 'poison', target: 'b' }, ctx.time), null);
  assert.equal(ctx.game.view('d').me.witchDeath, false);
  phase(ctx, 'dawn');
  const state = ctx.game.view('a');
  assert.equal(state.players.find(p => p.id === 'f').alive, false);
  assert.equal(state.players.find(p => p.id === 'b').alive, false);
  assert.equal(state.players.find(p => p.id === 'b').publicRole, 'wolf');
  assert.deepEqual(new Set(state.lastDeaths.map(p => p.id)), new Set(['f', 'b']));
});

test('Group vote can be changed and cancelled by selecting the same target', () => {
  const ctx = setup();
  phase(ctx, 'captain');
  vote(ctx, 'a', 'b');
  assert.equal(ctx.game.view('a').selected, 'b');
  vote(ctx, 'a', 'c');
  assert.equal(ctx.game.view('a').selected, 'c');
  vote(ctx, 'a', 'c');
  assert.equal(ctx.game.view('a').selected, null);
  assert.equal(ctx.game.view('a').players.find(p => p.id === 'c').votes, 0);
});

test('A captain is elected and breaks a tied village vote', () => {
  const ctx = setup();
  phase(ctx, 'captain');
  for (const p of people) vote(ctx, p.id, 'a');
  phase(ctx, 'vote');
  assert.equal(ctx.game.view('a').captain, 'a');
  for (const p of people.slice(0, 3)) vote(ctx, p.id, 'b');
  for (const p of people.slice(3)) vote(ctx, p.id, 'c');
  phase(ctx, 'tiebreak');
  assert.equal(ctx.game.view('a').canAct, true);
  assert.equal(ctx.game.view('d').canAct, false);
  assert.ok(ctx.game.act('a', { type: 'vote', target: 'd' }, ctx.time));
  vote(ctx, 'a', 'b');
  phase(ctx, 'voteResult');
  assert.equal(ctx.game.view('a').lastVote?.target, 'b');
  assert.equal(ctx.game.view('a').players.find(p => p.id === 'b').alive, false);
});

test('Tiebreak timeout selects one of the tied players', () => {
  const ctx = setup();
  phase(ctx, 'captain');
  for (const p of people) vote(ctx, p.id, 'a');
  phase(ctx, 'vote');
  for (const p of people.slice(0, 3)) vote(ctx, p.id, 'b');
  for (const p of people.slice(3)) vote(ctx, p.id, 'c');
  phase(ctx, 'tiebreak');
  advance(ctx);
  assert.equal(ctx.game.phase, 'voteResult');
  assert.ok(['b', 'c'].includes(ctx.game.view('a').lastVote?.target));
});

test('Parity does not give wolves victory while villagers survive', () => {
  const ctx = setup();
  phase(ctx, 'wolves');
  vote(ctx, 'b', 'f');
  vote(ctx, 'c', 'f');
  phase(ctx, 'witch');
  assert.equal(ctx.game.act('d', { type: 'poison', target: 'a' }, ctx.time), null);
  phase(ctx, 'dawn');
  assert.equal(ctx.game.view('b').players.filter(p => p.alive && ['b', 'c'].includes(p.id)).length, 2);
  assert.equal(ctx.game.view('b').players.filter(p => p.alive && !['b', 'c'].includes(p.id)).length, 2);
  phase(ctx, 'captain');
  assert.equal(ctx.game.view('b').winner, null);
  assert.notEqual(ctx.game.phase, 'ended');
});

test('Village wins when the final wolf dies', () => {
  const ctx = setup();
  phase(ctx, 'wolves');
  vote(ctx, 'b', 'f');
  vote(ctx, 'c', 'f');
  phase(ctx, 'witch');
  assert.equal(ctx.game.act('d', { type: 'poison', target: 'b' }, ctx.time), null);
  phase(ctx, 'captain');
  for (const id of ['a', 'c', 'd', 'e']) vote(ctx, id, 'a');
  phase(ctx, 'vote');
  for (const id of ['a', 'c', 'd', 'e']) vote(ctx, id, 'c');
  phase(ctx, 'voteResult');
  advance(ctx);
  assert.equal(ctx.game.phase, 'ended');
  assert.equal(ctx.game.view('a').winner, 'village');
});

test('Hunter can retaliate, and a dead captain names a successor', () => {
  const ctx = setup();
  phase(ctx, 'wolves');
  vote(ctx, 'b', 'e');
  vote(ctx, 'c', 'e');
  phase(ctx, 'witch');
  assert.equal(ctx.game.act('d', { type: 'pass' }, ctx.time), null);
  phase(ctx, 'hunter');
  assert.equal(ctx.game.view('e').me.alive, false);
  assert.equal(ctx.game.view('e').canAct, true);
  vote(ctx, 'e', 'b');
  assert.equal(ctx.game.view('a').players.find(p => p.id === 'b').publicRole, 'wolf');
  phase(ctx, 'captain');
  for (const id of ['a', 'c', 'd', 'f']) vote(ctx, id, 'a');
  phase(ctx, 'vote');
  for (const id of ['a', 'c', 'd', 'f']) vote(ctx, id, 'a');
  phase(ctx, 'succession');
  assert.equal(ctx.game.view('a').me.alive, false);
  vote(ctx, 'a', 'd');
  assert.equal(ctx.game.view('d').captain, 'd');
});

test('Wolves win only after every village player dies', () => {
  const ctx = setup();
  phase(ctx, 'wolves');
  vote(ctx, 'b', 'd');
  vote(ctx, 'c', 'd');
  phase(ctx, 'witch');
  assert.equal(ctx.game.act('d', { type: 'pass' }, ctx.time), null);
  phase(ctx, 'captain');
  for (const id of ['a', 'b', 'c', 'e', 'f']) vote(ctx, id, 'c');
  phase(ctx, 'vote');
  for (const id of ['a', 'b', 'c', 'e', 'f']) vote(ctx, id, 'a');
  phase(ctx, 'voteResult');
  advance(ctx);
  assert.equal(ctx.game.view('b').winner, null);
  phase(ctx, 'wolves');
  vote(ctx, 'b', 'f');
  vote(ctx, 'c', 'f');
  phase(ctx, 'vote');
  assert.equal(ctx.game.view('b').winner, null);
  for (const id of ['b', 'c', 'e']) vote(ctx, id, 'e');
  phase(ctx, 'voteResult');
  advance(ctx);
  assert.equal(ctx.game.phase, 'hunter');
  assert.equal(ctx.game.act('e', { type: 'pass' }, ctx.time), null);
  assert.equal(ctx.game.phase, 'ended');
  assert.equal(ctx.game.view('b').winner, 'wolves');
});

test('Bots can complete a game without human action', () => {
  const bots = people.map(p => ({ ...p, bot: true }));
  const ctx = setup({ players: bots });
  let count = 0;
  while (ctx.game.phase !== 'ended' && count++ < 500) {
    const start = ctx.game.view('a');
    const middle = start.phaseStartedAt + Math.ceil((start.phaseEndsAt - start.phaseStartedAt) * 0.5);
    ctx.time = Math.max(ctx.time + 1, middle);
    ctx.game.tick(ctx.time);
    if (ctx.game.phase === 'ended') break;
    if (ctx.game.phase !== start.phase) continue;
    const end = ctx.game.view('a').phaseEndsAt;
    ctx.time = Math.max(ctx.time + 1, end + 1);
    ctx.game.tick(ctx.time);
  }
  assert.ok(count < 500, `Bots stalled during ${ctx.game.phase}`);
  assert.ok(['village', 'wolves'].includes(ctx.game.view('a').winner));
});

test('The seer keeps a private notebook after dawn, and wolf counts stay within the pack', () => {
  const ctx=setup();
  phase(ctx,'seer');
  vote(ctx,'a','c');
  phase(ctx,'wolves');
  vote(ctx,'b','f');
  assert.equal(ctx.game.view('c').players.find(p=>p.id==='f').votes,1);
  assert.equal(ctx.game.view('d').players.find(p=>p.id==='f').votes,0);
  phase(ctx,'dawn');
  assert.equal(ctx.game.view('a').visions[0].role,'wolf');
  for (const id of ['b','c','d','e','f']) assert.deepEqual(ctx.game.view(id).visions,[]);
});

test('Final night, witch and last wolf die together and the remaining hunter wins', () => {
  const ctx=setup();
  phase(ctx,'wolves');
  vote(ctx,'b','f');vote(ctx,'c','f');
  phase(ctx,'captain');
  for (const id of ['a','b','c','d','e']) vote(ctx,id,'e');
  phase(ctx,'vote');
  for (const id of ['a','b','c','d','e']) vote(ctx,id,'a');
  phase(ctx,'wolves');
  vote(ctx,'b','e');vote(ctx,'c','e');
  phase(ctx,'witch');
  assert.equal(ctx.game.act('d',{type:'save'},ctx.time),null);
  phase(ctx,'vote');
  for (const id of ['b','c','d','e']) vote(ctx,id,'b');
  phase(ctx,'wolves');
  vote(ctx,'c','d');phase(ctx,'witch');
  assert.equal(ctx.game.act('d',{type:'poison',target:'c'},ctx.time),null);
  phase(ctx,'ended');
  assert.equal(ctx.game.view('d').winner,'village');
  assert.deepEqual(ctx.game.view('d').players.filter(p=>p.alive).map(p=>p.id),['e']);
  assert.ok(ctx.game.view('d').winners.includes('d'));
  assert.ok(!ctx.game.view('c').winners.includes('c'));
});

test('100 seeded games run to a result on the same 400ms cadence as the real server', () => {
  for(let seed=1;seed<=100;seed++){
    let x=seed;
    const rng=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
    const game=new Game(people.map(p=>({...p,bot:true})),{fast:true,now:0,rng});
    for(let time=400;time<1200000&&game.phase!=='ended';time+=400)game.tick(time);
    assert.equal(game.phase,'ended','unfinished game '+seed);
    assert.ok(['draw','village','wolves'].includes(game.winner));
  }
});
