import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

test('Voice applies ICE servers and relay controls without leaking across channels', { timeout: 20000 }, async t => {
  const source = await readFile(new URL('../public/voice.js', import.meta.url));
  const server = createServer((request, response) => {
    response.writeHead(200, { 'Content-Type': request.url === '/voice.js' ? 'text/javascript' : 'text/html' });
    response.end(request.url === '/voice.js' ? source : '<button id="start">Activer</button>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const browser = await chromium.launch({ args: [
    '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
    '--autoplay-policy=no-user-gesture-required',
  ] });
  t.after(() => browser.close());
  const context = await browser.newContext({ permissions: ['microphone'] });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.evaluate(async () => {
    const original = window.RTCPeerConnection;
    window.peerConfigurations = [];
    window.RTCPeerConnection = class extends original {
      constructor(config) { super(config); window.peerConfigurations.push(config); }
    };
    const originalGet = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.microphoneRequests = 0;
    navigator.mediaDevices.getUserMedia = (...args) => {
      window.microphoneRequests++;
      return originalGet(...args);
    };
    const { createVoice } = await import('/voice.js');
    window.statuses = [];
    window.speakers = [];
    window.streams = [];
    window.signals = [];
    window.voice = createVoice({
      send: value => window.signals.push(value),
      status: value => window.statuses.push(value),
      speaking: ids => window.speakers.push(ids),
      onSpeech: shapes => { window.shapes = Object.fromEntries(shapes); },
      onStream: value => window.streams.push(value),
    });
    document.getElementById('start').onclick = () => window.voice.toggle();
    window.base = {
      type: 'state', code: 'ABCDE', me: 'a', solo: false, voiceChannel: 'village',
      voicePeers: ['b'], players: [
        { id: 'a', name: 'Aline', online: true },
        { id: 'b', name: 'Basile', online: true },
      ],
      game: { me: { alive: true } },
    };
  });
  await page.evaluate(() => window.voice.update({ ...window.base,
    iceServers: [{ urls: 'stun:127.0.0.1:3478' }],
  }));
  assert.deepEqual(await page.evaluate(() => window.peerConfigurations[0].iceServers),
    [{ urls: 'stun:127.0.0.1:3478' }]);
  await page.evaluate(() => window.voice.update({ ...window.base,
    iceServers: [{ urls: 'stun:127.0.0.1:3479' }],
  }));
  assert.equal(await page.evaluate(() => window.peerConfigurations.length), 1);
  await page.evaluate(() => window.voice.update({ ...window.base,
    voiceRelay: true, canRelaySpeak: true, voicePeers: [], voiceKey: 1,
  }));
  assert.equal(await page.evaluate(() => window.peerConfigurations.length), 1,
    'Le mode relais ne doit créer aucun pair WebRTC');
  const devices = await page.evaluate(() => window.voice.devices());
  assert.ok(devices.length > 0, 'Le navigateur fournit au moins un micro de test');
  await page.locator('#start').click();
  await page.waitForFunction(() => window.statuses.at(-1)?.active);
  assert.equal(await page.evaluate(() => window.streams.at(-1)?.getAudioTracks().length), 1);
  assert.equal(await page.evaluate(() => window.microphoneRequests), 1);
  await page.evaluate(() => window.voice.setPushToTalk(true));
  assert.equal(await page.evaluate(() => window.statuses.at(-1).transmitting), false);
  await page.evaluate(() => window.voice.talk(true));
  assert.equal(await page.evaluate(() => window.statuses.at(-1).transmitting), true);
  await page.evaluate(() => window.voice.talk(false));
  assert.equal(await page.evaluate(() => window.statuses.at(-1).transmitting), false);
  await page.evaluate(id => window.voice.setInput(id), devices[0].deviceId);
  await page.waitForFunction(() => window.microphoneRequests === 2 && window.statuses.at(-1)?.active);
  assert.equal(await page.evaluate(() => window.statuses.at(-1).inputId), devices[0].deviceId);
  assert.equal(await page.evaluate(() => window.statuses.at(-1).transmitting), false,
    'Le nouveau micro respecte le mode appuyer pour parler');

  await page.evaluate(async () => {
    const audio = new AudioContext();
    await audio.resume();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const destination = audio.createMediaStreamDestination();
    gain.gain.value = .4;
    oscillator.connect(gain).connect(destination);
    oscillator.start();
    window.syntheticAudio = { audio, oscillator, gain, stream: destination.stream };
    window.voice.setRemoteStream('b', destination.stream);
  });
  await page.waitForFunction(() => window.shapes.b?.level > .8 && window.shapes.b.spread < .2);
  await page.evaluate(() => {
    window.syntheticAudio.gain.gain.value = .065;
    window.syntheticAudio.oscillator.frequency.value = 2100;
  });
  await page.waitForFunction(() => window.shapes.b?.level > .1 && window.shapes.b.level < .65 && window.shapes.b.spread > .8);
  await page.evaluate(() => { window.syntheticAudio.gain.gain.value = 0; });
  await page.waitForFunction(() => window.shapes.b?.level === 0 && window.speakers.at(-1).includes('b'));
  await page.evaluate(() => {
    window.voice.setRemoteStream('b', null);
    window.syntheticAudio.gain.gain.value = .4;
    window.voice.setRemoteStream('mask-22', window.syntheticAudio.stream);
  });
  await page.waitForFunction(() => window.speakers.some(ids => ids.includes('mask-22')), undefined, { timeout: 5000 });
  assert.deepEqual(await page.evaluate(() => window.shapes), {}, 'Aucune bouche ne doit identifier une voix anonyme');
  await page.evaluate(() => window.voice.setPeer('mask-22', { volume: .25, muted: true }));
  assert.deepEqual(await page.evaluate(() => {
    const audio = document.querySelector('audio[data-voice-peer="mask-22"]');
    return [audio.volume, audio.muted];
  }), [.25, true]);
  await page.waitForFunction(() => !window.speakers.at(-1)?.includes('mask-22'));
  await page.evaluate(() => window.voice.update({ ...window.base,
    voiceRelay: true, canRelaySpeak: true, voicePeers: [], voiceKey: 1, chat: [{ text: 'Bonjour' }],
  }));
  assert.equal(await page.evaluate(() => !!document.querySelector('audio[data-voice-peer="mask-22"]')), true,
    'Un état courant ne doit pas couper le locuteur anonymisé');
  await page.evaluate(() => window.voice.update({ ...window.base,
    voiceRelay: true, canRelaySpeak: false, voiceChannel: null, voiceKey: 2, voicePeers: [],
  }));
  await page.waitForFunction(() => window.statuses.at(-1)?.active === false);
  assert.equal(await page.evaluate(() => window.streams.at(-1)), null);
  assert.equal(await page.evaluate(() => !!document.querySelector('audio[data-voice-peer="mask-22"]')), false);
  assert.equal(await page.evaluate(() => window.microphoneRequests), 2,
    'Le changement de canal ne doit pas rouvrir le micro');
  await page.evaluate(() => window.voice.toggle());
  assert.equal(await page.evaluate(() => window.microphoneRequests), 2,
    'L’écoute anonyme ne doit pas demander le micro');
  await page.evaluate(() => window.voice.setRemoteStream('mask-23', window.syntheticAudio.stream));
  assert.equal(await page.evaluate(() => !!document.querySelector('audio[data-voice-peer="mask-23"]')), true,
    'L’écoute seule anonyme reste possible');
  await page.evaluate(() => { window.voice.close(); window.syntheticAudio.oscillator.stop(); window.syntheticAudio.audio.close(); });
  assert.equal(await page.evaluate(() => document.querySelectorAll('audio[data-voice-peer]').length), 0);
});
