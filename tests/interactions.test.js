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
  function act(i,j,type='vote'){
    assert.equal(g.act(all[i].id,{type,target:all[j]?.id},g.phaseStartedAt+12),null);
  }
  return {g,view,act,reach,advance};
}

test('Le Chaperon est protégé par le Chasseur, le Grand Méchant Loup perd sa deuxième attaque',()=>{
  const {reach,act,view,advance,g}=scenario('wolf','big','red','hunter','villager','villager','seer');
  reach('wolves');act(0,2);act(1,2);
  reach('big');act(1,4);reach('dawn');
  assert.ok(view(2).me.alive);assert.ok(!view(4).me.alive);
  reach('vote');act(2,0);reach('wolves');advance();
  assert.notEqual(g.phase,'big');
});
test('Le Bouffon gagne par condamnation et se venge seulement de ses accusateurs',()=>{
  const {reach,act,view,g}=scenario('wolf','jester','villager','villager','seer','villager');
  reach('vote');act(2,1);act(3,1);reach('jester');
  assert.ok(!view(1).me.alive);
  assert.deepEqual(view(1).eligible.sort(),['j2','j3']);
  act(1,2);reach('dawn');assert.equal(view(2).me.alive,false);
  reach('vote');act(4,0);reach('ended');
  assert.ok(g.winners.includes('j1'));
});
test('Le Faucheur emporte les voisins vivants et le Montreur d’ours tient compte de leur position',()=>{
  const {reach,act,view}=scenario('bear','wolf','villager','reaper','villager','villager','villager');
  reach('dawn');assert.ok(view(1).events.some(e=>e.text.includes('grogne')));
  reach('vote');act(5,3);reach('voteResult');
  assert.deepEqual(view(0).lastDeaths.map(x=>x.id).sort(),['j2','j3','j4']);
});
test('Les Vampires se reposent après une conversion, la riposte vise le dernier converti',()=>{
  const {reach,act,view,advance,g}=scenario('vampire','seer','slayer','wolf','villager','villager');
  reach('vampires');act(0,1);reach('dawn');assert.equal(view(1).me.role,'vampire');
  advance();reach('vampires');assert.equal(g.day,3);
  act(0,2);act(1,2);reach('dawn');
  assert.ok(view(0).me.alive&&view(2).me.alive&&!view(1).me.alive);
});
test('Le Survivant conserve la victoire avec le village et bloque une morsure',()=>{
  const {reach,act,view,g}=scenario('vampire','survivor','slayer','villager','villager');
  reach('survivor');act(1,null,'shield');reach('slayer');act(2,0);
  reach('vampires');act(0,1);reach('dawn');assert.equal(view(1).me.role,'survivor');
  reach('ended');assert.equal(g.winner,'village');assert.ok(g.winners.includes('j1'));
});
test('Égalité nocturne départagée uniquement entre les cibles, sans vote aucune victime',()=>{
  const {g,reach,act,view,advance}=scenario('wolf','wolf','villager','villager','villager','villager');
  reach('wolves');act(0,2);act(1,3);
  assert.equal(g.phaseEndsAt-g.phaseStartedAt,10012);
  reach('dawn');assert.deepEqual(view(0).lastDeaths.map(p=>p.id),['j2']);
  advance();reach('wolves');reach('dawn');assert.deepEqual(view(0).lastDeaths,[]);
});
test('Le Garde empêche la proposition d’infection du Loup noir',()=>{
  const {reach,act,advance,g,view}=scenario('black','guard','villager','seer');
  reach('guard');act(1,3);reach('wolves');act(0,3);advance();
  assert.equal(g.phase,'dawn');assert.ok(view(3).me.alive);assert.equal(view(3).me.team,'village');
});
test('Chaque Sorcière voit la victime uniquement pendant son propre tour',()=>{
  const {reach,act,view,advance}=scenario('wolf','witch','witch','villager','villager');
  reach('wolves');act(0,4);reach('witch');
  assert.equal(view(1).wolfTarget,'j4');assert.equal(view(2).wolfTarget,null);
  act(1,undefined,'pass');advance();
  assert.equal(view(2).wolfTarget,'j4');assert.equal(view(1).wolfTarget,null);
});
test('L’Enfant sauvage reçoit un modèle vivant si le temps expire',()=>{
  const {g,reach,advance}=scenario('wild','wolf','villager','villager');
  reach('wild');advance();
  assert.ok(g.players[0].model&&g.players[0].model!=='j0');
});
test('Deux Cupidons ne peuvent pas défaire ou confondre deux couples privés',()=>{
  const {reach,act,view,advance}=scenario('cupid','cupid','wolf','villager','villager','villager');
  reach('cupid');act(0,2);act(0,3);advance();
  assert.ok(!view(1).eligible.includes('j2')&&!view(1).eligible.includes('j3'));
  act(1,4);act(1,5);
  assert.equal(view(3).me.lover,'j2');assert.equal(view(5).me.lover,'j4');
});
