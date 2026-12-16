// Role effects are built exclusively from the recipient's filtered game view.
// `effect` records originate in the private event list and never leave it.
const meta={
  wolf:['#c7614a','wolf'],black:['#a64156','wolf'],big:['#c7614a','wolf'],white:['#d3d9e0','wolf'],
  seer:['#b8a5f5','seer'],witch:['#8fcfbe','witch'],
  cupid:['#ed9baa','cupid'],guard:['#a6c7c3','guard'],
  vampire:['#b95a79','vampire'],medium:['#b9c8df','medium'],
  assassin:['#a4a0ad','assassin'],priest:['#e9dbab','priest'],
  pyro:['#efab67','pyro'],jester:['#e5b884','jester']
};
const phaseRoles={wolves:['wolf','black','big','white','dog','wild'],vampires:['vampire'],seer:['seer'],witch:['witch'],cupid:['cupid'],guard:['guard'],medium:['medium'],assassin:['assassin'],black:['black'],big:['big'],white:['white'],priest:['priest'],pyro:['pyro'],jester:['jester']};
// All paths are authored here. They contain no names, roles of other players, or server text.
const scenes={
  wolf:`<g class="fx-claws"><path d="M32 7 23 51 30 42 28 62M58 4 51 49 57 41 57 64M83 8 79 53 86 44 88 65"/></g><circle class="fx-moon" cx="140" cy="29" r="20"/><path class="fx-woods" d="M110 64v-20l-7 9m7-14 8 9m28 16V43l-7 10m7-15 8 10m17 16V49l-7 6m7-13 7 8"/>`,
  seer:`<circle class="fx-crystal-glow" cx="87" cy="40" r="33"/><circle class="fx-crystal" cx="87" cy="39" r="27"/><path class="fx-glint" d="M67 28q15-17 33-5m-31 23q7 15 21 14"/><path class="fx-reveal" d="M81 46q-11-7 0-14 8-5 14 1 4 6-7 11v6m0 5h.1"/><path d="M65 69h46m-40-5h34"/><g class="fx-orbit"><circle cx="87" cy="5" r="2"/><circle cx="118" cy="38" r="2"/><circle cx="87" cy="70" r="2"/><circle cx="56" cy="38" r="2"/></g>`,
  witch:`<g class="fx-flask fx-life"><path d="M42 8h25m-20 0v17L34 52q-7 17 9 18h25q16-1 9-18L61 25V8"/><path class="fx-liquid" d="M37 52q10-4 20 0 11 4 19-1 5 16-8 18H43q-13-1-6-17"/><circle cx="50" cy="57" r="2"/><circle cx="61" cy="62" r="2.5"/></g><g class="fx-flask fx-death"><path d="M111 8h25m-20 0v17l-14 27q-7 17 9 18h25q16-1 9-18l-14-27V8"/><path class="fx-liquid" d="M104 52q9 4 20 0 11-4 19 1 5 15-8 17h-24q-13-1-7-18"/><circle cx="116" cy="61" r="2"/><circle cx="132" cy="57" r="2.5"/></g>`,
  cupid:`<path class="fx-cupid-line" d="M26 56q61-60 127 0"/><path class="fx-heart fx-heart-one" d="M24 57q-15-11-12-22 4-12 13-7 9-5 13 7 3 11-14 22z"/><path class="fx-heart fx-heart-two" d="M153 57q-15-11-12-22 4-12 13-7 9-5 13 7 3 11-14 22z"/><path class="fx-arrow" d="M26 59 149 24m-9-6 10 6-7 9"/>`,
  guard:`<ellipse class="fx-aura" cx="90" cy="42" rx="43" ry="34"/><path class="fx-shield" d="M90 7 122 20v23q-1 23-32 34-31-11-32-34V20z"/><path class="fx-shield-core" d="M90 20 111 28v15q-1 16-21 22-20-6-21-22V28z"/><path d="M90 29v28m-13-15h26"/>`,
  vampire:`<path class="fx-bat" d="M66 28 44 17l2 24-14-6 9 20 23-10 24 20 24-20 23 10 9-20-14 6 2-24-22 11-22-18z"/><path class="fx-mist fx-mist-one" d="M16 62q26-14 55-2t58-3 36-2"/><path class="fx-mist fx-mist-two" d="M4 72q23-10 53 0t60-2 57-1"/><circle class="fx-eye" cx="77" cy="38" r="2"/><circle class="fx-eye" cx="101" cy="38" r="2"/>`,
  medium:`<g class="fx-spirit fx-spirit-one"><path d="M47 60V36q0-19 18-19t18 19v24l-9-5-9 5-9-5z"/><circle cx="57" cy="39" r="2"/><circle cx="72" cy="39" r="2"/></g><g class="fx-spirit fx-spirit-two"><path d="M100 62V39q0-20 18-20t18 20v23l-9-5-9 5-9-5z"/><circle cx="111" cy="40" r="2"/><circle cx="126" cy="40" r="2"/></g><path class="fx-ghost-trail" d="M10 68q35-14 73 0t86-1"/>`,
  assassin:`<path class="fx-shadow" d="M80 9q16-6 31 2l9 14-5 11 9 35H66l8-35-5-11z"/><path class="fx-hood" d="M73 33q6-20 23-22 18 2 23 22l-8 7H82z"/><path class="fx-dagger" d="M25 65 98 30l15 7-9 12-75 23zm70-30 11-19 9 7-10 18"/><path class="fx-shadow-trail" d="M53 74q26-10 45-2t51 0"/>`,
  priest:`<path d="M90 7v62m-26-39h52"/><circle cx="90" cy="39" r="31"/>`,
  pyro:`<path d="M93 6q14 24-2 34 2-12-8-20-22 22-11 44 6 11 19 11 30-3 22-29-5-13-12-18 4 15-8 19 11-18 0-41z"/>`,
  jester:`<path d="M43 55 35 17l29 20 24-26 24 26 29-20-8 38z"/><path d="M48 58h80v12H48z"/>`
};
const scene=role=>`<svg class="powerArt" viewBox="0 0 180 82" aria-hidden="true">${scenes[meta[role]?.[1]]||scenes.guard}</svg>`;

