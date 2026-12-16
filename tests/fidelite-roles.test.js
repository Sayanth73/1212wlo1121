import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';

function scenario(...deck){
  const all=deck.map((role,seat)=>({id:'j'+seat,name:'Nom'+seat,seat}));
  const roles=Object.fromEntries(all.map(({id},i)=>[id,deck[i]]));
  const g=new Game(all,{roles,now:1,rng:()=>0});
  const view=i=>g.view(all[i].id);
  const advance=()=>g.tick(g.phaseEndsAt+1);
  function reach(name){
    for(let n=0;n<55&&g.phase!==name&&g.phase!=='ended';n++)advance();
    assert.equal(g.phase,name);
  }
  const attempt=(i,j,type='vote')=>g.act(all[i].id,{type,target:all[j]?.id},g.phaseStartedAt+12);
  const act=(...args)=>assert.equal(attempt(...args),null);
  return {g,view,act,attempt,reach,advance};
}

for(const role of ['cupid','detective']){
  test(role+' peut effacer son premier choix privé puis choisir deux autres joueurs',()=>{
    const {view,reach,act}=scenario(role,'wolf','villager','villager','villager');
    reach(role);
    const observer=view(1);
    function checkPending(){
      assert.equal(view(1).me.lover,null);
      assert.ok(!view(0).events.some(e=>e.kind==='result'));
      assert.deepEqual(view(1).events,observer.events);
      assert.deepEqual(view(1).players,observer.players);
      assert.equal(view(1).selected,null);
      assert.equal(view(0).canAct,true);
    }
    act(0,1);
    checkPending();
    assert.ok(view(0).eligible.includes('j1'));
    act(0,1);
    checkPending();
    act(0,2);
    checkPending();
    act(0,3);
    assert.equal(view(1).me.lover,null);
    if(role==='cupid'){
      assert.equal(view(2).me.lover,'j3');
      assert.equal(view(3).me.lover,'j2');
    }else{
      assert.equal(view(0).events.filter(e=>e.kind==='result').length,1);
      assert.ok(!view(2).events.some(e=>e.kind==='result'));
    }
  });
}

test('La Voyante ne reçoit aucun camp dans le résultat ou l’historique',()=>{
  const {reach,act,view}=scenario('seer','wolf','villager','villager');
  reach('seer');act(0,1);
  const {seerResult,visions}=view(0);
  assert.equal(visions.length,1);
  for(const result of [seerResult,...visions]){
    assert.equal(result.role,'wolf');
    assert.equal(Object.hasOwn(result,'team'),false);
  }
});

test('La Voyante voit le rôle antérieur d’un converti sans recevoir son camp',()=>{
  const {reach,act,view}=scenario('seer','vampire','guard','wolf','villager','villager');
  reach('vampires');act(1,2);reach('dawn');
  assert.equal(view(2).me.role,'vampire');
  reach('seer');act(0,2);
  const {seerResult,visions}=view(0);
  assert.equal(visions.length,1);
  for(const result of [seerResult,...visions]){
    assert.equal(result.target,'j2');
    assert.equal(result.role,'guard');
    assert.equal(Object.hasOwn(result,'team'),false);
  }
});

function firstDouse(){
  const s=scenario('pyro','wolf','villager','villager','villager');
  s.g.players[1].doused=true;
  s.reach('pyro');
  assert.ok(s.view(0).choices.some(c=>c.type==='ignite'));
  s.act(0,2,'douse');
  assert.equal(s.g.players[2].doused,false);
  return s;
}

for(const type of ['pass','ignite']){
  test('Le Pyromane ne cumule pas un enduit provisoire et '+type,()=>{
    const {g,attempt,view,reach}=firstDouse();
    const offered=view(0).choices.some(c=>c.type===type);
    const accepted=attempt(0,null,type)===null;
    assert.equal(accepted,offered);
    assert.equal(g.players[2].doused,false);
    if(accepted){
      reach('dawn');
      assert.equal(g.players[2].doused,false);
      assert.ok(view(2).me.alive);
      assert.equal(view(1).me.alive,type!=='ignite');
    }else{
      assert.equal(view(0).canAct,true);
      assert.ok(g.players[1].doused);
    }
  });
}

test('À expiration, le Pyromane enduit seulement sa cible provisoire en plus des précédentes',()=>{
  const {g,reach}=firstDouse();
  reach('dawn');
  assert.deepEqual(g.players.filter(p=>p.doused).map(p=>p.id),['j1','j2']);
});

test('Le Loup noir ne peut pas infecter le Loup blanc visé par la meute',()=>{
  const {reach,act,advance,attempt,view}=scenario('black','white','villager','villager','villager','villager');
  reach('wolves');act(0,1);act(1,1);advance();
  assert.ok(!view(0).choices.some(c=>c.type==='infect'));
  assert.ok(attempt(0,null,'infect'));
  reach('dawn');
  assert.equal(view(1).me.alive,false);
});

test('La victime infectée rejoint la meute à l’aube',()=>{
  const {reach,act,view}=scenario('black','villager','witch','villager','villager','villager');
  reach('wolves');act(0,1);reach('black');act(0,null,'infect');
  reach('witch');
  assert.equal(view(1).me.wolfPack,false);
  assert.equal(view(1).me.team,'village');
  assert.deepEqual(view(0).wolfMates,[]);
  assert.deepEqual(view(1).wolfMates,[]);
  reach('dawn');
  assert.equal(view(1).me.alive,true);
  assert.equal(view(1).me.team,'wolves');
  assert.deepEqual(view(0).wolfMates,['j1']);
});

test('Le Dictateur devenu Vampire perd le coup d’État préparé cette nuit',()=>{
  const {reach,act,view,advance,g}=scenario('dictator','vampire','wolf','villager','villager','villager');
  reach('dictator');act(0,null,'coup');reach('vampires');act(1,0);reach('dawn');
  assert.equal(view(0).me.role,'vampire');
  advance();
  if(g.phase==='captain')advance();
  if(g.phase==='voteResult')advance();
  assert.equal(g.phase,'vote');
  assert.equal(g.day,1);
});

for(const poison of [false,true]){
  test(poison?'La conversion d’une recrue morte reste secrète':'Une conversion est annoncée seulement au lever du jour',()=>{
    const {reach,act,view}=scenario('vampire','villager','witch','wolf','villager','villager');
    const announcements=()=>view(4).events.filter(e=>e.kind==='conversion');
    reach('vampires');act(0,1);reach('witch');
    if(!poison)assert.deepEqual(announcements(),[]);
    if(poison)act(2,1,'poison');
    reach('dawn');
    assert.equal(view(1).me.alive,!poison);
    assert.equal(announcements().length,poison?0:1);
    if(!poison)assert.equal(view(1).me.role,'vampire');
  });
}

test('L’Ange gagne seul même si le Survivant vit encore',()=>{
  const {reach,act,view}=scenario('angel','survivor','wolf','villager','villager','villager');
  reach('vote');act(3,0);act(4,0);reach('ended');
  assert.equal(view(1).me.alive,true);
  assert.equal(view(1).winner,'angel');
  assert.deepEqual(view(1).winners,['j0']);
});
