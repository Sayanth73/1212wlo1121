import {createVoice} from './voice.js';
import {createRelay} from './relay.js';
import {face} from './art.js';
import * as sound from './audio.js';

const $=id=>document.getElementById(id);
const $text=(id,str)=>{const el=$(id);if(el&&el.textContent!==str)el.textContent=str;};
export function voiceControls({send,sendBinary,notify,dialog,world}){
  let state=null,status={},speakers=[],mixKey='',lastGroup='',anonymous=new Set();
  const settings=new Map();
  const relay=createRelay({sendBinary,notify,setRemoteStream:(id,stream)=>{
    if(id.startsWith('mask-')){
      if(stream)anonymous.add(id);else anonymous.delete(id);
    }
    voice.setRemoteStream(id,stream);
  }});
  function updateLights(){
    const active=new Set(speakers);
    for(const row of document.querySelectorAll('[data-speaker]'))
      row.classList.toggle('speaking',active.has(row.dataset.speaker));
    const names=speakers.map(id=>id.startsWith('mask-')?maskedName(id):
      id===state?.me?'Toi':state?.players.find(p=>p.id===id)?.name).filter(Boolean);
    $text('talkers',names.length?'▮▮ '+names.slice(0,3).join(', ')+(names.length>3?' +'+(names.length-3):''):'');
  }
  function maskedName(id){
    return state?.voiceChannel==='dead'?'Médium':'Loup '+(Array.from(anonymous).indexOf(id)+1);
  }
  const voice=createVoice({send,notify,orientation:()=>world.gaze?.()??0,onStream:stream=>relay.capture(stream),
    onSpeech:shapes=>world.setSpeech(shapes),speaking:ids=>{
    speakers=ids;
    sound.duck(ids.length>0);
    world.speakers?.(ids);
    updateLights();
  },status:value=>{status=value;refresh();}});
  function refresh(){
    const mic=$('mic');
    const {active,available,transmitting,pushToTalk,issue,quality}=status;
    const privateCall=state?.voiceChannel==='lovers';
    const channel=privateCall?(state.voicePeers.length?'Duo privé':'Duo · en attente'):
      state?.voiceLabel||(state?.maskedListen?'Meute · écoute seule':'Silence');
    mic.title=active?'Couper le micro':available?'Parler · '+channel:
      !window.isSecureContext?'Le micro nécessite HTTPS ou localhost':'Micro fermé pendant cette phase';
    mic.setAttribute('aria-label',mic.title);
    mic.setAttribute('aria-pressed',String(!!active));
    mic.classList.toggle('on',!!transmitting);
    mic.classList.toggle('armed',!!active&&!transmitting);
    const ptt=active&&pushToTalk;
    $('pushButton').hidden=!ptt;
    $('pushButton').classList.toggle('talking',!!transmitting);
    $('pushButton').textContent=transmitting?'En direct':'Maintenir pour parler · V';
    $('whisper').hidden=!state?.canWhisper;
    $('whisper').setAttribute('aria-pressed',String(privateCall));
    $text('whisper',privateCall?(state.voicePeers.length?'Quitter le duo':'En attente · quitter'):state?.partnerWaiting?'Rejoindre le duo':'Parler en duo');
    $('voiceSettings').title='Réglages vocaux · '+channel;
    $text('listening',privateCall?channel:state?.listening|| (state?.voiceLabel?'Voix · '+channel:''));
    if(!$('audioPanel'))return;
    $text('voiceGroup',channel);
    const network=state?.voiceRelay?'Relais du jeu':'Connexion directe';
    const connection=({poor:'Connexion fragile',connecting:'Connexion en cours',connected:'Connecté',offline:'En attente'})[quality];
    $text('voiceQuality',network+' · '+connection);
    $('micPanel').disabled=!available&&!active;
    $text('micPanel',active?'Couper le micro':'Activer le micro');
    $('pushTalk').checked=!!pushToTalk;
    $('spatialVoice').checked=localStorage.getItem('bb-spatial-voice')!=='off';
    $('spatialVoice').disabled=state?.voiceChannel!=='day';
    $('duoPanel').hidden=!state?.canWhisper;
    $text('duoPanel',privateCall?'Revenir au canal de jeu':'Rejoindre le duo');
    let notice=state?.maskedSpeaker?'Ta voix est transformée pour les défunts. Ton entourage peut encore te reconnaître.':
      state?.maskedListen&&state?.voiceChannel!=='dead'?'Tu entends la meute avec des voix transformées. Ton micro reste coupé.':
      state?.config?.maskedVoices&&state?.voiceChannel==='wolves'?'La Petite Fille peut écouter les voix transformées.':
      !state?.voiceChannel?'Le micro est fermé pendant cette phase.':'';
    if(state?.partnerWaiting)notice='Ton partenaire t’attend en duo. Rejoins-le pour parler en privé.';
    if(privateCall)notice=state.voicePeers.length?'Vous êtes deux. Seul ton partenaire peut t’entendre.':'En attente de ton partenaire. Chacun doit rejoindre le duo.';
    $text('voiceNotice',issue||(!window.isSecureContext?'Ouvre le lien HTTPS pour activer ton micro.':notice));
    const ids=[...(state?.voicePeers||[]),...anonymous];
    const key=JSON.stringify([state?.voiceKey,ids]);
    if(key===mixKey)return;
    mixKey=key;
    const list=$('mix');list.replaceChildren();
    $text('mixHint',ids.length?'Volume par personne':'Personne d’autre à écouter pour le moment.');
    for(const id of ids){
      const p=state.players.find(p=>p.id===id);
      const name=p?.name||maskedName(id);
      const row=document.createElement('div');row.className='mixRow';row.dataset.speaker=id;
      const title=document.createElement('span');
      if(p)title.innerHTML=face(p.seat,p.appearance);
      title.append(document.createTextNode(name));
      const value=settings.get(id)||{volume:1,muted:false};
      const volume=document.createElement('input');volume.type='range';volume.min='0';volume.max='100';volume.value=value.volume*100;
      volume.setAttribute('aria-label','Volume de '+name);
      const mute=document.createElement('button');mute.type='button';
      const sync=()=>{
        mute.textContent=value.muted?'Rétablir':'Couper';
        mute.setAttribute('aria-label',mute.textContent+' · '+name);
        mute.setAttribute('aria-pressed',String(value.muted));
        volume.disabled=value.muted;settings.set(id,value);voice.setPeer(id,value);
      };
      volume.oninput=()=>{value.volume=Number(volume.value)/100;sync();};
      mute.onclick=()=>{value.muted=!value.muted;sync();};
      sync();row.append(title,volume,mute);list.append(row);
    }
    updateLights();
  }
  async function devices(){
    const el=$('voiceInput');if(!el)return;
    const items=await voice.devices();
    el.replaceChildren(new Option('Micro par défaut',''));
    for(const d of items)if(d.deviceId&&d.deviceId!=='default')el.add(new Option(d.label,d.deviceId));
    el.value=status.inputId||'';
  }
  async function toggle(){
    await relay.unlock();
    await voice.toggle();await devices();
  }
  function whisper(){
    if(!state?.canWhisper)return;
    send({type:'whisper',enabled:state.voiceChannel!=='lovers'});
  }
  $('voiceSettings').onclick=()=>{
    dialog(`<section id="audioPanel"><h2>Voix</h2>
      <div class="voiceTop"><b id="voiceGroup"></b><span id="voiceQuality"></span></div>
      <p id="voiceNotice" role="status"></p>
      <label>Microphone<select id="voiceInput"></select></label>
      <label class="pushLine"><input type="checkbox" id="pushTalk"> Maintenir V pour parler</label>
      <label class="pushLine"><input type="checkbox" id="spatialVoice"> Audio spatial au village</label>
      <p class="voiceHelp">Les voix publiques suivent les sièges et ton regard. Les conversations privées restent centrées.</p>
      <div class="voiceTest"><button class="chip" id="testMic" type="button">Tester mon micro</button><div id="testMicMeter" role="meter" aria-label="Niveau de mon micro" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span></div></div>
      <small id="testMicStatus" role="status">Le test reste sur cet appareil.</small>
      <div class="voiceButtons"><button class="chip" id="micPanel"></button><button class="chip" id="duoPanel"></button></div>
      <p id="mixHint"></p><div id="mix"></div>
      <small>Le micro se coupe quand tu changes de canal.</small></section>`);
    mixKey='';refresh();void devices();
    $('micPanel').onclick=toggle;
    $('duoPanel').onclick=whisper;
    $('voiceInput').onchange=e=>voice.setInput(e.target.value);
    $('pushTalk').onchange=e=>{voice.setPushToTalk(e.target.checked);localStorage.setItem('bb-ptt',e.target.checked?'on':'off');};
    $('spatialVoice').onchange=e=>{voice.setSpatial(e.target.checked);localStorage.setItem('bb-spatial-voice',e.target.checked?'on':'off');};
    $('testMic').onclick=async()=>{
      const button=$('testMic');button.disabled=true;
      $text('testMicStatus','Écoute locale pendant six secondes…');
      const ok=await voice.testMicrophone(value=>{
        const meter=$('testMicMeter');
        if(!meter)return;
        const level=Math.round((value?.level??0)*100);
        meter.setAttribute('aria-valuenow',String(level));
        meter.querySelector('span').style.transform=`scaleX(${level/100})`;
        if(value?.clipping)$text('testMicStatus','Micro saturé : baisse le niveau dans ton système.');
        if(!value){button.disabled=false;$text('testMicStatus','Test terminé. Aucun son envoyé.');}
      });
      if(!ok){button.disabled=false;$text('testMicStatus','Test impossible. Vérifie l’accès au micro.');}
    };
  };
  $('mic').onclick=toggle;
  $('whisper').onclick=whisper;
  const push=$('pushButton');
  push.onpointerdown=e=>{push.setPointerCapture(e.pointerId);voice.talk(true);};
  const stop=()=>voice.talk(false);
  push.onlostpointercapture=push.onpointercancel=push.onpointerup=stop;
  window.addEventListener('keydown',e=>{
    if(e.code!=='KeyV'||e.repeat||e.altKey||e.ctrlKey||e.metaKey||!status.pushToTalk||!status.active||
      e.target.closest('input,select,textarea,dialog,[contenteditable]'))return;
    e.preventDefault();voice.talk(true);
  });
  window.addEventListener('keyup',e=>{if(e.code==='KeyV')stop();});
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  document.addEventListener('pointerdown',()=>{if(window.isSecureContext)void relay.unlock();},{once:true});
  if(localStorage.getItem('bb-ptt')==='on')voice.setPushToTalk(true);
  voice.setSpatial(localStorage.getItem('bb-spatial-voice')!=='off');
  return {
    update(next){
      const changed=lastGroup!==next?.voiceKey;
      if(changed){anonymous.clear();lastGroup=next?.voiceKey;}
      if(next?.code!==state?.code)settings.clear();
      state=next;
      relay.update(next);voice.update(next);
      if(changed)for(const id of next?.voicePeers||[])if(settings.has(id))voice.setPeer(id,settings.get(id));
      refresh();updateLights();
    },
    receive:msg=>voice.receive(msg),
    binary:frame=>relay.receive(frame)
  };
}
