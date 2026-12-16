import test from 'node:test';
import assert from 'node:assert/strict';
import {salon,waitFor} from '../scripts/recette/salon.js';
import {normalizeAppearance} from '../public/appearance.js';

const names=['Ana','Marc','Eli','Sam'];
const config={counts:{wolf:1,villager:3},placement:'ordered',autoStart:false};
const player=(viewer,person)=>viewer.state.players.find(p=>p.id===person.id);

test('Prêt et apparence suivent la personne après migration et reconnexion',async t=>{
  const s=await salon();t.after(s.close);
  const host=await s.open(names,config);
  const guest=s.clients[1];
  const initial=player(host,host).appearance;
  assert.ok(host.state.players.every(p=>p.ready===false));
  const appearance={version:1,coat:'#A85643',build:3,role:'wolf',token:'privé'};
  guest.send({type:'ready',ready:true,id:host.id});
  guest.send({type:'appearance',appearance,id:host.id});
  await waitFor(()=>s.clients.every(c=>player(c,guest).ready&&player(c,guest).appearance.build===3));
  assert.equal(player(host,host).ready,false);
  guest.send({type:'ready',ready:'false'});
  guest.send({type:'appearance',appearance:{version:1,build:9}});
  await waitFor(()=>guest.errors.length===2);
  guest.ws.terminate();
  await waitFor(()=>!player(host,guest).online);
  assert.equal(player(host,guest).ready,false);
  host.ws.terminate();
  await waitFor(()=>s.clients[2].state.host===s.clients[2].id);
  const back=await s.client({type:'resume',code:guest.session.code,token:guest.session.token});
  assert.equal(player(back,guest).ready,true);
  assert.deepEqual(player(back,guest).appearance,normalizeAppearance(appearance));
  assert.deepEqual(player(back,host).appearance,initial);
  assert.equal(back.state.host,s.clients[2].id);
  back.send({type:'ready',ready:false});
  await waitFor(()=>player(s.clients[2],guest).ready===false);
});

test('Départ manuel sans unanimité, profil verrouillé en jeu et prêt réinitialisé au retour',async t=>{
  const s=await salon();t.after(s.close);
  const host=await s.open(names,config);
  const guest=s.clients[1];
  const appearance={version:1,build:2};
  guest.send({type:'appearance',appearance});
  guest.send({type:'ready',ready:true});
  await waitFor(()=>player(host,guest).ready);
  host.send({type:'start'});
  await waitFor(()=>guest.state.game);
  guest.send({type:'appearance',appearance:{version:1,build:0}});
  guest.send({type:'ready',ready:true});
  await waitFor(()=>guest.errors.length===2);
  host.send({type:'stop'});
  await waitFor(()=>!guest.state.game);
  assert.deepEqual(player(guest,guest).appearance,normalizeAppearance(appearance));
  assert.ok(guest.state.players.every(p=>p.ready===false));
});

test('Le compte à rebours continue sans unanimité et les morts ne voient aucun regard', {timeout:20000},async t=>{
  const s=await salon();t.after(s.close);
  const host=await s.open(names,{...config,autoStart:true});
  await waitFor(()=>host.state.countdown>0);
  await s.advance(3000);
  host.send({type:'ready',ready:true});
  await waitFor(()=>player(host,host).ready);
  await s.advance(2200);
  await waitFor(()=>s.clients.every(c=>c.state.game), 'départ automatique',2000);
  const wolf=s.clients.find(c=>c.state.game.me.role==='wolf');
  const [dead,observer]=s.clients.filter(c=>c!==wolf);
  await s.next();
  wolf.send({type:'act',action:{type:'vote',target:dead.id}});
  await waitFor(()=>wolf.state.game.players.find(p=>p.id===dead.id).votes===1);
  for(let n=0;n<10&&!['captain','vote'].includes(host.state.game.phase);n++)await s.next();
  assert.equal(dead.state.game.me.alive,false);
  const looks=[];
  dead.ws.on('message',raw=>{if(JSON.parse(raw).type==='look')looks.push(raw);});
  wolf.send({type:'look',phaseStartedAt:wolf.state.game.phaseStartedAt,yaw:1,pitch:.4});
  await waitFor(()=>player(observer,wolf).looking);
  const snapshot=observer.state.now;
  await waitFor(()=>dead.state.now>=snapshot);
  assert.deepEqual(looks,[]);
  assert.ok(dead.state.players.every(p=>!p.looking&&p.gaze===0&&p.pitch===0));
});

test('Le mode solo refuse les deux commandes du salon',async t=>{
  const s=await salon();t.after(s.close);
  const solo=await s.client({type:'create',solo:true,name:'Ana'});
  solo.send({type:'ready',ready:true});
  solo.send({type:'appearance',appearance:{version:1,build:2}});
  await waitFor(()=>solo.errors.length===2);
  assert.equal(player(solo,solo).ready,false);
  assert.equal(player(solo,solo).appearance.build,undefined);
});
