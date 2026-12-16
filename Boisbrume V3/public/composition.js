import {roles,preset} from './catalog.js';
export const defaultConfig=()=>({counts:preset(6),map:'bois',autoStart:false,fast:false,fill:false,placement:'random',relay:false,maskedVoices:false,weather:'auto',freeSpectate:false});
export const deckOf=config=>Object.entries(config.counts).flatMap(([id,n])=>Array(n).fill(id));

// Keep special roles when the host adds a seat. If there is no ordinary
// villager to remove, only the host can decide which power to give up.
export function resizeSeats(counts, step) {
  const size=Object.values(counts).reduce((sum,n)=>sum+n,0);
  if (![1,-1].includes(step) || size+step<4 || size+step>20) return null;
  const n=(counts.villager??0)+step;
  if (n<0) return null;
  const result={...counts,villager:n};
  if (!n) delete result.villager;
  return result;
}

export function parseConfig(value) {
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Configuration invalide.');
  const {map='bois',autoStart=false,placement='random',fill=false,fast=false,counts,relay=false,maskedVoices=false,weather='auto',freeSpectate=false}=value;
  if(!['auto','clear','rain','storm'].includes(weather)||typeof freeSpectate!=='boolean')throw Error('Météo ou observation invalide.');
  if(typeof relay!=='boolean'||typeof maskedVoices!=='boolean')throw Error('Options vocales invalides.');
  if(!['bois','neige','automne'].includes(map)||!['random','ordered'].includes(placement)||
    typeof autoStart!=='boolean'||typeof fill!=='boolean'||typeof fast!=='boolean')throw Error('Options de salon invalides.');
  if(!counts||typeof counts!=='object'||Array.isArray(counts))throw Error('Choisis une composition.');
  const clean={};
  let size=0;
  for(const [role,n] of Object.entries(counts)){
    if(!Object.hasOwn(roles,role)||!Number.isInteger(n)||n<0||n>20)throw Error('Effectif ou rôle invalide.');
    if(n)clean[role]=n;
    size+=n;
  }
  if(size<4||size>20)throw Error('Prévois entre 4 et 20 rôles.');
  return {counts:clean,map,placement,fill,fast,autoStart,relay,maskedVoices,weather,freeSpectate};
}

export function startError(config,count) {
  const deck=deckOf(config);
  if(count>deck.length)return 'Ajoute suffisamment de rôles pour tous les joueurs.';
  if(count<deck.length&&!config.fill)return 'Il manque '+(deck.length-count)+' joueur(s). Ajuste la composition ou invite tes amis.';
  const camps=new Set();
  for(const [i,id] of deck.entries()){
    if(['wolf','black','big'].includes(id))camps.add('meute');
    else if(id==='vampire')camps.add('clan');
    else if(['white','assassin','pyro'].includes(id))camps.add('solo'+i);
    else if(!['jester','survivor'].includes(id))camps.add('village');
    if(id==='dog')camps.add('meute');
  }
  if(camps.size<2)return 'Prévois au moins deux camps opposés.';
  return null;
}

