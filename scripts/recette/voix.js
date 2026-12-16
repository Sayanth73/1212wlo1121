// Two real Chromium clients and an isolated game server. Run with
// node scripts/recette/voix.js after the voice controls are installed.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { salon } from './salon.js';
import {readFile} from 'node:fs/promises';

// Optional end-to-end test on a fresh instance started with NO_OPEN=1.
// The private host link is read only from the launcher's redirected output.
const internet=process.env.BB_TEST_LAUNCH_LOG;
let invitation;
const game=internet?{url:(await readFile(internet,'utf8')).match(/http:\/\/127\.0\.0\.1:\d+\/#hote=[a-f0-9]+/)?.[0],close(){}}:await salon();
if(!game.url)throw Error('Le lanceur ne fournit pas encore de lien privé.');
const browser = await chromium.launch({
  args: [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    '--autoplay-policy=no-user-gesture-required',
    ...(process.platform === 'darwin' ? ['--use-angle=metal', '--ignore-gpu-blocklist'] : []),
  ],
});
const errors = [];
const pages = [];

async function person(name, code) {
  const context = await browser.newContext({ permissions: ['microphone'] });
  const page = await context.newPage();
  pages.push(page);
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async link=>{window.invitation=link;}}});
    window.microphoneRequests = 0;
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (...args) => {
      window.microphoneRequests++;
      const stream = await original(...args);
      window.localMicrophone = stream;
      return stream;
    };
    window.latestGameState = null;
    const OriginalSocket = window.WebSocket;
    window.WebSocket = class extends OriginalSocket {
      constructor(...args) {
        super(...args);
        this.addEventListener('message', event => {
          if (typeof event.data !== 'string') return;
          try {
            const message = JSON.parse(event.data);
            if (message.type === 'state') window.latestGameState = message;
          } catch {}
        });
      }
    };
  });
  if(internet){
    page.setDefaultTimeout(35000);
    try{await page.goto(code ? invitation : game.url,{waitUntil:'domcontentloaded'});}
    catch {throw Error('Échec du chargement du jeu à distance.');}
  }else await page.goto(game.url + (code ? '/?salon=' + code : '/'));
  if (!code) await page.click('#create');
  else if (!await page.locator('#login').count()) await page.click('#join');
  await page.fill('#name', name);
  if(code) assert.equal(await page.inputValue('#roomCode'),code);
  await page.click('#login button');
  await page.locator('#villageBar').waitFor({ state: 'visible' });
  return page;
}

async function peakFromRemote(page, speakerId) {
  return page.evaluate(async id => {
    const element = document.querySelector(`audio[data-voice-peer="${CSS.escape(id)}"]`);
    if (!element?.srcObject) return { peak: 0, live: false };
    const track = element.srcObject.getAudioTracks()[0];
    const context = new AudioContext();
    const source = context.createMediaStreamSource(element.srcObject);
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    source.connect(analyser);
    await context.resume();
    const values = new Float32Array(analyser.fftSize);
    let peak = 0;
    for (let sample = 0; sample < 30; sample++) {
      await new Promise(resolve => setTimeout(resolve, 40));
      analyser.getFloatTimeDomainData(values);
      for (const value of values) peak = Math.max(peak, Math.abs(value));
    }
    source.disconnect();
    await context.close();
    return { peak, live: track.readyState === 'live' };
  }, speakerId);
}

try {
  const host = await person('Cléo');
  const relay=!!internet||process.env.DIRECT!=='1';
  if(internet){
    await host.locator('#inviteVillage').click();
    invitation=await host.evaluate(()=>window.invitation);
    assert.ok(invitation.startsWith('https://')&&invitation.includes('#invitation='));
    assert.ok(!invitation.includes('#hote='));
  }else if(relay){
    await host.click('#showLobby');
    await host.locator('#relay').check();
    await host.locator('#applyConfig').click();
    await host.waitForFunction(() => window.latestGameState?.config?.relay === true);
    await host.click('#seeVillage');
  }
  const code = (await host.locator('#villageCode').innerText()).trim();
  const guest = await person('Jules', code);
  if(internet){
    assert.ok(await guest.evaluate(()=>window.isSecureContext && !location.hash && window.latestGameState.internet));
    console.log('Invitation HTTPS, connexion WSS et entrée distante validées.');
  }
  await guest.waitForFunction(enabled => window.latestGameState?.voiceRelay === enabled,relay);
  const hostId = await host.evaluate(() => window.latestGameState?.me);
  const guestId = await guest.evaluate(() => window.latestGameState?.me);
  assert.ok(hostId && guestId && hostId !== guestId);
  assert.equal(await guest.evaluate(() => window.microphoneRequests), 0);

  await host.locator('#mic').click();
  await host.waitForFunction(() => window.localMicrophone?.getAudioTracks()[0]?.readyState === 'live');
  await guest.waitForFunction(id => document.querySelector(`audio[data-voice-peer="${CSS.escape(id)}"]`)?.srcObject,
    hostId, { timeout: 15000 });
  const received = await peakFromRemote(guest, hostId);
  assert.equal(received.live, true, 'Le flux audio est vivant chez le destinataire');
  assert.ok(received.peak > .004, `Le signal reçu a une amplitude mesurable (${received.peak})`);
  assert.equal(await guest.evaluate(() => window.microphoneRequests), 0,
    'Écouter une autre personne ne doit pas déclencher le micro');
  console.log('Deux navigateurs, son '+(relay?'relayé':'direct')+' et lecture sans ouvrir le micro validés.');

  await host.locator('#voiceSettings').click();
  await host.waitForFunction(()=>document.querySelector('#talkers').textContent.includes('Toi'));
  const mixer=host.locator('#mix button');
  await mixer.click();
  assert.equal(await mixer.getAttribute('aria-pressed'),'true');
  assert.equal(await host.locator('#mix input').isDisabled(),true);
  await mixer.click();
  await host.locator('#pushTalk').check();
  if(process.env.SHOTS){
    for(const [width,height] of [[1280,800],[390,844]]) {
      await host.setViewportSize({width,height});
      await host.screenshot({path:process.env.SHOTS+'/voix-'+width+'.jpg',quality:90});
    }
    await host.setViewportSize({width:1280,height:800});
  }
  await host.locator('#dismiss').click();
  await host.waitForFunction(() => window.localMicrophone.getAudioTracks()[0].enabled === false);
  await host.evaluate(() => document.activeElement?.blur());
  await host.keyboard.down('v');
  await host.waitForFunction(() => window.localMicrophone.getAudioTracks()[0].enabled === true);
  await host.keyboard.up('v');
  await host.waitForFunction(() => window.localMicrophone.getAudioTracks()[0].enabled === false);
  console.log('Appuyer pour parler coupe et rétablit la piste audio seulement pendant V.');

  await guest.locator('#exit').click();
  await guest.locator('#leave').click();
  await guest.waitForFunction(id => !document.querySelector(`audio[data-voice-peer="${CSS.escape(id)}"]`), hostId);
  assert.deepEqual(errors, []);
  console.log('Le départ du salon retire la piste reçue.');
} finally {
  await Promise.allSettled(pages.map(page => page.context().close()));
  await browser.close();
  game.close();
}
