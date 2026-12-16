import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const idA = 'aaaaaaaaaaaaaaaa';
const idB = 'bbbbbbbbbbbbbbbb';

async function serve() {
  const files = {
    '/relay.js': new URL('../public/relay.js',import.meta.url),
    '/voice-capture.js': new URL('../public/voice-capture.js',import.meta.url),
  };
  const server = createServer(async (req,res) => {
    if (!files[req.url]) {res.writeHead(200,{'Content-Type':'text/html'});res.end('<button>Activer</button>');return;}
    res.writeHead(200,{'Content-Type':'text/javascript'});
    res.end(await readFile(files[req.url]));
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  return server;
}

const wait = async (page,condition) => page.waitForFunction(condition,null,{timeout:9000});

test('Le relais capture la voix, respecte les droits et nettoie les flux au changement de groupe', {timeout:30000}, async t => {
  const server = await serve();
  t.after(() => server.close());
  const browser = await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  t.after(() => browser.close());
  const context = await browser.newContext();
  const a = await context.newPage(), b = await context.newPage();
  const address = `http://127.0.0.1:${server.address().port}`;
  await Promise.all([a.goto(address),b.goto(address)]);
  const pages = {[idA]:a,[idB]:b};
  const keys = new Set();
  let packets = 0;
  for (const [id,page] of Object.entries(pages)) {
    await page.exposeFunction('deliver',async bytes => {
      packets++;
      assert.equal(bytes.length,644);
      const packet = Uint8Array.from(bytes);
      const view = new DataView(packet.buffer);
      keys.add(view.getUint32(0,false));
      const other = id === idA ? idB : idA;
      const envelope = new Uint8Array(660);
      envelope.set(packet.slice(0,4),0);
      envelope.set(new TextEncoder().encode(id),4);
      envelope.set(packet.slice(4),20);
      await pages[other].evaluate(data => window.relay.receive(Uint8Array.from(data).buffer),[...envelope]);
    });
    await page.evaluate(async ({idA,idB,id}) => {
      const {createRelay} = await import('/relay.js');
      window.remoteEvents=[];
      window.remoteAudio=new Map();
      window.relay=createRelay({
        sendBinary:buffer=>window.deliver([...new Uint8Array(buffer)]),
        setRemoteStream:(speaker,stream)=>{
          window.remoteEvents.push({speaker,open:!!stream});
          if(stream)window.remoteAudio.set(speaker,stream);
          else window.remoteAudio.delete(speaker);
        },
      });
      window.key=74524;
      window.id=id;
      window.other=id===idA?idB:idA;
      window.relay.update({code:'TEST',me:id,voiceRelay:true,voiceKey:window.key,
        voiceChannel:'day',canRelaySpeak:true,voicePeers:[window.other]});
      await window.relay.unlock();
    },{idA,idB,id});
  }
  await a.evaluate(async () => {
    const ctx=new AudioContext();
    const oscillator=ctx.createOscillator();
    oscillator.frequency.value=530;
    const volume=ctx.createGain();volume.gain.value=.12;
    const destination=ctx.createMediaStreamDestination();
    oscillator.connect(volume).connect(destination);
    oscillator.start();await ctx.resume();
    window.testOscillator=oscillator;
    window.testStream=destination.stream;
    window.relay.capture(window.testStream);
  });
  await wait(b,() => window.remoteAudio.has(window.other));
  for (let i=0;i<40 && packets<3;i++) await a.waitForTimeout(50);
  assert.ok(packets >= 2,'Plusieurs trames de 40 ms reçues');
  assert.deepEqual([...keys],[74524]);
  const output = await b.evaluate(async () => {
    const ctx=new AudioContext();
    const source=ctx.createMediaStreamSource(window.remoteAudio.get(window.other));
    const analyser=ctx.createAnalyser();
    source.connect(analyser);
    await ctx.resume();
    await new Promise(resolve=>setTimeout(resolve,180));
    const samples=new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(samples);
    return Math.max(...samples.map(Math.abs));
  });
  assert.ok(output > .005,`Le son restitué est audible (${output})`);
  await a.evaluate(() => window.testStream.getAudioTracks()[0].enabled=false);
  const before=packets;
  await a.waitForTimeout(220);
  assert.ok(packets <= before+2,'Appuyer pour parler coupe la transmission');
  await b.evaluate(() => window.relay.update({code:'TEST',me:window.id,voiceRelay:true,
    voiceKey:88888,voiceChannel:'wolves',canRelaySpeak:true,voicePeers:[]}));
  await wait(b,() => !window.remoteAudio.size);
  assert.ok(await b.evaluate(() => window.remoteEvents.some(item=>!item.open)));
  const accepted = await b.evaluate(async () => {
    const packet=(id,voiceKey)=>{
      const bytes=new Uint8Array(660);
      new DataView(bytes.buffer).setUint32(0,voiceKey,false);
      bytes.set(new TextEncoder().encode(id),4);
      bytes.fill(255,20);
      return bytes.buffer;
    };
    await window.relay.receive(packet('mask-12345678901',88887));
    await window.relay.receive(packet('cccccccccccccccc',88888));
    await window.relay.receive(packet('mask-12345678901',88888));
    return window.remoteAudio.size;
  });
  assert.equal(accepted,0,'Ancienne clé et émetteurs non autorisés refusés');
  await b.evaluate(() => window.relay.update({code:'TEST',me:window.id,voiceRelay:true,
    voiceKey:88888,voiceChannel:'wolves',canRelaySpeak:false,voicePeers:[],maskedListen:true}));
  await b.evaluate(async () => {
    const bytes=new Uint8Array(660);
    new DataView(bytes.buffer).setUint32(0,88888,false);
    bytes.set(new TextEncoder().encode('mask-12345678901'),4);
    bytes.fill(255,20);
    await window.relay.receive(bytes.buffer);
  });
  await wait(b,() => window.remoteAudio.has('mask-12345678901'));
  assert.equal(await b.evaluate(() => window.remoteAudio.has('cccccccccccccccc')),false);
  await Promise.all([a.evaluate(() => window.relay.close()),b.evaluate(() => window.relay.close())]);
});
