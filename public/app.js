import {waitingForShot,scenePlayers,departuresDue,publicReaction} from './presence.js';
import {roleCard} from './cards.js';
import {createPowers} from './powers.js';
import {normalizeAppearance} from './appearance.js';
import {parseConfig,resizeSeats,startError} from './composition.js';
import {openLibrary,resultOf,remember,summaryText,openHistory} from './library.js';
import { icon, face, roles } from './art.js';
import { preset } from './catalog.js';
import * as sound from './audio.js';
import { voiceControls } from './voice-panel.js';
import { evening } from './daylight.js';
import { createWorld } from './world.js';
import { gazeSender, publicView } from './regard.js';
import { villageDread } from './mood.js';

const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const html = (id, value) => { const el = $(id); if (el._value !== value) { el.innerHTML = value; el._value = value; } };
const show = (id, visible) => { $(id).hidden = !visible; };
const roleName = id => roles[id]?.[0] ?? id ?? 'Rôle inconnu';
const roleDescription = id => roles[id]?.[1] ?? '';
const roleIcon = id => `<span class="roleIcon ${esc(id)}">${icon(id)}</span>`;
const countRoles = counts => Object.values(counts ?? {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
const clone = value => JSON.parse(JSON.stringify(value));
const sameConfig = (left, right) => !!left && !!right &&
  ['map', 'weather', 'freeSpectate', 'placement', 'fill', 'fast', 'autoStart','relay','maskedVoices'].every(key => (left[key] ?? null) === (right[key] ?? null)) &&
  Object.keys({ ...(left.counts ?? {}), ...(right.counts ?? {}) }).every(key =>
    Number(left.counts?.[key] ?? 0) === Number(right.counts?.[key] ?? 0));
const player = id => state?.game?.players?.find(p => p.id === id) ?? state?.players?.find(p => p.id === id);
const nameOf = id => esc(player(id)?.name ?? 'Inconnu');

let appearance=null;
try{appearance=normalizeAppearance(JSON.parse(localStorage.getItem('bb-look')));}catch{}
let offset=0, flashes=!prefersNoFlash(), attempts=0,reconnectTimer;
function prefersNoFlash(){return localStorage.getItem('bb-no-flashes')==='1'||matchMedia('(prefers-reduced-motion: reduce)').matches;}
let state = null, screen = 'home', sock, waiting = null, toastHandle;
let nickname = localStorage.getItem('nick') || 'Renard' + Math.floor(10 + Math.random() * 90);
let session;
try { session = JSON.parse(sessionStorage.getItem('session') || 'null'); } catch { session = null; }
let draftConfig = null, configDirty = false, pendingStart = false, selectedPreset = 'classic';
let selectedChoice = null, hovered = null, asleep = false, selectedChannel = null;
let channelSignature = '', viewConnected = false;
const outgoingGaze = gazeSender();
const cast = Array.from({ length: 6 }, (_, seat) => ({ seat, id: 'seat' + seat, name: '', alive: true }));
const modal = $('modal'), canvas = $('world');
const touchControls = matchMedia('(pointer: coarse)');
const locked = () => document.pointerLockElement === canvas || $('game').classList.contains('freeAim');
let locking = false, keyboardAim = false;
let drag = null;
const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const invitedCode = new URLSearchParams(location.search).get('salon')?.trim().toUpperCase() || '';
const inviteParams = new URLSearchParams(location.hash.slice(1));
const inviteSecret = inviteParams.get('invitation');
if (inviteParams.has('hote')) sessionStorage.setItem('bb-host',inviteParams.get('hote'));
if (inviteSecret) sessionStorage.setItem('bb-invite-'+invitedCode, inviteSecret);
if (inviteSecret || inviteParams.has('hote')) history.replaceState(null, '', location.pathname + location.search);
if (invitedCode && session && session.code !== invitedCode) session = null;
let world;
try { world = createWorld(canvas); }
catch (error) {
  console.warn('Affichage simplifié', error);
  const { createFallback } = await import('./fallback.js');
  world = createFallback(canvas);
  $('note').textContent = 'Mode 2D · WebGL indisponible';
}

function notify(message) {
  (modal.open ? modal : document.body).append($('toast'));
  $('toast').textContent = message;
  show('toast', true);
  clearTimeout(toastHandle);
  toastHandle = setTimeout(() => show('toast', false), 3800);
}
function send(message) {
  if (['create','join'].includes(message.type)) message.appearance=appearance;
  if (message.type==='create') message.hostSecret=sessionStorage.getItem('bb-host');
  if (message.type==='join') message.invitation=sessionStorage.getItem('bb-invite-'+message.code);
  if (sock?.readyState === WebSocket.OPEN) sock.send(JSON.stringify(message));
  else if (['create', 'join'].includes(message.type)) { waiting = message; notify('Connexion au village…'); }
  else if (message.type !== 'voice') notify('Reconnexion en cours…');
}
const roleEffects=createPowers();
const voice = voiceControls({send,notify,dialog,world,sendBinary:bytes=>{
  if(sock?.readyState===WebSocket.OPEN && sock.bufferedAmount<64000) sock.send(bytes);
}});

window.addEventListener('online',()=>{if(!sock||sock.readyState===WebSocket.CLOSED)connect();});
function connect() {
  clearTimeout(reconnectTimer);
  viewConnected=false;
  sock = new WebSocket((location.protocol === 'https:' ? 'wss' : 'ws') + '://' + location.host + '/ws');
  sock.binaryType='arraybuffer';
  sock.onopen = () => {
    if(!session){attempts=0;show('reconnect',false);}
    if (session) send({ type: 'resume', ...session });
    else if (waiting) send(waiting);
    waiting = null;
  };
  sock.onmessage = ({ data }) => {
    if (data instanceof ArrayBuffer) { void voice.binary(data); return; }
    let message;
    try { message = JSON.parse(data); } catch { return; }
    if (message.type === 'session') {
      session = { code: message.code, token: message.token };
      sessionStorage.setItem('session', JSON.stringify(session));
      if (modal.open) modal.close();
      show('toast', false);
      if (invitedCode) history.replaceState(null, '', location.pathname);
    } else if (message.type === 'state') {
      attempts=0;
      show('reconnect',false);
      render(message);
      viewConnected=true;
      voice.update(message);
    } else if (message.type === 'look') {
      const game=state?.game;
      if (!publicView(game) || message.phaseStartedAt!==game.phaseStartedAt) return;
      const person=game.players.find(p=>p.id===message.id);
      if (!person?.alive || !Number.isFinite(message.yaw) || !Number.isFinite(message.pitch)) return;
      person.gaze=message.yaw;
      person.pitch=message.pitch;
      person.looking=true;
      world.look?.(person);
    } else if (message.type === 'voice') voice.receive(message);
    else if (message.type === 'left') home();
    else if (message.type === 'error') {
      pendingStart = false;
      if (message.expired) home();
      notify(message.message);
    }
  };
  sock.onclose = event => {
    viewConnected=false;
    held.clear();
    unlockView();
    voice.update(null);
    if (event.code === 4001) {home();notify('Ta partie est ouverte dans un autre onglet.');}
    const delay=Math.min(8000,600*2**Math.min(4,attempts++))+Math.random()*250;
    if(session||waiting){
      $('reconnect').textContent='Connexion interrompue · Tentative '+attempts+' dans '+Math.ceil(delay/1000)+' s';
      show('reconnect',true);
    }
    reconnectTimer=setTimeout(connect, delay);
  };
}
function home() {
  show('reconnect',false);
  sessionStorage.removeItem('session');
  session = null;
  draftConfig = null;
  configDirty = false;
  pendingStart = false;
  voice.update(null);
  if (modal.open) modal.close();
  render(null);
}
function dialog(content) {
  unlockView();
  $('content').innerHTML = content;
  if (!modal.open) modal.showModal();
  const input = modal.querySelector('input');
  if (input) { input.focus(); input.select(); }
}
function profile() {
  $('nickname').textContent = nickname;
  $('profile').firstElementChild.innerHTML = face(0,appearance);
  $('customize').firstElementChild.innerHTML=face(0,appearance);
  cast[3].appearance=appearance;
}
async function customize(){
  const currentRoom=screen==='lobby'?state.code:null;
  const initial=currentRoom?state.players.find(p=>p.id===state.me)?.appearance:appearance;
  const {openAtelier}=await import('./atelier.js');
  if (currentRoom && (screen!=='lobby'||currentRoom!==state.code)) return;
  await openAtelier({initial,onSave:look=>{
    appearance=normalizeAppearance(look);
    try{localStorage.setItem('bb-look',JSON.stringify(appearance));}catch{notify('Personnage gardé pour cette session.');}
    if (currentRoom && screen==='lobby' && state.code===currentRoom) send({type:'appearance',appearance});
    profile();drawWorld();
  }});
}
function joinForm(kind, code = '') {
  const joining = kind === 'join', editing = kind === 'profile';
  dialog(`<h2>${editing ? 'Ton pseudo' : joining ? 'Rejoindre le village' : 'Créer un salon'}</h2>
    <p>${editing ? 'Choisis le nom que les autres verront.' : joining ? 'Entre le code partagé par ton hôte.' : 'Invite tes amis et compose votre partie.'}</p>
    <form id="login"><label>Pseudo<input id="name" maxlength="16" value="${esc(nickname)}" required autocomplete="off"></label>
    ${joining ? `<label>Code du salon<input id="roomCode" value="${esc(code)}" placeholder="Ex. PLUME" maxlength="5" minlength="5" required autocomplete="off" autocapitalize="characters"></label>` : ''}
    <button class="btn gold">${editing ? 'Enregistrer' : joining ? 'Rejoindre' : 'Créer le salon'}</button></form><button class="editLook" id="editLook">Mon personnage</button>`);
  $('editLook').onclick=customize;
  if (joining) $('roomCode').focus();
  $('login').onsubmit = event => {
    event.preventDefault();
    const chosen = $('name').value.trim();
    if (!/^[\p{L}\p{N} _-]{1,16}$/u.test(chosen)) return notify('Utilise des lettres, des chiffres, un tiret ou un espace.');
    nickname = chosen;
    localStorage.setItem('nick', chosen);
    profile();
    if (editing) modal.close();
    else send({ type: kind, name: chosen, code: joining ? $('roomCode').value.trim().toUpperCase() : undefined });
  };
}
function quit() {
  const fill = !!state?.config?.fill;
  const message = state?.game && screen !== 'end'
    ? fill ? 'Un personnage automatique reprendra ta place.' : 'Ton départ sera considéré comme un forfait.'
    : 'Tu reviendras au menu principal.';
  dialog(`<h2>Quitter le salon ?</h2><p>${message}</p><button class="btn gold" id="stay">Rester</button><button class="btn" id="leave">Quitter</button>`);
  $('stay').onclick = () => modal.close();
  $('leave').onclick = leave;
}
function stopGame() {
  dialog('<h2>Arrêter cette partie ?</h2><p>Tout le monde retournera au salon. Les rôles de cette partie resteront cachés.</p><button class="btn gold" id="stay">Continuer</button><button class="btn" id="stopConfirm">Arrêter la partie</button>');
  $('stay').onclick = () => modal.close();
  $('stopConfirm').onclick = () => { modal.close(); send({ type: 'stop' }); };
}
function leave() { if (sock?.readyState === WebSocket.OPEN) send({ type: 'leave' }); else home(); }
const roleGroups = [
  ['Village', ['villager', 'seer', 'witch', 'hunter', 'guard', 'cupid', 'detective', 'girl', 'medium', 'raven', 'bear', 'red', 'dictator', 'pirate', 'priest', 'reaper']],
  ['Meute et transformations', ['wolf', 'black', 'big', 'white', 'dog', 'wild']],
  ['Autres destins', ['vampire', 'slayer', 'angel', 'jester', 'survivor', 'assassin', 'pyro']],
];
function help() {
  dialog(`<h2>Comment jouer</h2><div id="rulesList">
    <p>Chaque joueur reçoit un rôle secret. La nuit, les pouvoirs s’exercent à tour de rôle. Le jour, les survivants débattent et votent. Le capitaine départage les égalités et désigne son successeur.</p>
    <p>Sur ordinateur, clique dans le village pour activer la visée. Bouge la souris, place la croix sur un personnage puis clique pour le choisir. Regarde tes pieds pour te désigner si ton pouvoir le permet. Échap libère la souris pour accéder aux boutons.</p>
    <p>Sur écran tactile, fais glisser la vue et touche un personnage ou son portrait. Pendant un vote collectif, sélectionner une autre personne déplace ta voix. Sélectionner la même personne l’annule.</p>
    <p>La meute peut viser l’un des siens. Un loup seul en tête risque de mourir si la Sorcière ne le sauve pas. En cas d’égalité, seuls les non-loups à égalité participent au tirage au sort. Si tous sont loups, la meute ne fait aucune victime.</p>
    <p>Les canaux de discussion changent avec la phase et ton rôle. Le village parle le jour, les loups échangent la nuit et les morts ont leur propre salon. Un couple peut écrire en privé avec le canal Amoureux ou en commençant son message par <b>!</b>. Active ton micro pour parler. Le casque ouvre les réglages de voix. Les amoureux peuvent rejoindre leur duo vocal en appuyant chacun sur <b>Parler en duo</b>. Le micro se coupe à chaque changement de canal. Si les voix masquées sont activées, la Petite Fille peut écouter la meute et le Médium parler aux morts. Une voix modifiée peut rester reconnaissable.</p>
    <p>Au clavier, utilise les flèches pour regarder, les chiffres 1 à 9 pour choisir une cible, R pour recentrer, Espace pour choisir au centre et Entrée pour ouvrir la discussion.</p>
    ${roleGroups.map(([group, ids]) => `<h3>${group}</h3>${ids.filter(id => roles[id]).map(id => `<div class="roleLine">${roleCard(id,{mini:true})}<p><b>${esc(roleName(id))}</b>${esc(roleDescription(id))}</p></div>`).join('')}`).join('')}
    <p>Les règles complètes apparaissent dans ton rôle et les messages de la partie. La composition choisie par l’hôte détermine les camps présents.</p>
  </div>`);
}
const teams = {village:'Village',wolves:'Meute',vampires:'Vampires',solo:'Solitaire',none:'Objectif personnel'};
function identity() {
  const game = state?.game;
  if (!game) return;
  const me = game.me;
  const visions = game.visions ?? [];
  const notes = (me.details ?? []).slice(1);
  if (visions.length && notes.at(-1)?.endsWith(visions.at(-1).roleName + '.')) notes.pop();
  dialog(`${roleCard(me.role,{mini:true})}<h2>${esc(me.roleName)}</h2>
    <div class="over">${esc(teams[me.team])}</div><p>${esc(roleDescription(me.role))}</p>
    ${notes.map(detail => `<p>${esc(detail)}</p>`).join('')}
    ${game.wolfMates?.length ? `<p>Alliés de la meute · ${game.wolfMates.map(nameOf).join(', ')}</p>` : ''}
    ${game.vampireMates?.length ? `<p>Vampires · ${game.vampireMates.map(nameOf).join(', ')}</p>` : ''}
    ${visions.length ? '<h3>Mes visions</h3>' + visions.map(v => `<p>Nuit ${v.day} · ${nameOf(v.target)} · ${esc(v.roleName)}</p>`).join('') : ''}
    <h3>Autour de toi</h3>${game.players.map(person => `<div class="row">${face(person.seat,person.appearance)}<span>${esc(person.name)}</span><small>${person.alive ? person.isCaptain ? 'Capitaine' : person.bot ? 'Automate' : 'En vie' : 'Éliminé · ' + esc(roleName(person.publicRole))}</small></div>`).join('')}`);
}
function composition() {
  const counts = state?.game?.roleCounts ?? state?.config?.counts ?? {};
  dialog(`<div class="over">Composition publique</div><h2>Les rôles en jeu</h2><p>Les identités restent secrètes jusqu’à leur révélation.</p>
    <div class="compositionList">${Object.entries(counts).filter(([, count]) => count > 0).map(([id, count]) => `<div class="row">${roleIcon(id)}<span>${esc(roleName(id))}</span><strong>× ${count}</strong></div>`).join('')}</div>`);
}
// Menu previews never change the host configuration or a player's night vision.
const landscapes=[
  {name:'Forêt nocturne',map:'bois',night:true},
  {name:'Boisbrume',map:'bois',night:false},
  {name:'Automne',map:'automne',night:false},
  {name:'Hiver',map:'neige',night:false}
];
let landscape=0;
for(const [button,step] of [['landscapePrev',-1],['landscapeNext',1]]){
  $(button).onclick=()=>{
    if(screen!=='home')return;
    landscape=(landscape+step+landscapes.length)%landscapes.length;
    $('landscapeName').textContent=landscapes[landscape].name;
    drawWorld();
  };
}
let fixedSky=localStorage.getItem('bb-fixed-sky')==='1';
$('graphics').onclick=()=>{
  const presets=[
    ['eco','Éco','Résolution réduite, sans ombres portées.'],
    ['normal','Équilibré','Ombres douces et résolution adaptée à l’écran.'],
    ['high','Élevé','Contours et ombres plus fins sur les appareils puissants.']
  ];
  dialog(`<h2>Qualité graphique</h2>${world.setQuality ? `<div id="qualityList">${presets.map(([id,name,detail])=>
    `<button class="chip" data-quality="${id}"><strong>${name}</strong><span>${detail}</span></button>`).join('')}</div>` : ''}
    <label id="fixedSkyOption"><input type="checkbox" id="fixedSky" ${fixedSky?'checked':''}>
      <span>Astres fixes<small>La lumière change sans déplacer le soleil ni la lune.</small></span>
    </label>
    <label class="flashOption"><input type="checkbox" id="flashes" ${flashes?'checked':''} ${prefersReduced?'disabled':''}> Éclairs pendant les orages</label>
    <p>Ces réglages restent sur cet appareil.</p>`);
  $('flashes').onchange=event=>{
    flashes=event.target.checked;localStorage.setItem('bb-no-flashes',flashes?'0':'1');drawWorld();
  };
  $('fixedSky').onchange=event=>{
    fixedSky=event.target.checked;
    localStorage.setItem('bb-fixed-sky',fixedSky?'1':'0');
    drawWorld();
  };
  const buttons=modal.querySelectorAll('[data-quality]');
  const select=id=>buttons.forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.quality===id)));
  select(localStorage.getItem('bb-quality')||'normal');
  for(const btn of buttons)btn.onclick=()=>{
    const id=btn.dataset.quality;
    world.setQuality(id);
    localStorage.setItem('bb-quality',id);
    select(id);
  };
};
let eveningSky = false;
function climate(){
  return {weather:!state?'clear':(state.game?state.config:draftConfig)?.weather??'auto',
    seed:state?.matchId??state?.code??'BOISBRUME',offset,flashes};
}
function drawWorld() {
  const game = state?.game;
  const size = game?.players?.length ?? (Math.min(20,Math.max(4,countRoles(draftConfig?.counts ?? state?.config?.counts) || 6)));
  const lobbyPlayers = state?.players ?? cast;
  world.update({ players: scenePlayers(game) ?? lobbyPlayers, playerCount: size, me: screen==='end'?null:game?.me?.id ?? null,
    ...climate(),publicTalk:['day','lobby'].includes(state?.voiceChannel),
    dread:villageDread(game),lobby:screen==='lobby',
    spectator:!!(screen==='game'&&game.me.alive===false&&!waitingForShot(game,game.me.id)&&state.config.freeSpectate&&!game.canAct&&!game.night),
    ended:screen==='end',
    title:screen==='home', fixedSky, eveningSky:screen==='home'?landscapes[landscape].night:screen==='lobby'||eveningSky,
    skyElapsed:game && (['dawn','role'].includes(game.phase) || (game.phase==='voteResult' && eveningSky))
      ? state.now-game.phaseStartedAt : undefined,
    night: screen==='home'?landscapes[landscape].night:!!game?.night, selected: game?.selected ?? null, hovered,
    map: screen==='home' ? landscapes[landscape].map : game ? state.config?.map ?? 'bois' : draftConfig?.map ?? state?.config?.map ?? 'bois' });
}
function ensureRoleControls() {
  if ($('roleSettings').children.length) return;
  html('roleSettings', roleGroups.map(([group, ids]) => `<div class="roleGroup"><h4>${group}</h4>${ids.filter(id => roles[id]).map(id => `<div class="roleEditor" title="${esc(roleDescription(id))}" data-role="${id}">
    ${roleIcon(id)}<span>${esc(roleName(id))}</span><div class="quantity"><button type="button" data-adjust="-1" aria-label="Réduire ${esc(roleName(id))}">−</button><input type="number" min="0" max="20" value="0" aria-label="Nombre de ${esc(roleName(id))}"><button type="button" data-adjust="1" aria-label="Ajouter ${esc(roleName(id))}">+</button></div></div>`).join('')}</div>`).join(''));
}
function editConfig(change) {
  if (!state || state.host !== state.me || state.game) return;
  draftConfig = change;
  configDirty = !sameConfig(draftConfig, state.config);
  lobby();
  drawWorld();
}
function lobby() {
  if (!state || state.game) return;
  ensureRoleControls();
  const host = state.host === state.me;
  const config = host && draftConfig ? draftConfig : state.config;
  const total = countRoles(config?.counts);
  const humans = state.players.filter(p => p.online).length;
  $('code').textContent = state.code;
  const ready=state.players.filter(p=>p.online&&p.ready).length;
  const isReady=!!state.players.find(p=>p.id===state.me)?.ready;
  const status=humans+' / '+total+' au village · '+ready+' prêt'+(ready>1?'s':'');
  $('readySummary').textContent=status;
  $('villageCode').textContent=state.code;
  $('ready').setAttribute('aria-pressed',String(isReady));
  $('ready').textContent=isReady?'✓ Prêt':'Je suis prêt';
  show('ignite',host);
  show('library',host);
  show('share',typeof navigator.share==='function');
  $('weather').value=config.weather;
  $('weather').disabled=!host;
  const reach={
    checking:'Vérification du lien Internet en cours… Tu peux déjà préparer les rôles.',
    unverified:'Lien pas encore vérifié. Attends la confirmation avant de partager l’invitation.',
    verified:'Lien Internet vérifié. Partage le lien complet avec tes amis.',
    joined:'Un invité est connecté par Internet. Partage le lien complet pour inviter d’autres amis.'
  };
  $('reach').textContent=state.internet?
    (host&&reach[state.linkStatus]||'Internet · Partage le lien complet, le code seul ne suffit pas.'):
    'Réseau local · Pour jouer à distance, ouvre « Jouer par Internet.command ».';
  show('renew',state.internet&&host);
  for(const key of ['relay','maskedVoices']){
    $(key).checked=!!config[key];
    $(key).disabled=!host||key==='relay'&&state.internet;
  }
  let saved;
  try { saved = parseConfig(JSON.parse(localStorage.getItem('boisbrume.config') || 'null')); } catch {}
  show('restore', !!(host && saved?.counts && !sameConfig(saved,config)));
  $('restore').onclick = () => {
    if (!saved?.counts) return;
    selectedPreset = null;
    editConfig({ ...parseConfig(saved), ...(state.internet?{relay:true}:{}), autoStart:false });
    notify('Réglages récupérés. Vérifie-les avant de les enregistrer.');
  };
  $('joined').textContent = `${humans} / ${total}`;
  $('totalRoles').textContent = `${total} place${total > 1 ? 's' : ''}`;
  $('size').textContent = total;
  $('roleSummary').textContent = `${total} rôle${total > 1 ? 's' : ''}`;
  html('campSummary',roleGroups.map(([group,ids])=>{
    const count=ids.reduce((sum,id)=>sum+(config.counts[id]??0),0);
    return count?`<li><strong>${count}</strong> ${esc(group)}</li>`:'';
  }).join(''));
  const seatCount = Math.max(total, state.players.length);
  html('seats', Array.from({ length: seatCount }, (_, seat) => {
    const occupant = state.players.find(p => p.seat === seat);
    return `<div data-speaker="${esc(occupant?.id)}" class="row ${occupant ? '' : 'empty'}">${face(seat,occupant?.appearance)}<span>${occupant ? esc(occupant.name) + (occupant.id === state.me ? ' · toi' : '') : 'Place libre'}</span>
      <small>${occupant ? !occupant.online ? 'Absent' : occupant.ready ? '✓ Prêt' : occupant.id === state.host ? 'Hôte' : 'Présent' : config.fill ? 'Automate au lancement' : ''}</small>
      ${host && occupant && occupant.id !== state.me ? `<button class="kick" data-kick="${esc(occupant.id)}" title="Retirer ${esc(occupant.name)}" aria-label="Retirer ${esc(occupant.name)}">×</button>` : ''}</div>`;
  }).join(''));
  const missing = total - humans;
  $('lobbyHint').textContent = state.countdown != null ? `Le village s’éveille dans ${Math.ceil(state.countdown)} s…` :
    total < 4 || total > 20 ? 'Prévois entre 4 et 20 rôles.' :
      missing < 0 ? `Ajoute ${-missing} rôle${missing < -1 ? 's' : ''} pour les joueurs présents.` :
        missing > 0 && config.fill ? `${missing} place${missing > 1 ? 's' : ''} confiée${missing > 1 ? 's' : ''} à des automates.` :
          missing > 0 ? `Il manque ${missing} joueur${missing > 1 ? 's' : ''}. Invite des amis ou modifie la composition.` :
            startError(config,humans)??'Toutes les places sont occupées.';
  const blocked=startError(config,humans);
  $('villageCount').textContent=state.countdown!=null?$('lobbyHint').textContent:status;
  $('hostHint').textContent = host ? configDirty ? 'Enregistre les réglages avant le lancement.' : 'L’hôte choisit quand la partie commence.' : 'En attente du lancement par l’hôte.';
  $('setup').classList.toggle('readonly', !host);
  show('start', host);
  $('ignite').disabled=$('start').disabled = !host || total < 4 || total > 20 || !!blocked;
  $('ignite').title=blocked??'Lancer la partie';
  show('applyConfig', host);
  $('applyConfig').disabled = !configDirty;
  for (const input of $('roleSettings').querySelectorAll('.roleEditor input')) {
    const id = input.closest('.roleEditor').dataset.role;
    if (document.activeElement !== input) input.value = config.counts?.[id] ?? 0;
    input.disabled = !host;
    input.closest('.roleEditor').classList.toggle('included', !!config.counts?.[id]);
  }
  for (const button of $('roleSettings').querySelectorAll('button')) button.disabled = !host;
  for (const button of $('presets').children) {
    button.disabled = !host;
    button.classList.toggle('selected', button.dataset.preset === selectedPreset);
  }
  for (const button of $('mapOptions').children) {
    button.disabled = !host;
    button.setAttribute('aria-pressed', button.dataset.map === config.map);
  }
  for (const id of ['fast', 'fill', 'freeSpectate', 'autoStart']) { $(id).checked = !!config[id]; $(id).disabled = !host; }
  $('placement').value = config.placement ?? 'random';
  $('placement').disabled = !host;
  for (const button of document.querySelectorAll('[data-size]')) button.disabled = !host || total + Number(button.dataset.size) < 4 || total + Number(button.dataset.size) > 20;
}
function ending(game) {
  const host = state.host === state.me;
  const label = game.winnerLabel ?? (game.winner === 'wolves' ? 'La meute triomphe' : game.winner === 'village' ? 'Le village triomphe' : 'La partie est terminée');
  const result=resultOf(state);
  remember(result);
  html('end', `<h2>${esc(label)}</h2>
    <strong class="outcome">${game.winners?.includes(state.me) ? 'Victoire' : game.winner === 'draw' ? 'Égalité' : 'Défaite'} · ${esc(game.me.roleName)}</strong>
    ${summaryText(result,esc)}
    <p class="awards">${game.winners?.length ? 'Gagnants · ' + game.winners.map(nameOf).join(', ') : 'Aucun gagnant'}</p>
    <div id="scores">${game.players.map(person => `<div class="row ${esc(person.publicRole ?? '')} ${game.winners.includes(person.id)?'won':''}">
      ${face(person.seat,person.appearance)}<span>${esc(person.name)}${person.id === state.me ? ' · toi' : ''}</span>
      <small>${icon(person.publicRole)}<span>${esc(roleName(person.publicRole))}<em>${esc(teams[person.publicTeam])}</em></span></small></div>`).join('')}</div>
    ${host ? `<button class="btn gold" id="again">${state.solo ? 'Rejouer' : 'Retour au salon'}</button>` : '<p>L’hôte peut préparer une nouvelle partie.</p>'}
    <button class="btn" id="back">Menu principal</button>`);
  if (host) $('again').onclick = () => send({ type: 'rematch' });
  $('back').onclick = leave;
}
function updateChannels() {
  const channels = state?.channels ?? [];
  const signature = channels.map(c => c.id).join('|');
  if (signature !== channelSignature) {
    const old = selectedChannel;
    channelSignature = signature;
    if (!channels.some(c => c.id === old)) { selectedChannel = channels[0]?.id ?? null; $('message').value = ''; }
  }
  html('channel', channels.map(channel => `<option value="${esc(channel.id)}">${esc(channel.label)}</option>`).join(''));
  if (selectedChannel && $('channel').value !== selectedChannel) $('channel').value = selectedChannel;
  $('channel').hidden = channels.length < 2;
  $('listening').textContent = state?.listening || (state?.voiceLabel ? `Voix · ${state.voiceLabel}` : '');
  const allowed = channels.length > 0 && !state?.solo;
  $('message').disabled = !allowed;
  $('message').placeholder = allowed ? `Écrire · ${channels.find(c => c.id === selectedChannel)?.label ?? channels[0].label}` :
    state?.game && !state.game.me?.alive && !waitingForShot(state.game,state.game.me.id) ? 'Mode spectateur' : 'Discussion indisponible';
  $('chat').lastElementChild.disabled = !allowed;
  show('message', allowed);
  $('chat').lastElementChild.hidden = !allowed;
}
function chatFeed() {
  if (!state) return;
  updateChannels();
  const game = state.game;
  const expanded = $('journal').classList.contains('open');
  const messages = [...(game?.events ?? []), ...(state.chat ?? [])].sort((a, b) => a.at - b.at);
  const feed = $('feed'), nearEnd = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 35;
  const concise = expanded ? messages : messages.filter(m=>m.kind!=='phase' && (m.kind!=='system'||m.at>=game?.phaseStartedAt));
  let visible = expanded ? messages : concise.slice(-2);
  if (!expanded && game?.phase === 'vote') {
    const latest = messages.findLast(message => message.speaker && message.at >= game.phaseStartedAt);
    if (latest && !visible.includes(latest)) visible = [latest, ...concise.slice(-1)];
  }
  html('feed', visible.map(message => `<div class="${esc(message.kind ?? 'speech')}">
    ${message.label ? `<small>${esc(message.label)}</small>` : ''}${message.speaker ? `<b>${esc(message.name ?? player(message.speaker)?.name ?? 'Anonyme')} </b>` : ''}${esc(message.text)}</div>`).join(''));
  if (nearEnd || !expanded) feed.scrollTop = feed.scrollHeight;
}
function log(open) {
  if (open) unlockView();
  $('journal').classList.toggle('open', open);
  if (!state) return;
  chatFeed();
  if (open) {
    $('feed').scrollTop = $('feed').scrollHeight;
    if (!$('message').disabled) $('message').focus();
  } else $('message').blur();
}
function render(message) {
  const previousMessage=state,oldGame = state?.game, previous = screen;
  offset=message?.now?message.now-Date.now():0;
  state = message;
  const game = message?.game;
  eveningSky = evening(game,eveningSky);
  sound.ambience?.(game && game.phase !== 'ended' && game.phase !== 'role' ? (game.night ? 'night' : 'day') : null);
  if (game) for (const person of game.players){
    const member=message.players.find(m=>m.id===person.id);
    person.looking=publicView(game) && !!member?.looking;
    person.gaze=person.looking ? member.gaze : 0;
    person.pitch=person.looking ? member.pitch : 0;
    person.appearance=member?.appearance;
  }
  screen = !message ? 'home' : !game ? 'lobby' : game.phase === 'ended' ? 'end' : 'game';
  document.body.dataset.screen = screen;
  for (const id of ['home', 'lobby', 'game', 'end']) show(id, id === screen);
  show('foot', !message);
  show('history',!message);
  show('graphics',!message);
  if(screen!==previous)document.body.classList.toggle('inVillage',screen==='lobby');
  show('villageBar',screen==='lobby'&&document.body.classList.contains('inVillage'));
  const waiting=waitingForShot(game,game?.me.id);
  const departed=screen==='game'&&!game.me.alive&&!waiting;
  document.body.classList.toggle('hunterTurn',waiting&&game.canAct);
  document.body.classList.toggle('departed',departed);
  sound.departed(departed);
  show('exit', !!message && screen !== 'end');
  show('stop', !!message && screen === 'game' && !message.solo && message.host === message.me);
  show('mic', !!message && !message.solo && screen !== 'end');
  show('voiceSettings', !!message && !message.solo && screen !== 'end');
  show('voiceStrip', !!message && !message.solo && screen !== 'end');
  show('journal', screen === 'game' || screen === 'lobby');
  document.body.classList.toggle('dealing', game?.phase === 'role' && !prefersReduced);
  if (screen !== previous) {
    document.querySelector('dialog.atelier-dialog[open]')?.close();
    unlockView();
    if (modal.open) modal.close();
    world.reset();
    log(false);
    hovered = null;
    selectedChoice = null;
    $('message').value = '';
    if (screen === 'lobby') configDirty = false;
  }
  if (screen === 'lobby') {
    if (message.host!==message.me){configDirty=false;pendingStart=false;}
    if(previous!=='lobby'||previousMessage?.host!==message.host){
      selectedPreset=['classic','powers','chaos'].find(mode => sameConfig(message.config,
        {...message.config,counts:preset(countRoles(message.config.counts),mode)}))??null;
    }
    if (!configDirty || !draftConfig) draftConfig = clone(message.config);
    else if (sameConfig(draftConfig, message.config)) {
      configDirty = false;
      try { localStorage.setItem('boisbrume.config',JSON.stringify(message.config)); } catch {}
      if (pendingStart) { pendingStart = false; send({ type: 'start', fast: draftConfig.fast }); }
    }
  }
  const changed = !!game && (oldGame?.phase !== game.phase || oldGame?.phaseStartedAt !== game.phaseStartedAt ||
    (game.phase==='hunter'&&oldGame?.pendingHunters?.[0]!==game.pendingHunters?.[0]));
  if (changed || (game && !viewConnected)) {
    drag = null;
    keyboardAim = false;
    // Keep both camera angles local. A new public vote must not automatically
    // transmit the direction of the previous private action.
    held.clear();
    outgoingGaze.reset(world.gaze(),world.pitch?.()??0);
  }
  if(changed){
    if ((game.phase==='role' || (waiting && game.canAct)) && modal.open) modal.close();
    if (waiting && game.canAct) log(false);
    selectedChoice = null;
    hovered = null;
    const deaths = ['dawn', 'voteResult'].includes(game.phase) ? game.lastDeaths ?? [] : [];
    sound.cue(deaths.length ? 'death' : game.phase);
    if (game.canAct && document.activeElement !== $('message')) log(false);
  }
  // Animate only a transition witnessed locally, never replay an old death
  // when reconnecting or crossing from the lobby to a different match.
  const continuous=game && oldGame && viewConnected && message.matchId===previousMessage.matchId && !prefersReduced;
  if (continuous) for (const id of departuresDue(oldGame,game)) world.strike(id);
  drawWorld();
  if (changed || !continuous) world.react?.();
  const reaction=continuous && publicReaction(oldGame,game);
  if (reaction) world.react?.(reaction.kind,reaction.id);
  if (screen === 'lobby') lobby();
  if (screen === 'end') ending(game);
  if (screen === 'game') hud(game, changed);
  else {
    show('sleep', false);
    const participants=screen==='end'?game.players:screen==='lobby'?message.players:[];
    html('labels',participants.filter(p=>p.alive!==false).map(p=>{
      const winner=game?.winners?.includes(p.id);
      const mark=winner?'★ ':!game&&p.id===state.host?icon('crown'):'';
      const detail=(p.id===state.me?' · toi':p.online===false?' · absent':'')+(!game&&p.ready&&p.online?' ✓':'');
      return `<span class="tag villageName ${winner?'winner':''}" data-id="${esc(p.id)}" data-speaker="${esc(p.id)}" hidden><b>${mark}${esc(p.name)}${detail}</b></span>`;
    }).join(''));
  }
  roleEffects.update(message,previousMessage);
  show('composition', screen === 'game');
  if (message) chatFeed();
}
function activeChoice(game) {
  if (!game?.canAct) return null;
  const choices = game.choices ?? [];
  let choice = choices.find(c => c.needsTarget && c.type === selectedChoice);
  if (!choice) {
    // Poison is irreversible. A Witch must explicitly arm the potion first.
    choice = choices.find(c => c.needsTarget && c.type === 'vote') ??
      choices.find(c => c.needsTarget && c.type === 'douse');
    selectedChoice = choice?.type ?? null;
  }
  return choice;
}
function availableTargets(game) {
  const choice = activeChoice(game);
  return choice ? choice.eligible ?? game.eligible ?? [] : [];
}
function canPick(game) { return !!game?.canAct && !!activeChoice(game); }
function updateTimer(game,now) {
  const duration=Math.max(1,game.phaseEndsAt-game.phaseStartedAt);
  const left=Math.max(0,Math.min(duration,game.phaseEndsAt-now));
  const period=game.phase==='role'?'Distribution':(game.night?'Nuit ':'Jour ')+game.day;
  const label=period+' · '+Math.ceil(left/1000)+' s';
  if ($('day').textContent!==label) $('day').textContent=label;
  $('meter').firstChild.style.transform='scaleX('+(left/duration)+')';
}
function hud(game, changed = false) {
  const { phase, me } = game;
  const awake = game.awake ?? game.canAct;
  asleep = phase === 'role' || (game.night && !awake);
  show('sleep', asleep && phase !== 'role');
  $('phaseTitle').textContent = game.phaseLabel ?? 'Le village attend';
  updateTimer(game,state.now);
  const recentAlert = (game.events ?? []).findLast(event =>
    ['alert', 'warning'].includes(event.kind) && event.at >= game.phaseStartedAt);
  const danger = typeof game.alert === 'string' ? game.alert : recentAlert?.text ?? '';
  $('danger').textContent = danger;
  show('danger', !!danger);
  html('identity', roleIcon(me.role) + `<span><small>${waitingForShot(game,me.id) ? (game.canAct?'À toi de jouer':'En attente') : !me.alive ? 'Spectateur' : me.isCaptain ? 'Capitaine' : 'Ton rôle'}</small>${esc(me.roleName)}</span>`);
  const count = countRoles(game.roleCounts ?? state.config?.counts);
  html('composition', `${icon('users')}<span>Composition · ${count}</span>`);
  // The initial deal is the only full-screen card. Keep the village visible
  // during results and use the existing action line for actionable information.
  const deal = phase === 'role';
  let prompt = game.canAct ? esc(game.hint ?? 'À toi de jouer.') : '';
  if (phase==='hunter' && !asleep) {
    prompt=game.canAct?'Clique sur un joueur pour l’emporter avec toi.':nameOf(game.pendingHunters[0])+' choisit sa cible.';
  } else if (!game.canAct && phase === 'seer' && game.seerResult) {
    const seen = game.seerResult;
    prompt = nameOf(seen.target) + ' · ' + esc(seen.roleName);
  } else if (!game.canAct && ['detective','slayer'].includes(phase) && me.alive) {
    const result = game.events.findLast(e => e.kind === 'result' && e.at >= game.phaseStartedAt);
    if (result) prompt = esc(result.text);
  } else if (!game.canAct && me.alive && me.role === 'medium' && game.night &&
             state.channels?.some(channel => channel.id === 'dead')) {
    prompt = 'Ouvre le journal pour parler aux défunts sans révéler ton nom.';
  } else if (showingResults(game)) {
    const dead = game.lastDeaths ?? [];
    if (dead.length > 3) prompt = dead.length + ' morts · Rôles dans le journal';
    else if (dead.length) prompt = dead.map(p => esc(p.name) + ' · ' + esc(p.roleName)).join(' &nbsp; / &nbsp; ');
    else if (phase === 'voteResult' && game.lastVote?.kind === 'captain') prompt = 'Capitaine · ' + nameOf(game.captain);
    else prompt = phase === 'dawn' ? 'Personne n’est mort cette nuit.' : 'Personne n’a été éliminé.';
  }
  if (game.selected && game.canAct && ['cupid','detective'].includes(phase)) prompt='Premier choix · '+nameOf(game.selected)+' · Reclique pour annuler.';
  else if (game.selected && game.canAct) prompt += ` · Ton choix : ${game.selected === me.id ? 'toi-même' : nameOf(game.selected)}.`;
  const choice = activeChoice(game);
  if (choice?.type === 'poison') prompt = 'Potion de mort · Choisis la personne à empoisonner.';
  const targets = availableTargets(game);
  const powers = (game.canAct ? game.choices ?? [] : []).map(option => {
    if (option.type === 'vote' && choice?.type === 'vote') return '';
    const selected = option.needsTarget && selectedChoice === option.type;
    return `<button class="chip ${selected ? 'selected' : ''} ${option.type === 'save' ? 'life' : option.type === 'poison' ? 'danger' : ''}" data-action="${esc(option.type)}" aria-pressed="${selected}">${selected && option.type==='poison'?'Annuler la visée':esc(option.label)}</button>`;
  }).join('');
  show('reveal', deal);
  html('reveal', deal ? roleCard(me.role,{deal:true}) : '');
  show('cross', !asleep && !showingResults(game));
  html('prompt', prompt);
  html('power', powers);
  const maxVotes = game.voteParticipantCount ??
    (phase === 'wolves' ? 1 + (game.wolfMates ?? []).filter(id => player(id)?.alive).length :
      phase === 'vampires' ? Math.max(1, 1 + (game.vampireMates ?? []).filter(id => player(id)?.alive).length) :
        game.players.filter(person => person.alive).length);
  const portraits = needsPortraits(game) ? targets : [];
  html('targets', portraits.map((id, index) => {
    const person = player(id);
    if (!person) return '';
    const percent = person.votes ? Math.round(person.votes / Math.max(1, maxVotes) * 100) : 0;
    return `<button class="chip ${id === game.selected ? 'selected' : ''}" data-id="${esc(id)}" title="${index + 1} · ${esc(person.name)}" aria-pressed="${id === game.selected}">${face(person.seat,person.appearance)}<span class="clip">${id === me.id ? 'Moi' : esc(person.name)}</span>${person.votes ? `<small>${person.votes} · ${percent} %</small>` : ''}</button>`;
  }).join(''));
  show('targetScroller', portraits.length > 0);
  if (portraits.length) requestAnimationFrame(updateScrollHints);
  else $('targetCount').textContent = '';
  updateControls();
  html('labels', asleep ? '' : game.players.filter(person => (person.alive||waitingForShot(game,person.id)) && person.id !== me.id).map(person => `<button class="tag ${person.id === game.selected ? 'taken' : ''}" data-id="${esc(person.id)}" data-speaker="${esc(person.id)}" ${targets.includes(person.id) ? '' : 'disabled'} hidden>
    ${person.votes ? `<small>${person.votes} vote${person.votes > 1 ? 's' : ''} · ${Math.round(person.votes / Math.max(1, maxVotes) * 100)} %</small>` : ''}<b>${person.isCaptain ? icon('crown') : ''}${(game.wolfMates ?? []).includes(person.id) ? icon('wolf') : ''}${esc(person.name)}</b></button>`).join(''));
  if (changed) position();
}
function position() {
  const used = [];
  const center = innerWidth / 2;
  const projections = [...$('labels').children].map(tag => ({ tag, place: world.project(tag.dataset.id) }))
    .sort((a, b) => Math.abs(a.place?.x - center) - Math.abs(b.place?.x - center));
  for (const { tag, place } of projections) {
    let x = place?.x, y = place?.y;
    const label=tag.querySelector('b');
    const village=screen==='lobby';
    const width = village
      ? Math.min(210,18+(label?.querySelector('.icon')?18:0)+(label?.textContent.length??5)*(innerWidth<=760?7.5:9))
      : Math.min(210,28+(label?.textContent.length??5)*10);
    if(village)x=Math.min(innerWidth-width/2-4,Math.max(width/2+4,x));
    let visible = !!place?.visible && x >= 22 && x <= innerWidth - 22 && y >= 35 && y <= innerHeight - 35;
    const height = tag.querySelector('small') ? 50 : 29;
    const box = { left: x - width / 2, right: x + width / 2, top: y - height, bottom: y };
    if (visible) {
      const overlaps=()=>used.some(other => box.left < other.right + 8 && box.right > other.left - 8 && box.top < other.bottom + 4 && box.bottom > other.top - 4);
      if (village && overlaps() && y>124) {
        y-=height+6;
        box.top=y-height;
        box.bottom=y;
      }
      if(overlaps())visible=false;
    }
    tag.hidden = !visible;
    if (visible) {
      tag.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-100%)`;
      used.push(box);
    }
  }
}
function updateScrollHints() {
  const rail = $('targets');
  const overflow = rail.scrollWidth > rail.clientWidth + 8;
  show('targetsPrev', overflow);
  show('targetsNext', overflow);
  $('targetsPrev').disabled = rail.scrollLeft <= 10;
  $('targetsNext').disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 10;
  $('targetCount').textContent = overflow ? `Fais défiler les ${rail.children.length} cibles` : '';
}
function action(type, target) {
  const game = state?.game;
  if (!game?.canAct || !(game.choices ?? []).some(option => option.type === type)) return;
  sound.cue('select');
  send({ type: 'act', matchId:state.matchId,actionId:Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-'), phase: game.phase, turn: game.turn, action: { type, target } });
}
function pick(id) {
  const game = state?.game;
  const choice = activeChoice(game);
  if (!choice || !availableTargets(game).includes(id)) return;
  if (id !== game.me.id && !world.project(id)?.visible) world.focus(id);
  action(choice.type, id);
}
function aim(id) {
  if (hovered === id) return;
  hovered = id;
  drawWorld();
}
$('power').onclick = event => {
  const type = event.target.closest('button')?.dataset.action;
  if (!type || !state?.game) return;
  const choice = state.game.choices?.find(option => option.type === type);
  if (!choice) return;
  if (choice.needsTarget) {
    selectedChoice = type==='poison' && selectedChoice===type ? null : type;
    if(!selectedChoice){unlockView();aim(null);}
    hud(state.game);
    if (selectedChoice && canLock()) lockView();
  }
  else action(type);
};
for (const key of ['labels', 'targets']) {
  $(key).onclick = event => pick(event.target.closest('button')?.dataset.id);
  $(key).onpointerover = event => aim(event.target.closest('button')?.dataset.id);
  $(key).onpointerleave = () => aim(null);
}
$('targets').addEventListener('scroll', updateScrollHints, { passive: true });
$('targetsPrev').onclick = () => $('targets').scrollBy({ left: -Math.round($('targets').clientWidth * .72), behavior: 'smooth' });
$('targetsNext').onclick = () => $('targets').scrollBy({ left: Math.round($('targets').clientWidth * .72), behavior: 'smooth' });
window.addEventListener('resize', updateScrollHints);
function needsPortraits(game) {
  // A dead player has no avatar to point at (the Priest can revive one).
  return touchControls.matches || game.phase === 'priest';
}
function showingResults(game) {
  return game.phase === 'dawn' || game.phase === 'voteResult';
}
function canLock() {
  return screen === 'game' && !asleep && !showingResults(state.game) && !modal.open &&
    !$('journal').classList.contains('open') && !needsPortraits(state.game) &&
    (!state.game.canAct || canPick(state.game));
}
function unlockView() {
  drag = null;
  keyboardAim = false;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  if ($('game').classList.contains('freeAim')) {
    $('game').classList.remove('freeAim');
    markTarget(null);
    aim(null);
    updateControls();
  }
}
function updateControls() {
  const ready = canLock();
  if (!ready && locked()) unlockView();
  show('aimLock', ready && !locked() && !locking);
  let hint = '';
  if (ready && locked()) {
    const self = availableTargets(state.game).includes(state.game.me.id);
    hint = [canPick(state.game) && (state.game.selected ? 'Reclique pour annuler' : 'Clic pour choisir'), self && 'Vise tes pieds pour te cibler', 'Échap pour libérer la souris'].filter(Boolean).join(' · ');
  }
  $('aimHint').textContent = hint;
  show('aimHint', !!hint);
}
function lockFailed() {
  if (!locking) return;
  locking = false;
  // Some browsers deny pointer lock. Map the window to the whole semicircle
  // of visible seats and the floor, keeping the same reticle and click.
  if (canLock()) $('game').classList.add('freeAim');
  updateControls();
}
function lockView() {
  if (!canLock() || locking || locked()) return;
  locking = true;
  drag = null;
  document.activeElement?.blur();
  if (!canvas.requestPointerLock) return lockFailed();
  try { canvas.requestPointerLock()?.catch(lockFailed); }
  catch { lockFailed(); }
}
function centerTarget() {
  if (screen !== 'game' || asleep || modal.open || !$('reveal').hidden ||
      $('journal').classList.contains('open') || !canPick(state.game)) return null;
  const id = world.aimTarget();
  return availableTargets(state.game).includes(id) ? id : null;
}
function markTarget(id) {
  const cross = $('cross'), label = $('aimName');
  if (id) {
    const p = player(id);
    const name = id === state.me ? 'Moi' : p.name;
    const text = p.votes ? name + ' · ' + p.votes + (p.votes > 1 ? ' votes' : ' vote') : name;
    if (label.textContent !== text) label.textContent = text;
    if (cross.dataset.aimId !== id) cross.dataset.aimId = id;
  } else if (cross.dataset.aimId) delete cross.dataset.aimId;
  cross.classList.toggle('ready', !!id);
  if (label.hidden === !!id) label.hidden = !id;
}
$('aimLock').onclick = lockView;
document.addEventListener('pointerlockerror', lockFailed);
document.addEventListener('pointerlockchange', () => {
  locking = false;
  $('game').classList.remove('freeAim');
  keyboardAim = false;
  drag = null;
  aim(null);
  markTarget(null);
  updateControls();
});
touchControls.addEventListener('change', () => {
  if (screen === 'game') hud(state.game);
});
document.addEventListener('mousemove', event => {
  if (!locked() || !canLock()) return;
  if (document.pointerLockElement === canvas) {
    world.turn(event.movementX * .0025, event.movementY * .0025);
  } else {
    world.reset();
    world.turn((event.clientX / innerWidth - .5) * 3.6, (event.clientY / innerHeight - .5) * 3.1);
  }
});
canvas.addEventListener('mousedown', event => {
  if (event.button === 0 && locked() && canLock()) pick(centerTarget());
});
canvas.onpointerdown = event => {
  if (locked() || locking || screen !== 'game' || asleep || event.button !== 0) return;
  if ($('journal').classList.contains('open')) { log(false); return; }
  canvas.setPointerCapture(event.pointerId);
  drag = { x: event.clientX, y: event.clientY, distance: 0, pointerId: event.pointerId };
};
canvas.onpointermove = event => {
  if (locked() || locking || screen !== 'game' || asleep) return;
  if (keyboardAim) { keyboardAim = false; markTarget(null); aim(null); }
  if (drag) {
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    drag.distance += Math.abs(dx) + Math.abs(dy);
    if (drag.distance > 5) world.turn(-dx * .005, -dy * .005);
    drag.x = event.clientX; drag.y = event.clientY;
    aim(null);
  } else if (canPick(state.game) && (!canLock() || state.game.phase==='hunter')) {
    const id = world.hit(event.clientX, event.clientY);
    aim(availableTargets(state.game).includes(id) ? id : null);
    canvas.style.cursor = hovered ? 'pointer' : 'grab';
  } else canvas.style.cursor = 'grab';
};
canvas.onpointerup = event => {
  if (!drag || event.pointerId !== drag.pointerId) return;
  if (drag.distance <= 5 && screen === 'game' && !locked()) {
    const target=world.hit(event.clientX,event.clientY);
    if (state.game.phase==='hunter' && availableTargets(state.game).includes(target)) pick(target);
    else if (event.pointerType === 'mouse' && canLock()) lockView();
    else pick(target);
  }
  drag = null;
};
canvas.onlostpointercapture = () => { drag = null; };
const held = new Set();
window.onblur = () => { held.clear(); unlockView(); };
window.onkeyup = event => held.delete(event.key);
window.onkeydown = event => {
  if (modal.open || !state || screen === 'end' || document.querySelector('dialog.atelier-dialog[open]')) return;
  if (event.key === 'Escape') {
    if (locked()) unlockView();
    else if ($('journal').classList.contains('open')) log(false);
    else if (screen === 'game') { keyboardAim = false; markTarget(null); aim(null); }
    else if (screen==='lobby'&&!document.body.classList.contains('inVillage')) $('seeVillage').click();
    else quit();
    return;
  }
  if (event.target.matches('input,select,textarea')) return;
  if (event.key === 'Enter') { log(!$('journal').classList.contains('open')); return; }
  if (screen !== 'game' || asleep) return;
  if (event.repeat) return;
  if (event.key.startsWith('Arrow')) { keyboardAim = true; held.add(event.key); event.preventDefault(); }
  if (event.key.toLowerCase() === 'r') world.reset();
  if (event.key === ' ' && (event.target === document.body || locked() || keyboardAim)) {
    event.preventDefault();
    pick(centerTarget());
  }
  if (/^Digit[1-9]$/.test(event.code)) pick(availableTargets(state.game)[Number(event.code[5]) - 1]);
};
let weatherTime=-Infinity,lastFrame = performance.now();
function frame(time) {
  if(time-weatherTime>80){
    weatherTime=time;
    if (screen==='game') updateTimer(state.game,Date.now()+offset);
    const active=screen==='game'&&state.game.phase!=='role';
    sound.updateWeatherAudio({...climate(),...(!active?{weather:'clear'}:{}),now:Date.now()+offset});
  }
  const delta = Math.min(40, time - lastFrame) * .002;
  lastFrame = time;
  if(screen==='end'||(screen==='lobby'&&document.body.classList.contains('inVillage')))position();
  if (screen === 'game' && !asleep) {
    if (held.size && !modal.open) world.turn((held.has('ArrowRight') - held.has('ArrowLeft')) * delta, (held.has('ArrowDown') - held.has('ArrowUp')) * delta);
    if (locked() || keyboardAim) {
      const target = centerTarget();
      markTarget(target);
      aim(target);
    } else if ($('cross').dataset.aimId) markTarget(null);
    if (viewConnected && !state.solo && !modal.open && sock?.readyState===WebSocket.OPEN && publicView(state.game)) {
      const update=outgoingGaze.sample(state.game,time,world.gaze(),world.pitch?.()??0);
      if (update) send(update);
    }
    position();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
for (const element of document.querySelectorAll('[data-icon]')) element.innerHTML = icon(element.dataset.icon);
function soundIcon() {
  const button = $('sound');
  button.title = sound.enabled ? 'Couper les effets sonores' : 'Activer les effets sonores';
  button.setAttribute('aria-label', button.title);
  button.innerHTML = icon(sound.enabled ? 'sound' : 'mute');
}
document.addEventListener('click', event => {
  sound.unlock();
  if (event.target.closest('button') && !event.target.closest('#sound')) sound.cue('click');
}, true);
$('sound').onclick = () => { sound.toggle(); soundIcon(); };
$('rules').onclick = help;
$('composition').onclick = composition;
$('stop').onclick = stopGame;
$('full').hidden = !document.fullscreenEnabled;
$('full').onclick = async () => {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
  catch { notify('Le plein écran est indisponible.'); }
};
$('dismiss').onclick = () => modal.close();
modal.onclick = event => {
  if (event.target === modal) {
    const bounds = modal.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) modal.close();
  }
};
$('identity').onclick = identity;
$('customize').onclick=customize;
$('dress').onclick=customize;
$('inviteVillage').onclick=()=>$('copy').click();
$('ignite').onclick=()=>$('start').click();
$('ready').onclick=()=>{
  if(screen==='lobby')send({type:'ready',ready:$('ready').getAttribute('aria-pressed')!=='true'});
};
$('history').onclick=()=>openHistory({dialog,esc});
$('library').onclick=()=>openLibrary({dialog,esc,current:draftConfig,load:config=>{
  if(state?.host!==state?.me||state?.game)throw Error('Seul l’hôte peut charger une composition.');
  if(countRoles(config.counts)<state.players.length)throw Error('Il manque des places pour les joueurs présents.');
  selectedPreset=null;
  editConfig({...config,autoStart:false,relay:state.internet||config.relay});
  modal.close();notify('Composition chargée. Vérifie les réglages avant de lancer.');
}});
$('seeVillage').onclick=()=>{document.body.classList.add('inVillage');show('villageBar',true);$('showLobby').focus();};
$('showLobby').onclick=()=>{document.body.classList.remove('inVillage');show('villageBar',false);$('seeVillage').focus();};
$('share').onclick=async()=>{
  const url=state.inviteUrl||location.origin+'/?salon='+encodeURIComponent(state.code);
  try{await navigator.share({title:'Boisbrume',text:'Rejoins mon village',url});}
  catch(error){if(error.name!=='AbortError')notify('Partage indisponible. Tu peux copier le lien du salon.');}
};
$('weather').onchange=()=>editConfig({...draftConfig,weather:$('weather').value});
$('profile').onclick = () => joinForm('profile');
$('create').onclick = () => joinForm('create');
$('join').onclick = () => joinForm('join');
$('solo').onclick = () => send({ type: 'create', name: nickname, solo: true });
$('exit').onclick = quit;
$('renew').onclick = () => {
  dialog('<h2>Nouveau lien ?</h2><p>Les anciens liens ne permettront plus de rejoindre le salon. Les joueurs présents restent connectés.</p><button class="btn gold" id="renewConfirm">Renouveler le lien</button>');
  $('renewConfirm').onclick=()=>{send({type:'renewInvite'});modal.close();};
};
$('copy').onclick = async () => {
  const link = state?.inviteUrl || `${location.origin}${location.pathname}?salon=${encodeURIComponent(state.code)}`;
  try { await navigator.clipboard.writeText(link); notify('Lien du salon copié !'); }
  catch {
    const field = document.createElement('textarea');
    field.value = link;
    document.body.append(field); field.select();
    if (document.execCommand('copy')) notify('Lien du salon copié !');
    else { dialog(`<h2>Partager le salon</h2><p>Copie ce lien pour inviter tes amis.</p><input readonly value="${esc(link)}">`); }
    field.remove();
  }
};
$('start').onclick = () => {
  if (!state || state.host !== state.me || state.game) return;
  if (configDirty) { pendingStart = true; send({ type: 'configure', config: draftConfig }); }
  else send({ type: 'start', fast: draftConfig.fast });
};
$('applyConfig').onclick = () => { if (configDirty) send({ type: 'configure', config: draftConfig }); };
$('presets').onclick = event => {
  const mode = event.target.closest('button')?.dataset.preset;
  if (!mode || !draftConfig) return;
  selectedPreset = mode;
  editConfig({ ...draftConfig, counts: preset(countRoles(draftConfig.counts), mode) });
};
document.querySelector('.sizeRow').onclick = event => {
  const step = Number(event.target.closest('button')?.dataset.size);
  if (!step || !draftConfig) return;
  const size = Math.max(4, Math.min(20, countRoles(draftConfig.counts) + step));
  // Preserve a hand-composed deck. Presets can still be resized in one click.
  const counts=selectedPreset ? preset(size,selectedPreset) : resizeSeats(draftConfig.counts,step);
  if(!counts)return notify('Choisis le rôle à retirer dans le livre.');
  editConfig({...draftConfig,counts});
};
$('roleSettings').onclick = event => {
  const button = event.target.closest('button[data-adjust]');
  if (!button || !draftConfig) return;
  const id = button.closest('[data-role]').dataset.role;
  const counts = { ...draftConfig.counts };
  counts[id] = Math.max(0, Math.min(20, (counts[id] ?? 0) + Number(button.dataset.adjust)));
  selectedPreset = null;
  editConfig({ ...draftConfig, counts });
};
$('roleSettings').onchange = event => {
  const input = event.target.closest('input');
  if (!input || !draftConfig) return;
  const id = input.closest('[data-role]').dataset.role;
  const counts = { ...draftConfig.counts, [id]: Math.max(0, Math.min(20, Number(input.value) || 0)) };
  selectedPreset = null;
  editConfig({ ...draftConfig, counts });
};
$('mapOptions').onclick = event => {
  const map = event.target.closest('button')?.dataset.map;
  if (map && draftConfig) editConfig({ ...draftConfig, map });
};
for (const id of ['fast', 'fill', 'freeSpectate', 'autoStart','relay','maskedVoices']) $(id).onchange = () => { if (draftConfig) editConfig({ ...draftConfig, [id]: $(id).checked }); };
$('placement').onchange = () => { if (draftConfig) editConfig({ ...draftConfig, placement: $('placement').value }); };
$('seats').onclick = event => {
  const id = event.target.closest('[data-kick]')?.dataset.kick;
  if (!id || state?.host !== state?.me) return;
  dialog(`<h2>Retirer ${nameOf(id)} ?</h2><p>Cette personne pourra rejoindre de nouveau si une place est libre.</p><button class="btn gold" id="stay">Garder</button><button class="btn" id="kickConfirm">Retirer</button>`);
  $('stay').onclick = () => modal.close();
  $('kickConfirm').onclick = () => { modal.close(); send({ type: 'kick', id }); };
};
$('log').onclick = () => log(!$('journal').classList.contains('open'));
$('channel').onchange = () => { selectedChannel = $('channel').value; $('message').value = ''; chatFeed(); };
$('chat').onsubmit = event => {
  event.preventDefault();
  const input = $('message');
  if (input.disabled || !selectedChannel || !input.value.trim()) return;
  send({ type: 'chat', text: input.value, channel: selectedChannel });
  input.value = '';
};
window.addEventListener('pagehide', () => voice.update(null));
profile(); soundIcon(); render(null); connect();
if (invitedCode && !session) joinForm('join', invitedCode);
