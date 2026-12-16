import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import WebSocket from 'ws';

async function portNumber() {
  const listener = createServer();
  await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve));
  const port = listener.address().port;
  await new Promise(resolve => listener.close(resolve));
  return port;
}

function connect(port) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const messages = [];
    ws.on('message', raw => messages.push(JSON.parse(String(raw))));
    ws.once('error', reject);
    ws.once('open', () => resolve({
      ws, messages,
      send: value => ws.send(JSON.stringify(value)),
      async waitFor(type, check = () => true) {
        for (let i = 0; i < 100; i++) {
          const at = messages.findIndex(message => message.type === type && check(message));
          if (at >= 0) return messages.splice(at, 1)[0];
          await new Promise(done => setTimeout(done, 10));
        }
        assert.fail(`No ${type} message`);
      },
    }));
  });
}

test('Voice signalling reaches only an addressed human in the same room', { timeout: 10000 }, async t => {
  const port = await portNumber();
  const child = spawn(process.execPath, ['server.js'], { cwd: process.cwd(), env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' }, stdio: 'ignore' });
  t.after(() => child.kill());
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try { await fetch(`http://127.0.0.1:${port}`); ready = true; break; } catch {}
    await new Promise(done => setTimeout(done, 10));
  }
  assert.ok(ready);
  const a = await connect(port);
  const b = await connect(port);
  const outsider = await connect(port);
  t.after(() => { a.ws.close(); b.ws.close(); outsider.ws.close(); });
  a.send({ type: 'create', name: 'Aline' });
  const aSession = await a.waitFor('session');
  b.send({ type: 'join', code: aSession.code, name: 'Basile' });
  const bSession = await b.waitFor('session');
  outsider.send({ type: 'create', name: 'Cyprien' });
  const outsideSession = await outsider.waitFor('session');
  assert.notEqual(outsideSession.code, aSession.code);

  const payload = { kind: 'offer', sdp: { type: 'offer', sdp: 'test' } };
  a.send({ type: 'voice', to: bSession.id, signal: payload });
  const delivered = await b.waitFor('voice');
  assert.equal(delivered.from, aSession.id);
  assert.deepEqual(delivered.signal, payload);
  a.send({ type: 'voice', to: outsideSession.id, signal: payload });
  await new Promise(done => setTimeout(done, 100));
  assert.equal(outsider.messages.some(message => message.type === 'voice'), false);
});
