// Recette des contrôles PC et tactiles avec un état de partie déterministe.
// Lancer : node scripts/recette/pointage.js
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env.GAME_URL || 'http://127.0.0.1:4175';
const election = JSON.parse(await readFile(new URL('./pointage-state.json', import.meta.url), 'utf8'));
election.game.selected = null;

const browser = await chromium.launch(process.platform === 'darwin'
  ? { channel: 'chromium', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] }
  : { args: ['--enable-unsafe-swiftshader'] });
const errors = [];

async function open({ touch = false, simulateLock = false } = {}) {
  const page = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    hasTouch: touch,
    isMobile: touch,
  });
  page.setDefaultTimeout(7000);
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(({ simulateLock }) => {
    localStorage.setItem('nick', 'Camille');
    localStorage.setItem('sound', 'off');
    window.sent = [];
    window.WebSocket = class {
      static OPEN = 1;
      readyState = 1;
      constructor() { window.socket = this; setTimeout(() => this.onopen?.(), 25); }
      send(raw) { window.sent.push(JSON.parse(raw)); }
    };
    if (simulateLock) {
      let target = null;
      Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => target });
      HTMLCanvasElement.prototype.requestPointerLock = function () {
        target = this;
        document.dispatchEvent(new Event('pointerlockchange'));
        return Promise.resolve();
      };
      Document.prototype.exitPointerLock = function () {
        target = null;
        document.dispatchEvent(new Event('pointerlockchange'));
      };
    }
  }, { simulateLock });
  await page.goto(base + '/');
  await page.waitForFunction(() => window.socket?.onmessage);
  await page.evaluate(state => socket.onmessage({ data: JSON.stringify(state) }), election);
  await page.locator('#phaseTitle').getByText('Élection du capitaine').waitFor();
  await page.waitForTimeout(300);
  return page;
}

const actions = page => page.evaluate(() => window.sent.filter(item => item.type === 'act'));
const aim = page => page.locator('#cross').getAttribute('data-aim-id');

