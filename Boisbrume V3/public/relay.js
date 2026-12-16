// The optional relay carries 40 ms G.711 µ-law packets through the game's
// existing WebSocket. The server checks every recipient and every voice key.
const FRAME = 640;
const INPUT_BYTES = 4 + FRAME;
const OUTPUT_BYTES = 4 + 16 + FRAME;
const WORKLET = '/voice-capture.js';

function encode(sample) {
  let value = Math.max(-1, Math.min(1, sample));
  const sign = value < 0 ? 0x80 : 0;
  let pcm = Math.min(32635, Math.floor(Math.abs(value) * 32768));
  pcm += 132;
  let exponent = 7;
  for (let mask = 0x4000; exponent > 0 && !(pcm & mask); exponent--, mask >>= 1) {}
  const mantissa = (pcm >> (exponent + 3)) & 15;
  return (~(sign | (exponent << 4) | mantissa)) & 255;
}
function decode(byte) {
  const value = (~byte) & 255;
  const sign = value & 0x80;
  const exponent = (value >> 4) & 7;
  const mantissa = value & 15;
  const pcm = ((mantissa << 3) + 132) << exponent;
  return (sign ? -(pcm - 132) : pcm - 132) / 32768;
}
function printableId(bytes) {
  let id = '';
  for (const byte of bytes) {
    if (byte === 0) break;
    if (byte < 0x21 || byte > 0x7e) return '';
    id += String.fromCharCode(byte);
  }
  return id;
}

