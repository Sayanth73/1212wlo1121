// All sounds are synthesized locally. Effects and atmosphere have separate buses
// so a conversation can quiet the village without hiding a gameplay cue.
import { weatherAt, hashWeather } from './climate.js';
let ctx, master, effects, atmosphere, noiseBuffer;
let landscape = null, callTimer = null, quietForVoices = false;
let lastThunderSlot = '';
export let enabled = localStorage.getItem('sound') !== 'off';

let spectral=false,veil;
export function departed(active){
  if(spectral===active)return;
  spectral=active;
  if(veil)veil.frequency.setTargetAtTime(active?1350:20000,ctx.currentTime,.25);
}
function volume() {
  if (!ctx) return;
  master.gain.setTargetAtTime(enabled ? .20 : 0, ctx.currentTime, .05);
  atmosphere.gain.setTargetAtTime(quietForVoices ? .23 : 1, ctx.currentTime, .22);
}

export function unlock() {
  if (!enabled || !window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    effects = ctx.createGain();
    atmosphere = ctx.createGain();
    effects.connect(master);
    veil=ctx.createBiquadFilter();
    veil.type='lowpass';veil.frequency.value=spectral?1350:20000;
    atmosphere.connect(veil);veil.connect(master);
    master.connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    volume();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  if (callTimer === null) scheduleCall();
}

export function toggle() {
  enabled = !enabled;
  localStorage.setItem('sound', enabled ? 'on' : 'off');
  if (enabled) unlock();
  else stopCalls();
  volume();
  cue('click');
}

export function duck(active) {
  quietForVoices = !!active;
  volume();
}

function tone(freq, delay, length, loudness = .3, type = 'sine', end = freq, output = effects) {
  if (!ctx || !enabled) return;
  const at = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), at + length);
  gain.gain.setValueAtTime(.0001, at);
  gain.gain.exponentialRampToValueAtTime(Math.max(.0002, loudness), at + .015);
  gain.gain.exponentialRampToValueAtTime(.0001, at + length);
  osc.connect(gain);
  gain.connect(output);
  osc.start(at);
  osc.stop(at + length + .03);
  osc.onended = () => { osc.disconnect(); gain.disconnect(); };
}

function phrase(notes, spacing = .12, length = .62, loudness = .25, type = 'triangle') {
  notes.forEach((note, i) => tone(note, i * spacing, length, loudness, type));
}

// A short intake of air, low impact and the overtones of a distant bell.
// Only the public death cue starts this, even for simultaneous eliminations.
function funeralCue(){
  function sweep(when,duration,from,to,level){
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    const at=ctx.currentTime+when;
    source.buffer=noiseBuffer;
    filter.type='bandpass';filter.Q.value=.78;
    filter.frequency.setValueAtTime(from,at);
    filter.frequency.exponentialRampToValueAtTime(to,at+duration);
    gain.gain.setValueAtTime(0,at);
    gain.gain.linearRampToValueAtTime(level,at+duration*.45);
    gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
    source.connect(filter);filter.connect(gain);gain.connect(effects);
    source.start(at);source.stop(at+duration);
    source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
  }
  tone(105,0,1.12,.35,'triangle',39);
  sweep(.08,1.19,2600,215,.47);
  tone(93,1.19,1.1,.31,'sine',32);
  for(const [i,t] of [1.16,1.24,1.37,1.53,1.66,1.81].entries()){
    tone(246+i*39,t,.13,.135,'triangle',99+i*17);
    sweep(t,.115,1700,420,.21);
  }
  sweep(1.92,1.83,140,1160,.43);
  tone(53,2.13,1.61,.22,'sine',110);
  sweep(3.91,.9,320,2050,.34);
  for(const [frequency,gain] of [[146.83,.16],[294,.086],[351,.044],[592,.031],[813,.017]]){
    tone(frequency,4.49,2.37,gain);
  }
}

export function cue(name) {
  if (!ctx || !enabled) return;
  switch (name) {
    case 'click': tone(480, 0, .11, .20, 'triangle', 340); break;
    case 'select': phrase([440, 659], .065, .23, .22); break;
    case 'death':
      funeralCue();
      break;
    case 'role': phrase([196, 293, 392], .14, .92, .20); break;
    case 'seer': phrase([330, 415, 659], .11, .7, .20, 'sine'); break;
    case 'wolves':
      tone(149, 0, 1.1, .25, 'triangle', 115);
      phrase([198, 164, 147], .18, .68, .12);
      break;
    case 'witch': phrase([440, 523, 622], .12, .7, .19); break;
    case 'vampires': phrase([233, 185, 277], .16, .8, .17); break;
    case 'dawn':
      phrase([392, 494, 587, 784], .16, .85, .19);
      tone(1510, .28, .35, .07, 'sine', 2060);
      break;
    case 'ended': phrase([293, 370, 440, 587], .22, 1.3, .20); break;
    case 'vote': phrase([294, 220], .17, .48, .16); break;
    case 'captain': phrase([293, 440, 587], .17, .82, .18); break;
    case 'alert': tone(760, 0, .34, .16, 'sine', 540); break;
    default: phrase([330, 392], .12, .48, .12);
  }
}

function smallCall(night) {
  if (document.hidden) return;
  if (night) {
    const note = 540 + Math.random() * 45;
    tone(note, 0, .24, .027, 'sine', note * .79, atmosphere);
    tone(note * .83, .37, .30, .025, 'sine', note * .67, atmosphere);
  } else {
    const note = 1070 + Math.random() * 320;
    tone(note, 0, .095, .033, 'sine', note * 1.48, atmosphere);
    tone(note * 1.15, .18, .12, .027, 'sine', note * .86, atmosphere);
  }
}

// Only occasional calls and thunder. Continuous wind and rain masked quiet votes.
function scheduleCall() {
  if (!ctx || !enabled || !landscape) return;
  const night = landscape === 'night';
  callTimer = setTimeout(() => {
    smallCall(night);
    scheduleCall();
  }, (night ? 12000 : 8700) + Math.random() * (night ? 8500 : 6200));
}

function stopCalls() {
  clearTimeout(callTimer);
  callTimer = null;
}

export function ambience(next) {
  if (next === landscape) return;
  landscape = next;
  stopCalls();
  scheduleCall();
}

export function updateWeatherAudio({weather='auto',now=0,seed='BOISBRUME',flashes=true}={}) {
  const state=weatherAt({weather,now,seed,flashes});
  if (!ctx || !enabled || document.hidden) return state;
  const audibleStrike=flashes?state:weatherAt({weather,now,seed,flashes:true});
  const strikeId=`${seed}:${audibleStrike.lightningSlot}`;
  if (audibleStrike.lightning>.1 && strikeId!==lastThunderSlot) {
    lastThunderSlot=strikeId;
    const distanceDelay=.7+hashWeather(seed,audibleStrike.lightningSlot+907)*1.6;
    tone(67,distanceDelay,1.35,.12,'sawtooth',39,atmosphere);
    tone(42,distanceDelay+.09,1.8,.08,'triangle',29,atmosphere);
  }
  return state;
}
