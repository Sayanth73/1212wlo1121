import {getLook,normalizeAppearance} from './public/appearance.js';
import { createServer as http } from 'node:http';
import { createServer as https } from 'node:https';
import { readFile, readdir } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { WebSocketServer, WebSocket } from 'ws';
import {access,communicationState,post,resetMessages} from './communications.js';
import {defaultConfig,deckOf,parseConfig,startError,shuffled} from './config.js';
import { Game } from './engine.js';

import {routeVoices,voiceState,resetAudio,relayAudio} from './voice-router.js';

// Freeze the identity of this process even if a new archive replaces its files.
async function sourceVersion() {
  const root=import.meta.dirname;
  const sources=(await readdir(root,{withFileTypes:true}))
    .filter(file=>file.isFile() && /^(?:[^.].*\.js|package(?:-lock)?\.json)$/.test(file.name))
    .map(file=>file.name);
  for(const file of await readdir(join(root,'public'),{recursive:true,withFileTypes:true})){
    if(file.isFile() && /\.(js|html|css|svg|png|webp|ogg|woff2)$/.test(file.name))
      sources.push(relative(root,join(file.parentPath,file.name)));
  }
  const hash=createHash('sha256');
  for(const name of sources.sort()){
    const data=await readFile(join(root,name));
    hash.update(name+'\0'+data.length+'\0').update(data);
  }
  return hash.digest('hex');
}
const version=await sourceVersion();
if(process.argv[2]==='--fingerprint'){
  console.log(version);
  process.exit(0);
}

// A managed deployment must never fall back to the open LAN lobby.
const {PUBLIC_ORIGIN,RAILWAY_PUBLIC_DOMAIN,RAILWAY_ENVIRONMENT_ID,RAILWAY_SERVICE_ID}=process.env;
const publicOrigin=PUBLIC_ORIGIN||(RAILWAY_PUBLIC_DOMAIN && 'https://'+RAILWAY_PUBLIC_DOMAIN);
if((RAILWAY_ENVIRONMENT_ID||RAILWAY_SERVICE_ID)&&!publicOrigin)
  throw Error('Railway : génère un domaine public ou définis PUBLIC_ORIGIN avant de démarrer.');
const remote=publicOrigin?new URL(publicOrigin):null;
const hostSecret=process.env.HOST_SECRET;
if(remote&&(remote.protocol!=='https:'||remote.pathname!=='/'||remote.username||remote.password||
  remote.search||remote.hash||!hostSecret||hostSecret.length<24))
  throw Error('PUBLIC_ORIGIN exige une origine HTTPS et une clé HOST_SECRET de 24 caractères ou plus.');