const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches||false;
function identify(game){
 const role=game?.me?.role;
 if(!game?.me?.alive||!phaseRoles[game.phase]?.includes(role))return null;
 if(!game.canAct)return null;
 return role;
}
// The helper is kept pure to make privacy and replay checks straightforward.
export function powerSignals(message,previous){
 const game=message?.game,old=previous?.game;
 if(!game || game.phase==='ended')return [];
 const signals=[];
 const current=identify(game);
 if(current&&(!old||old.phase!==game.phase||old.turn!==game.turn||old.me?.role!==game.me.role))
   signals.push({role:current,kind:'phase',targets:[],key:`${message.matchId||message.code}:${game.turn}:${game.phase}`});
 const lastEvent=Math.max(0,...(old?.events||[]).map(event=>event.id||0));
 for(const event of game.events||[]){
   if(!event.effect||event.id<=lastEvent||!old)continue;
   const fx=event.effect;
   if(!Object.hasOwn(meta,fx.role)||!Array.isArray(fx.targets)||fx.targets.length>2)continue;
   // The effect is delivered only as a private event to this player.
   signals.push({role:fx.role,kind:fx.kind,targets:fx.targets.filter(id=>typeof id==='string'),
     reveal:typeof fx.reveal==='string'?fx.reveal:null,key:`${message.matchId||message.code}:event:${event.id}`});
 }
 if(game.selected&&game.selected!==old?.selected&&((game.phase==='wolves'&&game.me?.wolfPack)||game.phase==='vampires'))
   signals.push({role:game.phase==='vampires'?'vampire':'wolf',kind:'mark',targets:[game.selected],key:`${message.matchId||message.code}:${game.turn}:mark:${game.selected}`});
 return signals;
}
export function createPowers(){
 let current=null,timer=null,match=null,phaseKey=null;
 const seen=new Set();
 let art=null,veil=null;
 function clear(){
   clearTimeout(timer);
   timer=null;current=null;
   art?.remove();art=null;
   veil?.remove();veil=null;
 }
 function show(signal){
   clear();
   if(reduced())return;
   current=signal;
   // Keep artwork inside the player's own role badge. Target selection
   // belongs to the village renderer and never needs a second overlay.
   const [color,design]=meta[signal.role];
   const badge=document.querySelector('#identity .roleIcon');
   if(badge){
     art=document.createElement('span');
     art.className='powerFigure';
     art.setAttribute('aria-hidden','true');
     art.style.setProperty('--powerColor',color);
     art.innerHTML=scene(signal.role);
     badge.append(art);
   }
   if(design==='wolf'){
     veil=document.createElement('div');
     veil.className='powerVeil';
     veil.setAttribute('aria-hidden','true');
     document.body.append(veil);
   }
   timer=setTimeout(clear,signal.kind==='phase'?1850:signal.kind==='vision'?3300:2500);
 }
 return {
   update(message,previous){
     const id=message?.matchId||null;
     if(id!==match){clear();seen.clear();match=id;phaseKey=null;}
     if(!id||!message?.game||message.game.phase==='ended'){clear();return;}
     const nextPhase=`${id}:${message.game.turn}:${message.game.phase}`;
     if(nextPhase!==phaseKey||!previous){clear();phaseKey=nextPhase;}
     if(current?.kind==='mark'&&message.game.selected!==current.targets[0])clear();
     const signals=powerSignals(message,previous).filter(signal=>{
       if(seen.has(signal.key))return false;
       seen.add(signal.key);return true;
     });
     if(seen.size>512)seen.clear();
     if(signals.length)show(signals.at(-1));
   },
   destroy:clear
 };
}