export function createRelay({sendBinary, notify = () => {}, setRemoteStream = () => {}}) {
  let state = null;
  let key = 0;
  let generation = 0;
  let closed = false;
  let context = null;
  let workletReady = null;
  let source = null;
  let input = null;
  let inputTrack = null;
  let trackPoll = null;
  let captureToken = 0;
  const remotes = new Map();
  const pendingRemotes = new Map();

  function disconnectInput() {
    captureToken++;
    clearInterval(trackPoll);
    trackPoll = null;
    inputTrack = null;
    input?.port.postMessage({enabled:false});
    try { source?.disconnect(); input?.disconnect(); } catch {}
    source = null;
    input = null;
  }
  function removeRemote(id) {
    const remote = remotes.get(id);
    if (!remote) return;
    remote.node.port.postMessage('clear');
    remote.node.disconnect();
    setRemoteStream(id,null);
    remotes.delete(id);
  }
  function clear() {
    disconnectInput();
    pendingRemotes.clear();
    for (const id of [...remotes.keys()]) removeRemote(id);
  }
  async function audio() {
    if (closed) return null;
    context ??= new AudioContext({latencyHint:'interactive'});
    workletReady ??= context.audioWorklet.addModule(WORKLET).catch(error => {
      workletReady = null;
      notify('Le relais audio est indisponible dans ce navigateur.');
      throw error;
    });
    await workletReady;
    return context;
  }
  async function unlock() {
    try {
      const ctx = await audio();
      if (ctx?.state === 'suspended') await ctx.resume();
    } catch {}
  }
  function update(next) {
    if (closed) return;
    const nextKey = next?.voiceRelay && Number.isInteger(next.voiceKey) && next.voiceKey > 0 && next.voiceKey <= 0xffffffff
      ? next.voiceKey : 0;
    const changed = nextKey !== key || next?.code !== state?.code || next?.me !== state?.me ||
      next?.voiceChannel !== state?.voiceChannel || !!next?.voiceRelay !== !!state?.voiceRelay;
    if (changed) { generation++; clear(); }
    state = next;
    key = nextKey;
    if (!key) return;
    // Anonymised streams may be heard by the designated spy only. Peers
    // removed from a channel lose their audio immediately.
    for (const id of remotes.keys()) {
      if (id.startsWith('mask-')) {
        if (!next.maskedListen) removeRemote(id);
      } else if (!next.voicePeers?.includes(id)) removeRemote(id);
    }
  }
  function capture(stream) {
    disconnectInput();
    if (!key || !stream || closed || !state?.canRelaySpeak) return;
    const track = stream.getAudioTracks()[0];
    if (!track || track.readyState !== 'live') return;
    const current = generation;
    const token = captureToken;
    void audio().then(ctx => {
      if (!ctx || current !== generation || token !== captureToken || closed || !key || track.readyState !== 'live') return;
      inputTrack = track;
      source = ctx.createMediaStreamSource(stream);
      input = new AudioWorkletNode(ctx,'boisbrume-capture');
      const silence = ctx.createGain();
      silence.gain.value = 0;
      source.connect(input);
      input.connect(silence).connect(ctx.destination);
      let tail=0;
      input.port.onmessage = ({data}) => {
        if (!(data instanceof Float32Array) || data.length !== FRAME || current !== generation ||
            token !== captureToken ||
            !key || inputTrack !== track || !track.enabled || track.readyState !== 'live' ||
            !state?.canRelaySpeak) return;
        let energy = 0;
        for (const sample of data) energy += sample * sample;
        // Keep 200 ms after a syllable so soft consonants aren't cut short.
        if (energy / FRAME >= 0.000009) tail=5;
        else if(tail>0) tail--;
        else return;
        const packet = new ArrayBuffer(INPUT_BYTES);
        const view = new DataView(packet);
        view.setUint32(0,key,false);
        const bytes = new Uint8Array(packet,4);
        for (let i = 0; i < FRAME; i++) bytes[i] = encode(data[i]);
        sendBinary(packet);
      };
      const refresh = () => input?.port.postMessage({enabled:track.enabled && track.readyState === 'live'});
      refresh();
      trackPoll = setInterval(refresh,20);
    }).catch(() => {});
  }
  async function remote(id) {
    if (remotes.has(id)) return remotes.get(id);
    if (pendingRemotes.has(id)) return pendingRemotes.get(id);
    const current = generation;
    const pending = (async () => {
      const ctx = await audio();
      if (!ctx || current !== generation || !key || closed) return null;
      const node = new AudioWorkletNode(ctx,'boisbrume-playback');
      const destination = ctx.createMediaStreamDestination();
      node.connect(destination);
      const value = {node, stream:destination.stream};
      remotes.set(id,value);
      setRemoteStream(id,value.stream);
      return value;
    })();
    pendingRemotes.set(id,pending);
    try { return await pending; }
    finally { if (pendingRemotes.get(id) === pending) pendingRemotes.delete(id); }
  }
  async function receive(value) {
    if (!key || closed || !value) return;
    const buffer = value instanceof ArrayBuffer ? value : value.buffer instanceof ArrayBuffer ?
      value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength) : null;
    if (!buffer || buffer.byteLength !== OUTPUT_BYTES) return;
    const view = new DataView(buffer);
    if (view.getUint32(0,false) !== key) return;
    const id = printableId(new Uint8Array(buffer,4,16));
    if (!id || id === state?.me ||
      !(id.startsWith('mask-') ? state?.maskedListen : state?.voicePeers?.includes(id))) return;
    const current = generation;
    const connection = await remote(id);
    if (!connection || generation !== current || !key) return;
    const bytes = new Uint8Array(buffer,20,FRAME);
    const rate = context.sampleRate;
    const length = Math.round(FRAME * rate / 16000);
    const frame = new Float32Array(length);
    for (let i = 0; i < length; i++) {
      const at = i * 16000 / rate;
      const index = Math.min(FRAME - 1, Math.floor(at));
      const next = Math.min(FRAME - 1,index + 1);
      const fraction = at - index;
      frame[i] = decode(bytes[index]) * (1 - fraction) + decode(bytes[next]) * fraction;
    }
    connection.node.port.postMessage(frame,[frame.buffer]);
  }
  async function close() {
    if (closed) return;
    closed = true;
    generation++;
    clear();
    await context?.close();
    context = null;
  }
  return {update,receive,capture,unlock,close};
}
