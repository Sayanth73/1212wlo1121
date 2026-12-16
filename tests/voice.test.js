import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

test('WebRTC receives peer audio without opening the listener microphone, then stops on death', { timeout: 20000 }, async t => {
  const moduleBytes = await readFile(new URL('../public/voice.js', import.meta.url));
  const server = createServer((request, response) => {
    if (request.url === '/voice.js') {
      response.writeHead(200, { 'Content-Type': 'text/javascript' });
      response.end(moduleBytes);
    } else {
      response.writeHead(200, { 'Content-Type': 'text/html' });
      response.end('<button id="microphone">Microphone</button>');
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const browser = await chromium.launch({ headless: true, args: [
    '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
    '--autoplay-policy=no-user-gesture-required',
  ] });
  t.after(() => browser.close());
  const context = await browser.newContext({ permissions: ['microphone'] });
  const a = await context.newPage();
  const b = await context.newPage();
  const address = `http://127.0.0.1:${server.address().port}`;
  await Promise.all([a.goto(address), b.goto(address)]);
  const pages = { a, b };
  for (const [id, page] of Object.entries(pages)) {
    await page.exposeFunction('relayVoice', async message => {
      const destination = pages[message.to];
      if (destination) await destination.evaluate(incoming => window.voice.receive(incoming),
        { type: 'voice', from: id, channel: message.channel, signal: message.signal });
    });
    await page.evaluate(async id => {
      const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      window.microphoneRequests = 0;
      navigator.mediaDevices.getUserMedia = (...args) => {
        window.microphoneRequests++;
        return original(...args);
      };
      const { createVoice } = await import('/voice.js');
      window.voiceStatuses = [];
      window.voiceMessages = [];
      window.voiceSpeakers = [];
      window.localStreams = [];
      window.voice = createVoice({
        send: message => window.relayVoice(message),
        notify: message => window.voiceMessages.push(message),
        status: value => window.voiceStatuses.push(value),
        speaking: ids => window.voiceSpeakers.push(ids),
        onStream: stream => window.localStreams.push(stream),
      });
      document.getElementById('microphone').addEventListener('click', () => window.voice.toggle());
      window.room = {
        code: 'ABCDE', me: id, solo: false, voiceChannel: 'village', voicePeers: ['a', 'b'],
        players: [{ id: 'a', name: 'Aline', online: true }, { id: 'b', name: 'Basile', online: true }],
        game: { me: { alive: true } },
      };
    }, id);
  }
  await b.evaluate(() => window.voice.update(window.room));
  await a.evaluate(() => window.voice.update(window.room));
  await a.waitForTimeout(200);
  assert.equal(await a.evaluate(() => window.microphoneRequests), 0);
  assert.equal(await b.evaluate(() => window.microphoneRequests), 0);
  await a.locator('#microphone').click();
  await a.waitForFunction(() => window.voiceStatuses.at(-1)?.active === true);
  assert.equal(await a.evaluate(() => window.localStreams.at(-1)?.getAudioTracks().length), 1);
  await b.waitForFunction(() => {
    const remote = document.querySelector('audio[data-voice-peer="a"]');
    return remote?.srcObject?.getAudioTracks().some(track => !track.muted);
  }, undefined, { timeout: 9000 });
  assert.equal(await b.evaluate(() => window.microphoneRequests), 0);
  assert.equal(await b.evaluate(() => window.voiceStatuses.at(-1)?.active), false);
  await b.evaluate(() => window.voice.setPeer('a', { volume: .35, muted: true }));
  assert.deepEqual(await b.evaluate(() => {
    const audio = document.querySelector('audio[data-voice-peer="a"]');
    return [audio.volume, audio.muted];
  }), [.35, true]);
  await b.evaluate(() => window.voice.setPeer('a', { muted: false }));
  assert.equal(await b.evaluate(() => document.querySelector('audio[data-voice-peer="a"]').muted), false);
  await a.evaluate(() => window.voice.setPushToTalk(true));
  assert.equal(await a.evaluate(() => window.voiceStatuses.at(-1).transmitting), false);
  await a.evaluate(() => window.voice.talk(true));
  assert.equal(await a.evaluate(() => window.voiceStatuses.at(-1).transmitting), true);
  await a.evaluate(() => window.voice.talk(false));
  assert.equal(await a.evaluate(() => window.voiceStatuses.at(-1).transmitting), false);
  await a.evaluate(() => window.voice.setPushToTalk(false));
  assert.equal(await a.evaluate(() => window.voiceStatuses.at(-1).transmitting), true);

  await a.locator('#microphone').click();
  await a.waitForFunction(() => window.voiceStatuses.at(-1)?.active === false);
  await a.locator('#microphone').click();
  await a.waitForFunction(() => window.voiceStatuses.at(-1)?.active === true && window.microphoneRequests === 2);
  await b.waitForFunction(() => {
    const remote = document.querySelector('audio[data-voice-peer="a"]');
    return remote?.srcObject?.getAudioTracks().some(track => !track.muted);
  }, undefined, { timeout: 9000 });

  await b.locator('#microphone').click();
  await b.waitForFunction(() => window.voiceStatuses.at(-1)?.active === true);
  await a.waitForFunction(() => {
    const remote = document.querySelector('audio[data-voice-peer="b"]');
    return remote?.srcObject?.getAudioTracks().some(track => !track.muted);
  }, undefined, { timeout: 9000 });
  await a.evaluate(() => window.voice.update({ ...window.room, voiceChannel: null, voicePeers: [], game: { me: { alive: false } } }));
  await a.waitForFunction(() => window.voiceStatuses.at(-1)?.active === false);
  assert.equal(await a.evaluate(() => window.localStreams.at(-1)), null);
  await Promise.all([a.evaluate(() => window.voice.close()), b.evaluate(() => window.voice.close())]);
  assert.equal(await b.evaluate(() => document.querySelectorAll('audio[data-voice-peer]').length), 0);
});
