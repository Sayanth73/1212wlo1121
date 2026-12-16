// Real server, six private sessions, two controlled via Chromium. No roles forced.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { salon, waitFor } from './recette/salon.js';

const s = await salon();
const errors = [];
const browser = await chromium.launch({headless: !process.env.HEADED, ...(process.platform === 'darwin'
  ? { channel: 'chromium', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] }
  : { args: ['--enable-unsafe-swiftshader'] })});
async function resume(client) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(6000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('websocket', ws => ws.on('framereceived', ({payload}) => {
    const m = JSON.parse(payload);
    if (m.type === 'state') client.state = m;
    if (m.type === 'error') errors.push(m.message);
  }));
  await page.addInitScript(({code, token}) => {
    sessionStorage.setItem('session',JSON.stringify({code,token}));
  }, client.session);
  await page.goto(s.url);
  await page.waitForSelector('#phaseTitle');
  return page;
}
async function capture(page, label) {
  if (!process.env.SHOTS) return;
  await sleep(220);
  await page.screenshot({path:process.env.SHOTS+'/'+label+'.jpg',quality:93});
}
try {
  const host = await s.open(['Camille','Léon','Romy','Cléo','Sami','Maël'], {
    counts: {wolf:1,witch:1,villager:4}, placement:'ordered'
  });
  host.send({type:'start'});
  await waitFor(() => s.clients.every(c => c.state.game?.phase === 'role'),'distribution');
  const role = name => s.clients.find(c => c.state.game.me.role === name);
  const wolf = role('wolf'), witch = role('witch'), villager = role('villager');
  const w = await resume(wolf);
  assert.equal((await s.next(villager)).phase,'wolves');
  await w.waitForSelector('#aimLock');
  await w.mouse.click(404,150);
  await w.waitForFunction(() => !!document.pointerLockElement || !!document.querySelector('#game.freeAim'));
  const native = await w.evaluate(() => !!document.pointerLockElement);
  console.log(native ? 'Souris verrouillée' : 'Visée à la souris sans verrouillage natif');
  assert.equal(wolf.state.game.selected,null);
  await capture(w,'meute');
  await w.mouse.move(native ? 404 : 720,836,{steps:20});
  await w.waitForFunction(id => document.querySelector('#cross').dataset.aimId === id, wolf.id);
  const click = async () => {
    await w.mouse.down(); await w.mouse.up();
  };
  await click();
  await waitFor(() => wolf.state.game.selected === wolf.id,'auto-vote');
  await capture(w,'auto-vote');
  await click();
  await waitFor(() => !wolf.state.game.selected,'annulation');
  await click();
  await waitFor(() => wolf.state.game.selected === wolf.id,'second auto-vote');
  assert.deepEqual(villager.state.game.wolfVotes,[]);
  assert.equal(villager.state.game.players.some(p=>p.votes),false);
  console.log('Visée et auto-vote du loup avec annulation, scrutin secret validé.');
  assert.equal((await s.next(villager)).phase,'witch');
  await w.waitForFunction(() => !document.pointerLockElement && !document.querySelector('#game.freeAim'));
  const p = await resume(witch);
  assert.equal(witch.state.game.wolfTarget,wolf.id);
  assert.equal(witch.state.game.players.find(other => other.id === wolf.id).publicRole,null);
  assert.deepEqual(witch.state.game.wolfVotes,[]);
  await p.waitForSelector('[data-action="save"]');
  await capture(p,'potion');
  await p.click('[data-action="save"]');
  await waitFor(() => witch.state.game.me.witchLife === false,'potion consommée');
  assert.equal((await s.next(villager)).phase,'dawn');
  await waitFor(() => wolf.state.game.phase === 'dawn','réveil de la meute');
  assert.equal(wolf.state.game.me.alive,true);
  assert.deepEqual(villager.state.game.lastDeaths,[]);
  await capture(p,'aube');
  assert.deepEqual(errors,[]);
  console.log('La Sorcière voit le nom sans connaître le rôle, sauve le loup et perd sa potion.');
} finally {
  s.close();
  await browser.close();
}
