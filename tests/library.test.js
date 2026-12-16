import test from 'node:test';
import assert from 'node:assert/strict';
import {compositionFile,resultOf} from '../public/library.js';
import {Game} from '../engine.js';
import {salon,waitFor} from '../scripts/recette/salon.js';
const config={counts:{villager:3,wolf:1},weather:'storm',freeSpectate:true};
test('une composition exportable garde uniquement les réglages valides du salon',()=>{
  const item={name:'  Soirée  ',version:1,token:'interdit',config:{...config,invitation:'interdit',hostSecret:'interdit'}};
  const file=compositionFile(item);
  assert.equal(file.name,'Soirée');
  assert.equal(file.config.weather,'storm');
  assert.equal(file.config.freeSpectate,true);
  assert.doesNotMatch(JSON.stringify(file),/interdit/);
  for(const bad of [{weather:'fire'},{freeSpectate:1},{counts:{wolf:3}},{counts:{wolf:21}},{counts:{wizard:4}}])
    assert.throws(()=>compositionFile({...item,config:{...item.config,...bad}}));
  assert.throws(()=>compositionFile({...item,version:2}));
});
test('le bilan ne paraît qu’à la fin et exclut messages, visions, choix individuels et secrets',()=>{
  const people=['Ana','Luc','Théo','Jo'].map((name,seat)=>({id:'p'+seat,seat,name}));
  const game=new Game(people,{roles:{p0:'wolf',p1:'seer',p2:'villager',p3:'villager'},now:1000,fast:true});
  assert.equal(game.view('p1').summary,undefined);
  game._emit('reveal','Événement public',1100);
  game._private('p1','result','Secret interdit',1200);
  for(let i=0;i<110;i++)game._emit('dialogue','Message interdit',1300+i);
  game.forfeit('p0',3000);
  const view=game.view('p1');
  assert.equal(view.phase,'ended');
  const record=resultOf({matchId:'match',game:view,me:'p1',token:'interdit'});
  assert.equal(record.durationMs,2000);
  assert.equal(record.role,'seer');
  assert.equal(record.won,true);
  assert.match(JSON.stringify(record),/Événement public/);
  assert.doesNotMatch(JSON.stringify(record),/interdit|token|target|visions/);
});
test('une commande renvoyée à l’identique ne peut pas annuler le vote de la meute',async()=>{
  const s=await salon();
  try{
    const host=await s.open(['Lise','Noé','Hugo','Clara'],config);
    host.send({type:'start'});
    await waitFor(()=>s.clients.every(c=>c.state.game?.phase==='role'),'distribution');
    await s.next(host);
    const wolf=s.clients.find(c=>c.state.game.me.role==='wolf');
    const {matchId,game:{phase,turn}}=wolf.state;
    assert.equal(phase,'wolves');
    const vote={type:'act',matchId,turn,phase,actionId:'1',action:{type:'vote',target:wolf.id}};
    wolf.send(vote);wolf.send(vote);
    wolf.send({...vote,actionId:'2',matchId:'autre'});
    await waitFor(()=>wolf.errors.length>0,'ancienne partie refusée');
    assert.equal(wolf.state.game.selected,wolf.id);
    wolf.send({...vote,actionId:'3'});
    await waitFor(()=>!wolf.state.game.selected,'annulation volontaire');
  }finally{s.close();}
});
