// Recette visuelle du monde 3D sur un salon isolé.
// Exécuter avec node scripts/recette/graphismes.js.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import { salon, waitFor } from './salon.js';

const game = await salon();
const browser = await chromium.launch(process.platform === 'darwin'
  ? { channel: 'chromium', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] }
  : { args: ['--enable-unsafe-swiftshader'] });
const errors = [];
let page;
const digest = image => createHash('sha256').update(image).digest('hex');

async function screenshot(label) {
  await page.waitForTimeout(350);
  const bytes = await page.locator('#world').screenshot();
  assert.ok(bytes.length > 20000, `${label} est trop petit pour montrer le village`);
  if (process.env.SHOTS) await page.locator('#world').screenshot({ path: `${process.env.SHOTS}/${label}.png` });
  return digest(bytes);
}

try {
  page = await browser.newPage({ viewport: { width: 1320, height: 780 } });
  page.setDefaultTimeout(18000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push([message.location().url, message.text()].filter(Boolean).join(' '));
  });
  await page.addInitScript(() => {
    window.gameState = null;
    const NativeSocket = window.WebSocket;
    window.WebSocket = class extends NativeSocket {
      constructor(...args) {
        super(...args);
        this.addEventListener('message', event => {
          if (typeof event.data !== 'string') return;
          try {
            const message = JSON.parse(event.data);
            if (message.type === 'state') window.gameState = message;
          } catch {}
        });
      }
    };
  });
  await page.goto(game.url);
  await page.waitForFunction(() => !!document.getElementById('world')?.getContext('webgl2'));
  const title = await screenshot('titre-nuit');
  for(const label of ['Boisbrume','Automne','Hiver','Forêt nocturne']){
    await page.click('#landscapeNext');
    assert.equal(await page.innerText('#landscapeName'),label);
    await page.waitForTimeout(200);
  }
  await page.click('#graphics');
  for(const key of ['eco','high','normal']){
    const choice=page.locator('[data-quality="'+key+'"]');
    await choice.click();
    assert.equal(await choice.getAttribute('aria-pressed'),'true');
    await page.waitForTimeout(230);
    assert.equal(await page.evaluate(()=>localStorage.getItem('bb-quality')),key);
  }
  await page.check('#fixedSky');
  assert.equal(await page.evaluate(()=>localStorage.getItem('bb-fixed-sky')),'1');
  await page.reload();
  await page.click('#graphics');
  assert.equal(await page.isChecked('#fixedSky'),true);
  await page.uncheck('#fixedSky');
  assert.equal(await page.evaluate(()=>localStorage.getItem('bb-fixed-sky')),'0');
  await page.click('#dismiss');
  console.log('Décors et trois niveaux de qualité graphique validés.');

  await page.click('#create');
  await page.fill('#name', 'Cleo');
  await page.click('#login button');
  await page.locator('#villageBar').waitFor({ state: 'visible' });
  const roomCode = await page.locator('#villageCode').innerText();
  await page.click('#showLobby');
  await page.locator('#lobby').waitFor({ state: 'visible' });
  assert.equal(await page.innerText('#code'), roomCode);
  assert.match(roomCode, /^[A-Z0-9]{5}$/);
  const guests = [];
  // The backend handles a real twenty-seat salon. Only one canvas is needed
  // for the visual assertions, keeping the test affordable on slower Macs.
  for (let n = 6; n < 20; n++) await page.click('[data-size="1"]');
  await page.click('#applyConfig');
  await page.waitForFunction(() => Object.values(window.gameState?.config?.counts ?? {})
    .reduce((a, b) => a + b, 0) === 20);
  for (let i = 1; i < 20; i++) guests.push(await game.client({ type: 'join', code: roomCode, name: `Ami${i}` }));
  await page.waitForFunction(() => window.gameState?.players?.length === 20);
  assert.equal(await page.locator('#joined').innerText(), '20 / 20');
  const screens = { bois: await screenshot('bois-jour') };

  for (const map of ['neige', 'automne']) {
    await page.click(`#mapOptions [data-map="${map}"]`);
    await page.click('#applyConfig');
    await page.waitForFunction(expected => window.gameState?.config?.map === expected, map);
    screens[map] = await screenshot(`${map}-jour`);
    assert.notEqual(screens[map], screens.bois, `${map} doit changer le décor`);
  }

  // A second canvas exposes the world controls without altering the game page.
  const controls = await page.evaluate(async () => {
    const { createWorld } = await import('/world.js');
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 600;
    canvas.style.cssText = 'position:fixed;left:0;top:0;width:900px;height:600px;pointer-events:none;opacity:0';
    document.body.append(canvas);
    const world = createWorld(canvas);
    const players = Array.from({ length: 20 }, (_, seat) => ({ seat, id: `seat-${seat}`, alive: true }));
    world.update({ players, playerCount: 20, me: 'seat-0', map: 'bois' });
    world.focus('seat-10');
    const peer = world.aimTarget();
    world.focus('seat-0');
    const self = world.aimTarget();
    const other = world.project('seat-5');
    const hidden = world.project('seat-0');
    canvas.remove();
    return { peer, self, other, hidden };
  });
  assert.equal(controls.peer, 'seat-10', 'La visée identifie le personnage choisi');
  assert.equal(controls.self, 'seat-0', 'La visée basse identifie le joueur');
  assert.equal(controls.hidden.visible, false, 'Le joueur local ne s’affiche pas devant lui');
  assert.ok(Number.isFinite(controls.other.x) && Number.isFinite(controls.other.y));

  await page.click('#mapOptions [data-map="bois"]');
  await page.click('#applyConfig');
  await page.waitForFunction(() => window.gameState?.config?.map === 'bois');
  await page.click('#start');
  await page.waitForFunction(() => !!window.gameState?.game);
  let night = false, day = false;
  for (let phase = 0; phase < 25 && !(night && day); phase++) {
    const state = await page.evaluate(() => window.gameState);
    if (state.game?.night && !night) {
      night = true;
      await screenshot('bois-nuit');
    }
    if (night && !state.game?.night && !day) {
      day = true;
      await screenshot('bois-aube');
    }
    if (night && day) break;
    await game.advance(Math.max(0, state.game.phaseEndsAt - state.now) + 150);
    await waitFor(() => game.clients[0]?.state?.game?.phaseStartedAt !== state.game.phaseStartedAt,
      'passage à la phase suivante');
  }
  assert.ok(night && day, 'Le monde doit traverser une nuit et une aube');
  assert.deepEqual(errors, []);
  console.log('Graphismes validés, titre nocturne, 20 joueurs, trois cartes, nuit, aube et visée 3D.');
  console.log(`Empreinte du titre ${title.slice(0, 12)}, captures bois ${screens.bois.slice(0, 12)}, hiver ${screens.neige.slice(0, 12)}, automne ${screens.automne.slice(0, 12)}.`);
} finally {
  await browser.close();
  game.close();
}