const iceServers=JSON.parse(process.env.ICE_SERVERS||'[]');
if(!Array.isArray(iceServers))throw Error('ICE_SERVERS doit contenir une liste JSON.');
const inviteKey=()=>randomBytes(24).toString('hex');
const files = {
  '/three.module.min.js': 'three/build/three.module.min.js',
  '/three.core.min.js': 'three/build/three.core.min.js',
  '/pixel.woff2': '@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2',
  '/body.woff2': '@fontsource/nunito/files/nunito-latin-800-normal.woff2'
};
const types = {'.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.ogg':'audio/ogg'};
const {HTTPS_KEY, HTTPS_CERT}=process.env;
if(!!HTTPS_CERT!==!!HTTPS_KEY)throw Error('HTTPS_KEY et HTTPS_CERT sont requis ensemble.');
const server = HTTPS_CERT ? https({key:await readFile(HTTPS_KEY),cert:await readFile(HTTPS_CERT)}) : http();
const protocol=HTTPS_CERT?'https://':'http://';
server.on('request',async (req,res) => {
  try {
    let path = new URL(req.url,'http://localhost').pathname;
    if(path==='/health'){res.writeHead(200,{'Content-Type':'text/plain','Cache-Control':'no-store','X-Boisbrume-Version':version});res.end('Boisbrume');return;}
    if(path === '/') path='/index.html';
    const mime=types[extname(path)];
    if (!mime || !/^\/[a-zA-Z0-9._/-]+$/.test(path) || path.includes('..') || path.includes('//')) throw Error();
    const file=Object.hasOwn(files,path) ? 'node_modules/'+files[path] : 'public'+path;
    const bytes=await readFile(new URL(file,import.meta.url));
    res.writeHead(200,{'Content-Type':mime,'X-Content-Type-Options':'nosniff','Cache-Control':Object.hasOwn(files,path)?'public, max-age=3600':'no-cache','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(self)'});
    res.end(bytes);
  } catch {res.writeHead(404);res.end('Introuvable');}
});
const sockets=new WebSocketServer({server,path:'/ws',maxPayload:16384,verifyClient:({origin,req})=>{
  if (!origin) return !remote;
  if(remote)return origin===remote.origin||origin==='http://127.0.0.1:'+server.address().port&&origin==='http://'+req.headers.host;
  try {return new URL(origin).host===req.headers.host;} catch {return false;}
}});
const rooms=new Map();
let linkStatus=remote&&process.send?'checking':null;
if(remote&&process.send)process.on('message',message=>{
  if(!['checking','verified','unverified'].includes(message?.linkStatus))return;
  linkStatus=message.linkStatus;
  for(const room of rooms.values())if(!room.game)broadcast(room);
});
const makeID=()=>randomBytes(8).toString('hex');
const botNames=['Basile','Lison','Malo','Iris','Gaspard','Céleste','Émile','Louison','Éloi','Romy','Tilio','Agathe','Sacha','Camille','Ninon','Arthur','Olivia','Félix','Lou','Soline','Aloïs','Lucie','Jules','Cléo','Charles','Édith','Titouan','Louna','Tom','Rose','Ana','Théo','Ilan','Paul','Léon','Léo','Océane','Ava','Noé','Nora','Léa'];
function send(ws,data) {
  if(ws?.readyState===WebSocket.OPEN && ws.bufferedAmount<300000) ws.send(JSON.stringify(data));
}
function fail(ws,message) {send(ws,{type:'error',message});}
function cleanName(name) {
  return typeof name==='string' ? name.normalize('NFC').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,16) : '';
}
function code() {
  let id;
  do {id=Array.from({length:5},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)]).join('');} while(rooms.has(id));
  return id;
}
function addressFor(ws,room){
  if(remote)return remote.origin+'/?salon='+room.code+'#invitation='+room.invitation;
  if(!ws.origin)return undefined;
  const url=new URL(ws.origin);
  if(['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&host==='0.0.0.0'){
    const lan=Object.entries(networkInterfaces()).filter(([name])=>!name.startsWith('utun'))
      .flatMap(([,list])=>list).find(net=>net.family==='IPv4'&&!net.internal&&
        /^(10[.]|192[.]168[.]|172[.](1[6-9]|2[0-9]|3[01])[.])/.test(net.address));
    if(lan)url.hostname=lan.address;
  }
  url.searchParams.set('salon',room.code);
  return url.toString();
}
function broadcast(room) {
  const full=!room.game&&room.config.autoStart&&room.members.every(m=>m.ws)&&
    room.members.length===deckOf(room.config).length&&!startError(room.config,room.members.length);
  if(!full)room.startAt=null;
  else if(!room.startAt)room.startAt=Date.now()+5000;
  const countdown=room.startAt?Math.ceil((room.startAt-Date.now())/1000):null;
  const publicLook=room.game&&['vote','captain','tiebreak'].includes(room.game.phase);
  const players=room.members.map(({id,name,appearance,ready,seat,ws,gaze,connection})=>{
    const alive=room.game?.players.find(p=>p.id===id)?.alive;
    const looking=!!(publicLook&&alive&&ws&&room.game.phaseStartedAt===gaze?.at);
    return {id,name,appearance,ready:!!ws&&ready,seat,connection,online:!!ws,
      gaze:looking?gaze.yaw:0,pitch:looking?gaze.pitch:0,looking};
  });
  const hiddenLooks=publicLook?players.map(p=>({...p,gaze:0,pitch:0,looking:false})):players;
  const connectedGuest=remote&&room.members.some(m=>m.ws?.origin===remote.origin&&m.id!==room.host);
  const views=new Map();
  if(room.game)for(const m of room.members)if(m.ws)views.set(m.id,room.game.view(m.id));
  const grants=new Map(room.members.filter(m=>m.ws).map(m=>[m.id,access(room,m.id,views.get(m.id))]));
  routeVoices(room,grants);
  // Faction cosmetics are sent only to fellow voters during their own turn.
  for(const [id,view] of views){
    if(view.phase==='vote'||view.phase==='tiebreak'){
      const top=Math.max(0,...view.players.map(p=>p.votes));
      if(top&&view.me.alive&&view.players.some(p=>p.id===id&&p.votes===top)){
        view.alert=view.phase==='vote'?'Tu es en tête des votes d’élimination.':'Le capitaine pourrait t’éliminer.';
      }
    }
    const group=grants.get(id).voice;
    if(group!=='wolves'&&group!=='vampires')continue;
    for(const publicPlayer of view.players){
      const p=room.game.players.find(player=>player.id===publicPlayer.id);
      if(!p?.alive)continue;
      if(group==='wolves'&&p.wolfPack)publicPlayer.packVisible=true;
      if(group==='vampires'&&p.role==='vampire')publicPlayer.clanVisible=true;
    }
  }
  for (const member of room.members) {
    if(!member.ws) continue;
    send(member.ws,{type:'state',matchId:room.game?room.matchId:null,code:room.code,host:room.host,me:member.id,
      players:views.get(member.id)?.me.alive?players:hiddenLooks,config:room.config,countdown,inviteUrl:member.inviteUrl,
      ...communicationState(room,member,views.get(member.id),grants),
      ...voiceState(member),internet:!!remote,
      linkStatus:connectedGuest?'joined':linkStatus,iceServers:member.audio?.relay?[]:iceServers,
      game:views.get(member.id)??null,fast:room.fast,solo:room.solo,now:Date.now()});
  }
}
function assignHost(room) {
  room.host=(room.members.find(m=>m.id===room.host&&m.ws)??room.members.find(m=>m.ws)??room.members[0])?.id;
}
function unbind(ws,explicit=false) {
  const {room,member}=ws;
  if(!room||!member||member.ws!==ws) return;
  member.ws=null;
  member.gaze=null;
  member.offlineSince=Date.now();
  ws.member=ws.room=null;
  if (explicit) {
    member.token=null;
    if(!room.game || room.game.phase==='ended') {room.members=room.members.filter(m=>m!==member);if(!room.game)lobbySeats(room);}
    else {
      const player=room.game.players.find(p=>p.id===member.id);
      if(player){
        if(room.config.fill)player.bot=true;
        else room.game.forfeit(member.id,Date.now());
      }
    }
  }
  if(!room.members.some(m=>m.ws)){
    room.emptySince=Date.now();
    if(explicit && !room.members.some(m=>m.token)) {rooms.delete(room.code);return;}
  }
  assignHost(room);
  broadcast(room);
}
function bind(ws,room,member) {
  if(member.ws && member.ws!==ws){
    const old=member.ws;
    old.room=old.member=null;
    old.close(4001,'Reconnexion');
  }
  ws.room=room;ws.member=member;member.ws=ws;member.offlineSince=null;
  member.gaze=null;
  member.connection=makeID();
  member.inviteUrl=addressFor(ws,room);
  room.emptySince=null;
  if(room.game) {
    const p=room.game.players.find(p=>p.id===member.id);
    if(p) p.bot=false;
  }
  assignHost(room);
  send(ws,{type:'session',code:room.code,token:member.token,id:member.id});
}
function lobbySeats(room){
  room.members.forEach((m,i)=>{m.seat=i;m.gaze=null; m.accepted=new Set();});
}
function returnToLobby(room){
  room.config.autoStart=false;
  room.game=null;
  room.members=room.members.filter(m=>m.ws);
  resetAudio(room);
  resetMessages(room);
  lobbySeats(room);
  assignHost(room);
}
function start(room,fast) {
  const current=room.members.filter(m=>m.ws);
  const error=startError(room.config,current.length);
  if(error)return error;
  const deck=deckOf(room.config);
  const players=current.map(({id,name})=>({id,name,bot:false}));
  const names=shuffled(botNames.filter(n=>!players.some(p=>p.name.toLowerCase()===n.toLowerCase())));
  while(players.length<deck.length)players.push({id:makeID(),name:names.pop(),bot:true});
  const seats=room.config.placement==='ordered'?players:shuffled(players);
  seats.forEach((p,i)=>p.seat=i);
  const quick=room.solo||(fast??room.config.fast)===true;
  const game=new Game(seats,{fast:quick,now:Date.now(),deck});
  room.fast=quick;
  room.game=game;
  room.matchId=makeID();
  room.members=current;
  for(const m of current){
    m.ready=false;
    m.seat=seats.find(p=>p.id===m.id).seat;
    m.gaze=null; m.accepted=new Set();
  }
  resetAudio(room);
  resetMessages(room);
}
function handle(ws,m) {
  if(!m || typeof m.type!=='string') return fail(ws,'Message invalide.');
  if(m.type==='leave') {unbind(ws,true);send(ws,{type:'left'});return;}
  if(!ws.room){
    const c=typeof m.code==='string'?m.code.trim().toUpperCase():'';
    let room=rooms.get(c);
    if(m.type==='resume'){
      const member=room?.members.find(p=>p.token&&p.token===m.token);
      if(!member) return send(ws,{type:'error',expired:true,message:'Ce salon a expiré.'});
      bind(ws,room,member);broadcast(room);return;
    }
    if(m.type!=='create'&&m.type!=='join')return fail(ws,'Rejoins un salon.');
    const name=cleanName(m.name);
    if(!name) return fail(ws,'Choisis un pseudo avec des lettres ou des chiffres.');
    if(m.type==='create') {
      if(remote&&m.hostSecret!==hostSecret)return fail(ws,'Ouvre le lien privé de l’hôte pour créer une partie.');
      if(rooms.size>=300) return fail(ws,'Serveur complet.');
      room={code:code(),members:[],game:null,config:{...defaultConfig(),fill:m.solo===true,fast:m.solo===true,relay:!!remote},remote:!!remote,invitation:inviteKey(),fast:false,solo:m.solo===true};
      rooms.set(room.code,room);
    } else {
      if(remote&&(!room||m.invitation!==room.invitation))return fail(ws,'Lien incomplet ou expiré. Demande le dernier lien à l’hôte.');
      if(!room||room.solo)return fail(ws,'Salon introuvable. Vérifie le code.');
      if(room.game)return fail(ws,'La partie a déjà commencé.');
      if(room.members.length>=deckOf(room.config).length)return fail(ws,'Salon complet. L’hôte peut ajouter des places.');
      if(room.members.some(p=>p.name.toLowerCase()===name.toLowerCase())) return fail(ws,'Ce pseudo est déjà pris.');
    }
    const seat=room.members.length;
    const member={name,ready:false,appearance:getLook(seat,m.appearance),id:makeID(),seat,token:randomBytes(24).toString('hex')};
    room.members.push(member);bind(ws,room,member);
    if(room.solo)start(room,true);
    broadcast(room);return;
  }
  const {room,member}=ws;
  const game=room.game;
  if(m.type==='ready'||m.type==='appearance'){
    if(game||room.solo||member.ws!==ws)return fail(ws,'Action réservée au salon multijoueur.');
    if(m.type==='ready'){
      if(typeof m.ready!=='boolean')return fail(ws,'État de préparation invalide.');
      if(member.ready===m.ready)return;
      member.ready=m.ready;
    }else{
      const appearance=normalizeAppearance(m.appearance);
      if(!appearance)return fail(ws,'Apparence invalide.');
      member.appearance=appearance;
    }
    broadcast(room);return;
  }
  if(m.type==='whisper'){
    const rights=access(room,member.id);
    if(!game||game.phase==='role'||!rights.writing.includes('lovers')||typeof m.enabled!=='boolean')
      return fail(ws,'La conversation privée est indisponible.');
    member.coupleVoice=m.enabled;
    broadcast(room);return;
  }
  if(m.type==='renewInvite'&&remote&&room.host===member.id&&!game){
    room.invitation=inviteKey();
    for(const person of room.members)person.inviteUrl=addressFor(person.ws,room);
    broadcast(room);return;
  }
  if(m.type==='look'){
    if(!game||!['vote','captain','tiebreak'].includes(game.phase)||
       !game.players.find(p=>p.id===member.id)?.alive||member.ws!==ws||
       m.phaseStartedAt!==game.phaseStartedAt||!Number.isFinite(m.yaw)||!Number.isFinite(m.pitch))return;
    const now=Date.now();
    if(member.gaze?.at!==game.phaseStartedAt)member.lastLookAt=0;
    if(now-(member.lastLookAt??0)<80)return;
    member.lastLookAt=now;
    const yaw=Math.min(Math.PI,Math.max(-Math.PI,m.yaw));
    const pitch=Math.min(.75,Math.max(-.75,m.pitch));
    member.gaze={at:game.phaseStartedAt,yaw,pitch};
    for(const other of room.members){
      if(other!==member&&other.ws&&game.players.find(p=>p.id===other.id)?.alive)
        send(other.ws,{type:'look',id:member.id,yaw,pitch,phaseStartedAt:game.phaseStartedAt});
    }
    return;
  }
  if(m.type==='voice'){
    const other=room.members.find(p=>p.id===m.to);
    const channel=access(room,member.id).voice;
    if(channel&&!room.solo&&!member.audio?.relay&&other?.ws&&other!==member&&m.signal!=null&&
       channel===access(room,other.id).voice&&(!game||m.channel===channel)){
      send(other.ws,{type:'voice',from:member.id,channel,signal:m.signal});
    }
    return;
  }
  if(m.type==='chat'){
    const err=post(room,member,m);
    if(err)return fail(ws,err);
  }else if(['start','rematch','configure','stop','kick'].includes(m.type)){
    if(room.host!==member.id)return fail(ws,'Cette action est réservée à l’hôte.');
    if(m.type==='configure'&&!game&&!room.solo){
      let config;
      try{config=parseConfig(m.config);}catch(e){return fail(ws,e.message);}
      if(deckOf(config).length<room.members.length)return fail(ws,'Prévois une place par personne présente dans le salon.');
      if(remote)config.relay=true;
      room.config=config;room.startAt=null;
    }else if(m.type==='kick'&&!game){
      const other=room.members.find(p=>p.id===m.id);
      if(!other||other===member)return fail(ws,'Joueur introuvable.');
      if(other.ws){
        const client=other.ws;
        unbind(client,true);
        send(client,{type:'left'});
        fail(client,'L’hôte t’a retiré du salon.');
      }else{
        room.members=room.members.filter(p=>p!==other);
        lobbySeats(room);
      }
    }else if(m.type==='start'&&!game){
      const error=start(room,m.fast);
      if(error)return fail(ws,error);
    }else if(m.type==='stop'&&game&&!room.solo){
      returnToLobby(room);
    }else if(m.type==='rematch'&&game?.phase==='ended'){
      if(room.solo)start(room,true);
      else returnToLobby(room);
    }else return fail(ws,'Action indisponible.');
  }else if(m.type==='act'&&game){
    if(typeof m.action?.type!=='string')return fail(ws,'Choix invalide.');
    const now=Date.now();
    game.tick(now);
    if((m.turn!==undefined && m.turn!==game.turn)||(m.phase!==undefined && m.phase!==game.phase))return fail(ws,'Le tour est terminé.');
    if(!game.view(member.id).choices.some(c=>c.type===m.action.type))return fail(ws,'Action indisponible.');
    if(m.matchId!==undefined&&m.matchId!==room.matchId)return fail(ws,'Cette partie est terminée.');
    if(m.actionId!==undefined){
      if(typeof m.actionId!=='string'||!m.actionId.length||m.actionId.length>64)return fail(ws,'Identifiant invalide.');
      if(member.accepted.has(m.actionId))return;
    }
    const err=game.act(member.id,{type:m.action.type,target:typeof m.action.target==='string'?m.action.target:undefined},now);
    if(err)return fail(ws,err);
    if(m.actionId){
      member.accepted.add(m.actionId);
      if(member.accepted.size>128)member.accepted.delete(member.accepted.values().next().value);
    }
  } else return fail(ws,'Action indisponible.');
  broadcast(room);
}
sockets.on('connection',(ws,req)=>{
  ws.origin=req.headers.origin;
  ws.pongOK=true;
  ws.on('pong',()=>ws.pongOK=true);
  ws.on('error',()=>ws.terminate());
  ws.on('close',()=>unbind(ws));
  let credit=30,last=Date.now();
  let soundCredit=12,lastSound=Date.now();
  ws.on('message',(raw,binary)=>{
    if(binary){
      const now=Date.now();
      soundCredit=Math.min(12,soundCredit+Math.max(0,now-lastSound)/35);lastSound=now;
      if(soundCredit>=1&&raw.length===644){soundCredit--;relayAudio(ws,raw);}
      return;
    }
    const now=Date.now();credit=Math.min(30,credit+(now-last)/90);last=now;
    if(credit<1)return;credit--;
    let data;
    try{data=JSON.parse(raw.toString());}catch{return fail(ws,'Message illisible.');}
    try{handle(ws,data);}catch(error){
      console.error('Message refusé',error);
      fail(ws,'Impossible de traiter cette action.');
    }
  });
});
setInterval(()=>{
  for(const ws of sockets.clients) {
    if(!ws.pongOK)ws.terminate();
    else {ws.pongOK=false;ws.ping();}
  }
},20000).unref();
setInterval(()=>{
  const now=Date.now();
  for(const room of rooms.values()) {
    if(room.emptySince&&now-room.emptySince>120000){rooms.delete(room.code);continue;}
    if(!room.game&&room.startAt){
      if(now>=room.startAt){
        room.startAt=null;
        if(room.members.every(m=>m.ws))start(room);
      }
      broadcast(room);
      continue;
    }
    if(!room.game||room.game.phase==='ended'){
      const size=room.members.length;
      room.members=room.members.filter(m=>m.ws||now-m.offlineSince<60000);
      if(!room.members.length)rooms.delete(room.code);
      else if(size!==room.members.length){if(!room.game)lobbySeats(room);assignHost(room);broadcast(room);}
    }else {
      for(const member of room.members)if(!member.ws&&now-member.offlineSince>30000) {
        const p=room.game.players.find(p=>p.id===member.id);
        if(p&&room.config.fill)p.bot=true;
        else if(p?.alive&&now-member.offlineSince>60000)room.game.forfeit(member.id,now);
      }
      room.game.tick(now);
      broadcast(room);
    }
  }
},400).unref();
const host=process.env.HOST||'0.0.0.0';
server.listen(Number(process.env.PORT??4175),host,()=>{
  const {port}=server.address();
  if(remote&&process.send)process.send({ready:true});
  console.log('Boisbrume • '+protocol+'localhost:'+port);
  if(host==='0.0.0.0')for(const entry of Object.values(networkInterfaces()).flat()){
    if(entry.family==='IPv4'&&!entry.internal) console.log('Réseau • '+protocol+entry.address+':'+port);
  }
});
