import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { salon, waitFor } from '../scripts/recette/salon.js';

const names = ['Ada','Basile','Cléo','Dino','Eli','Fanny','Gabin','Hana','Iris','Jules'];
const packet = (key, byte = 0x55) => {
  const frame = Buffer.alloc(644, byte);
  frame.writeUInt32BE(key >>> 0);
  return frame;
};
const speaker = frame => frame.subarray(4, 20).toString('ascii').replaceAll('\0', '');
function reset(clients) { for (const client of clients) client.audio.length = 0; }
async function arrives(sender, receivers, clients, key = sender.state.voiceKey) {
  reset(clients);
  sender.ws.send(packet(key));
  await waitFor(() => receivers.every(client => client.audio.length === 1), 'trame audio relayée');
  await sleep(60);
  for (const client of clients) assert.equal(client.audio.length, receivers.includes(client) ? 1 : 0,
    'Routage inattendu vers ' + client.state.game?.me?.name);
}
async function rejected(sender, clients, key) {
  reset(clients);
  sender.ws.send(packet(key));
  await sleep(85);
  assert.ok(clients.every(client => client.audio.length === 0), 'Trame périmée transmise');
}

test('Routage vocal binaire réel, couples, espionne et Médium sans divulgation', { timeout: 35000 }, async t => {
  const s = await salon();
  t.after(s.close);
  const config = { counts: { wolf: 2, girl: 1, medium: 1, cupid: 2, villager: 4 },
    relay: true, maskedVoices: true };
  const host = await s.open(names, config);
  const clients = s.clients;
  assert.ok(clients.every(c => c.state.voiceRelay && c.state.voiceChannel === 'lobby'));
  assert.ok(clients.every(c => c.state.canRelaySpeak));
  const lobbyKey = host.state.voiceKey;
  await arrives(host, clients.filter(c => c !== host), clients);
  assert.equal(speaker(clients[1].audio[0]), host.id);
  await rejected(host, clients, lobbyKey ^ 1);
  reset(clients);
  host.ws.send(Buffer.alloc(643));
  await sleep(70);
  assert.ok(clients.every(c => c.audio.length === 0), 'Une trame mal formée ne traverse pas le relais');
  for (let i = 0; i < 25; i++) host.ws.send(packet(lobbyKey, i));
  await sleep(100);
  assert.ok(clients[1].audio.length > 0 && clients[1].audio.length < 25,
    'Le débit binaire est limité par le serveur');
  await sleep(500);
  await arrives(host, clients.filter(c => c !== host), clients);

  host.send({ type: 'start' });
  await waitFor(() => clients.every(c => c.state.game?.phase === 'role'));
  assert.ok(clients.every(c => c.state.voiceChannel === null && !c.state.canRelaySpeak));
  await rejected(host, clients, lobbyKey);
  const byRole = role => clients.filter(c => c.state.game.me.role === role);
  const cupids = byRole('cupid');
  const [firstWolf, secondWolf] = byRole('wolf');
  const [girl] = byRole('girl');
  const [medium] = byRole('medium');
  const villagers = byRole('villager');
  assert.ok(cupids.length === 2 && firstWolf && secondWolf && girl && medium && villagers.length === 4);

  await s.next();
  assert.equal(host.state.game.phase, 'cupid');
  const firstCupid = cupids.find(c => c.state.game.canAct);
  assert.ok(firstCupid);
  for (const target of villagers.slice(0, 2)) {
    const before = firstCupid.states;
    firstCupid.send({ type: 'act', action: { type: 'vote', target: target.id } });
    await waitFor(() => firstCupid.states > before || firstCupid.errors.length, 'choix Cupidon');
    assert.deepEqual(firstCupid.errors, []);
  }
  await s.next();
  assert.equal(host.state.game.phase, 'cupid');
  const secondCupid = cupids.find(c => c.state.game.canAct);
  assert.ok(secondCupid && secondCupid !== firstCupid);
  for (const target of villagers.slice(2)) {
    const before = secondCupid.states;
    secondCupid.send({ type: 'act', action: { type: 'vote', target: target.id } });
    await waitFor(() => secondCupid.states > before || secondCupid.errors.length, 'choix second Cupidon');
    assert.deepEqual(secondCupid.errors, []);
  }
  await s.next();
  assert.equal(host.state.game.phase, 'wolves');
  villagers[0].send({type:'whisper', enabled:true});
  await waitFor(()=>villagers[1].state.partnerWaiting);
  assert.deepEqual(villagers[0].state.voicePeers, []);
  assert.equal(villagers[0].state.canRelaySpeak,false);
  const waitingKey=villagers[0].state.voiceKey;
  assert.ok(clients.every(c=>c===villagers[1]||!c.state.partnerWaiting));
  await rejected(villagers[0], clients, villagers[0].state.voiceKey);
  for (const c of villagers.slice(1)) c.send({ type: 'whisper', enabled: true });
  await waitFor(() => villagers.every(c => c.state.voiceChannel === 'lovers'));
  for (let i = 0; i < 4; i += 2) {
    assert.deepEqual(villagers[i].state.voicePeers, [villagers[i + 1].id]);
    assert.deepEqual(villagers[i + 1].state.voicePeers, [villagers[i].id]);
  }
  const pairKey = villagers[0].state.voiceKey;
  assert.equal(villagers[0].state.canRelaySpeak,true);
  assert.notEqual(waitingKey,pairKey);
  await rejected(villagers[0],clients,waitingKey);
  await arrives(villagers[0], [villagers[1]], clients);
  assert.equal(speaker(villagers[1].audio[0]), villagers[0].id);
  await arrives(villagers[2], [villagers[3]], clients);
  await rejected(villagers[0], clients, pairKey ^ 1);
  for (const c of villagers) c.send({ type: 'whisper', enabled: false });
  await waitFor(() => villagers.every(c => c.state.voiceChannel === null));
  await rejected(villagers[0], clients, pairKey);

  assert.equal(firstWolf.state.voiceChannel, 'wolves');
  assert.equal(girl.state.canRelaySpeak, false);
  assert.equal(girl.state.maskedListen, true);
  await arrives(firstWolf, [secondWolf, girl], clients);
  assert.equal(speaker(secondWolf.audio[0]), firstWolf.id);
  assert.match(speaker(girl.audio[0]), /^mask-/);
  assert.notDeepEqual(girl.audio[0].subarray(20), secondWolf.audio[0].subarray(20),
    'L’espionne ne reçoit pas les mêmes échantillons que la meute');
  await rejected(girl, clients, girl.state.voiceKey);

  const victim = villagers[0];
  for (const wolf of [firstWolf, secondWolf]) wolf.send({ type: 'act', action: { type: 'vote', target: victim.id } });
  await waitFor(() => firstWolf.state.game.players.find(p => p.id === victim.id).votes === 2);
  await s.next();
  assert.equal(host.state.game.phase, 'dawn');
  assert.equal(victim.state.game.me.alive, false);
  assert.equal(victim.state.voiceChannel, 'dead');
  for (let i = 0; i < 10 && host.state.game.phase !== 'wolves'; i++) await s.next();
  assert.equal(host.state.game.phase, 'wolves');
  assert.equal(medium.state.voiceChannel, 'dead');
  assert.equal(medium.state.maskedSpeaker, true);
  const dead = clients.filter(c => !c.state.game.me.alive);
  await arrives(medium, dead, clients);
  for (const person of dead) assert.match(speaker(person.audio[0]), /^mask-/);
  await arrives(victim, [medium, ...dead.filter(c => c !== victim)], clients);
  assert.equal(speaker(medium.audio[0]), victim.id);
  assert.deepEqual(clients.flatMap(c => c.errors), []);
});
