import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import WebSocket from 'ws';

async function availablePort() {
  const server = createServer();
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

function socket(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const queue = [];
    const waiters = [];
    ws.on('message', data => {
      const message = JSON.parse(String(data));
      if (waiters.length) waiters.shift()(message);
      else queue.push(message);
    });
    ws.once('open', () => resolve({
      ws,
      send: message => ws.send(JSON.stringify(message)),
      async next(type, timeout = 2500) {
        const end = Date.now() + timeout;
        for (;;) {
          const remaining = end - Date.now();
          if (remaining <= 0) throw new Error(`Timeout waiting for ${type}`);
          const message = queue.length ? queue.shift() : await Promise.race([
            new Promise(resolve => waiters.push(resolve)),
            new Promise((_, fail) => setTimeout(() => fail(new Error(`Timeout waiting for ${type}`)), remaining)),
          ]);
          if (message.type === type) return message;
          if (message.type === 'error' && type !== 'error') throw new Error(message.message);
        }
      },
    }));
    ws.once('error', reject);
  });
}

test('Two clients join a room, start, and only receive their own game view', { timeout: 15000 }, async t => {
  const port = await availablePort();
  const child = spawn(process.execPath, ['server.js'], { cwd: process.cwd(), env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  child.stdout.on('data', b => { output += b; });
  child.stderr.on('data', b => { output += b; });
  t.after(() => child.kill());
  const base = `http://127.0.0.1:${port}`;
  let ready = false;
  for (let n = 0; n < 100; n++) {
    if (child.exitCode !== null) throw new Error(`Server exited: ${output}`);
    try { await fetch(base); ready = true; break; } catch {}
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  assert.ok(ready, `Server did not start: ${output}`);
  assert.equal((await fetch(`${base}/server.js`)).status, 404);
  assert.equal((await fetch(`${base}/engine.js`)).status, 404);
  assert.equal((await fetch(`${base}/Un%20nouveau%20mode%20Loup-Garou%20-%20Minecraft.mp4`)).status, 404);
  const alice = await socket(`ws://127.0.0.1:${port}/ws`);
  const bob = await socket(`ws://127.0.0.1:${port}/ws`);
  t.after(() => { alice.ws.close(); bob.ws.close(); });

  alice.send({ type: 'create', name: 'Aline' });
  const aSession = await alice.next('session');
  assert.match(aSession.code, /^[A-Z0-9]+$/);
  assert.ok(aSession.token);
  const aState = await alice.next('state');
  assert.equal(aState.game, null);

  bob.send({ type: 'join', name: 'Basile', code: aSession.code });
  const bSession = await bob.next('session');
  assert.equal(bSession.code, aSession.code);
  assert.notEqual(bSession.id, aSession.id);
  assert.notEqual(bSession.token, aSession.token);
  const bState = await bob.next('state');
  assert.equal(bState.players.length, 2);
  assert.equal(JSON.stringify(bState).includes(aSession.token), false);

  bob.send({ type: 'start', fast: true });
  assert.match((await bob.next('error')).message, /hôte/i);

  alice.send({ type: 'chat', text: '  Bonjour   Basile  ' });
  let chatState;
  for (let i = 0; i < 12 && !chatState; i++) {
    const state = await bob.next('state');
    if (state.chat.some(entry => entry.text === 'Bonjour Basile')) chatState = state;
  }
  assert.ok(chatState, 'Public chat reaches the other player');

  alice.send({ type: 'start', fast: true });
  assert.match((await alice.next('error')).message, /manque/);
  alice.send({ type:'configure',config:{...aState.config,fill:true} });
  alice.send({ type: 'start', fast: true });
  let startedA;
  let startedB;
  for (let i = 0; i < 12 && !startedA; i++) { const s = await alice.next('state'); if (s.game) startedA = s; }
  for (let i = 0; i < 12 && !startedB; i++) { const s = await bob.next('state'); if (s.game) startedB = s; }
  assert.ok(startedA?.game && startedB?.game);
  assert.equal(startedA.game.players.length, 6);
  assert.equal(startedB.game.players.length, 6);
  assert.equal(startedA.game.me.id, aSession.id);
  assert.equal(startedB.game.me.id, bSession.id);
  assert.ok(startedA.game.me.role);
  assert.ok(startedB.game.me.role);
  assert.equal(JSON.stringify(startedB).includes(aSession.token), false);
  assert.equal(JSON.stringify(startedA).includes(bSession.token), false);
  for (const p of startedA.game.players) {
    assert.equal(Object.hasOwn(p, 'role'), false);
    assert.equal(p.publicRole, null);
  }

  const intruder = await socket(`ws://127.0.0.1:${port}/ws`);
  t.after(() => intruder.ws.close());
  intruder.send({ type: 'join', name: 'Cyprien', code: aSession.code });
  assert.match((await intruder.next('error')).message, /commenc/i);

  await new Promise(resolve => { bob.ws.once('close', resolve); bob.ws.close(); });
  const returning = await socket(`ws://127.0.0.1:${port}/ws`);
  t.after(() => returning.ws.close());
  returning.send({ type: 'resume', code: bSession.code, token: bSession.token });
  assert.equal((await returning.next('session')).id, bSession.id);
  const resumed = await returning.next('state');
  assert.equal(resumed.game.me.id, bSession.id);
  assert.equal(resumed.game.me.bot, false);
});