try {
  const pc = await open({ simulateLock: true });
  const canvas = pc.locator('#world');
  assert.equal(await pc.isVisible('#targetScroller'), false, 'Le bandeau ne doit pas occuper le bureau');
  await canvas.click({ position: { x: 600, y: 500 } });
  await pc.waitForFunction(() => document.pointerLockElement === document.querySelector('#world'));
  assert.equal((await actions(pc)).length, 0, 'Le premier clic entre en visée sans voter');
  console.log('PC : premier clic, verrouillage et absence de vote validés.');

  const before = await aim(pc);
  await pc.evaluate(() => {
    const movement = new MouseEvent('mousemove', { bubbles: true });
    Object.defineProperties(movement, { movementX: { value: 0 }, movementY: { value: 530 } });
    document.dispatchEvent(movement);
  });
  await pc.waitForTimeout(200);
  const after = await aim(pc);
  assert.ok(after, 'Regarder en bas doit choisir automatiquement un joueur');
  assert.notEqual(after, before, 'La visée doit réagir au déplacement de la souris');
  assert.equal(await pc.locator('#cross').evaluate(el => el.classList.contains('ready')), true);
  assert.ok((await pc.locator('#aimName').innerText()).trim(), 'Le nom de la cible doit être affiché');
  await pc.mouse.down();
  await pc.mouse.up();
  await pc.waitForFunction(() => window.sent.some(item => item.type === 'act'));
  assert.equal((await actions(pc)).at(-1).action.target, after, 'Le clic doit voter pour la cible visée');
  console.log('PC : visée basse et clic gauche validés.');

  await pc.keyboard.press('Escape');
  await pc.waitForFunction(() => !document.pointerLockElement);
  assert.equal(await pc.locator('#modal').evaluate(el => el.open), false, 'Échap libère la souris sans ouvrir le menu');
  await pc.keyboard.press('Digit1');
  await pc.waitForFunction(() => window.sent.filter(item => item.type === 'act').length >= 2);
  assert.equal((await actions(pc)).at(-1).action.target, election.game.eligible[0]);
  const visibleName = pc.locator('#labels .tag:not([hidden]):not([disabled])').first();
  await visibleName.waitFor();
  const labelId = await visibleName.getAttribute('data-id');
  await visibleName.click();
  await pc.waitForFunction(() => window.sent.filter(item => item.type === 'act').length >= 3);
  assert.equal((await actions(pc)).at(-1).action.target, labelId, 'Un nom visible doit rester cliquable sans lock');
  assert.equal(await pc.evaluate(() => !!document.pointerLockElement), false);
  const lookBeforeKeys = (await pc.evaluate(() => window.sent.filter(item => item.type === 'look'))).at(-1)?.yaw;
  await pc.keyboard.down('ArrowRight');
  await pc.waitForTimeout(900);
  await pc.keyboard.up('ArrowRight');
  const lookAfterKeys = (await pc.evaluate(() => window.sent.filter(item => item.type === 'look'))).at(-1)?.yaw;
  assert.notEqual(lookAfterKeys, lookBeforeKeys, 'La flèche droite doit orienter la vue');
  await pc.keyboard.down('ArrowDown');
  await pc.waitForTimeout(900);
  await pc.keyboard.up('ArrowDown');
  await pc.waitForFunction(() => document.querySelector('#cross').dataset.aimId);
  const aimedAfterKeys = await aim(pc);
  await pc.evaluate(() => document.activeElement?.blur());
  await pc.keyboard.press('Space');
  await pc.waitForFunction(() => window.sent.filter(item => item.type === 'act').length >= 4);
  assert.equal((await actions(pc)).at(-1).action.target, aimedAfterKeys, 'Espace confirme la cible sous le viseur');
  console.log('PC : Échap, chiffre 1, nom cliquable, flèches et Espace validés.');
  // Use the actual reticle and outgoing gaze, without exposing the camera to the page.
  const phase = async (name, night, canAct) => {
    const next = structuredClone(election);
    Object.assign(next.game, {phase:name, night, canAct, awake:canAct});
    await pc.evaluate(state => socket.onmessage({data:JSON.stringify(state)}), next);
  };
  const move = (x,y) => pc.evaluate(([movementX,movementY]) =>
    document.dispatchEvent(new MouseEvent('mousemove',{movementX,movementY})), [x,y]);
  const lock = async () => {
    if (!await pc.evaluate(() => !!document.pointerLockElement)) await pc.click('#aimLock');
  };
  await pc.keyboard.press('r');
  await lock();
  await move(0,500);
  await pc.waitForFunction(id => document.querySelector('#cross').dataset.aimId === id,election.me);
  await phase('wolves',true,true);
  await pc.waitForTimeout(120);
  assert.equal(await aim(pc),election.me,'La caméra reste inclinée au réveil nocturne');
  await move(220,0);
  await pc.evaluate(() => { window.sent=[]; });
  await phase('witch',true,false);
  await phase('dawn',false,false);
  await phase('captain',false,true);
  await lock();
  await phase('vote',false,true);
  await pc.waitForTimeout(400);
  assert.equal(await aim(pc),election.me,'La caméra garde son inclinaison après la nuit et les votes');
  assert.equal(await pc.evaluate(() => sent.some(m=>m.type==='look')),false,'Le regard privé ne doit pas être publié au changement de phase');
  await move(40,0);
  await pc.waitForFunction(() => sent.some(m=>m.type==='look'));
  assert.ok(Math.abs(await pc.evaluate(() => sent.find(m=>m.type==='look').yaw)-.65)<.001,
    'La rotation horizontale est conservée');
  await pc.keyboard.press('r');
  await pc.waitForFunction(id => document.querySelector('#cross').dataset.aimId !== id,election.me);
  console.log('Caméra conservée de nuit, à l’aube et au vote, recentrage manuel validé.');
  await pc.close();

  const fallback = await open();
  await fallback.locator('#world').click({ position: { x: 600, y: 500 } });
  await fallback.waitForFunction(() => !!document.pointerLockElement || !!document.querySelector('#game.freeAim'));
  const native = await fallback.evaluate(() => !!document.pointerLockElement);
  assert.equal((await actions(fallback)).length, 0, 'Le premier clic de repli ne vote pas');
  if (native) {
    await fallback.keyboard.down('ArrowDown');
  } else await fallback.mouse.move(640, 760);
  await fallback.waitForFunction(id => document.querySelector('#cross').dataset.aimId === id, election.game.me.id);
  if (native) await fallback.keyboard.up('ArrowDown');
  assert.equal(await aim(fallback), election.game.me.id, 'Regarder ses pieds en repli vise soi-même');
  await fallback.mouse.down();
  await fallback.mouse.up();
  await fallback.waitForFunction(() => window.sent.some(item => item.type === 'act'));
  assert.equal((await actions(fallback)).at(-1).action.target, election.game.me.id);
  await fallback.keyboard.press('Escape');
  await fallback.waitForFunction(() => !document.pointerLockElement && !document.querySelector('#game.freeAim'));
  assert.equal(await fallback.locator('#modal').evaluate(el => el.open), false);
  await fallback.keyboard.press('Enter');
  await fallback.locator('#journal.open').waitFor();
  await fallback.keyboard.press('Escape');
  await fallback.locator('#journal:not(.open)').waitFor();
  console.log(native ? 'Verrouillage natif' : 'Visée de secours', '• auto-ciblage, vote, Échap et journal validés.');
  await fallback.close();

  const mobile = await open({ touch: true });
  assert.equal(await mobile.isVisible('#targetScroller'), true, 'Le bandeau reste accessible au toucher');
  const first = mobile.locator('#targets button[data-id]').first();
  const id = await first.getAttribute('data-id');
  await first.tap();
  await mobile.waitForFunction(() => window.sent.some(item => item.type === 'act'));
  assert.equal((await actions(mobile)).at(-1).action.target, id);
  assert.equal(await mobile.evaluate(() => !!document.pointerLockElement), false);
  console.log('Tactile : bandeau, vote et absence de verrouillage validés.');
  await mobile.close();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
