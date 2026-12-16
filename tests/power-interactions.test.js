import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../engine.js';

function gameFor(roles) {
  const players=roles.map((role,seat)=>({id:'p'+seat,name:'Joueur'+seat,seat,bot:false}));
  return new Game(players,{roles:Object.fromEntries(roles.map((role,seat)=>['p'+seat,role])),
    now:1000,fast:true,rng:()=>0});
}
function reach(game,phase){
  for(let i=0;i<80&&game.phase!==phase&&game.phase!=='ended';i++)
    game.tick(game.phaseEndsAt+1);
  assert.equal(game.phase,phase);
}
function act(game,who,type,target){
  assert.equal(game.act('p'+who,{type,target:target==null?undefined:'p'+target},
    game.phaseStartedAt+10),null);
}
function result(game,who){
  return game.view('p'+who).events.filter(e=>e.kind==='result').map(e=>e.text);
}

test('Deux Assassins peuvent s’éliminer entre eux, contrairement à une attaque de la meute',()=>{
  const game=gameFor(['assassin','assassin','wolf','villager','villager']);
  reach(game,'wolves');act(game,2,'vote',0);
  reach(game,'assassin');
  assert.equal(game.players[0].alive,true);
  act(game,0,'vote',1);
  reach(game,'dawn');
  assert.equal(game.players[0].alive,true);
  assert.equal(game.players[1].alive,false);
});

test('La cible immunisée des Vampires reste secrète hors du clan',()=>{
  const game=gameFor(['vampire','wolf','assassin','seer','villager']);
  reach(game,'vampires');act(game,0,'vote',1);
  reach(game,'dawn');
  assert.ok(result(game,0).includes('Votre cible est immunisée.'));
  assert.equal(result(game,3).length,0);
  assert.equal(game.players[1].role,'wolf');
});

test('Le Garde et le Survivant bloquent la conversion avec un retour privé distinct',()=>{
  const guardGame=gameFor(['vampire','guard','villager','wolf','seer']);
  reach(guardGame,'guard');act(guardGame,1,'vote',2);
  reach(guardGame,'vampires');act(guardGame,0,'vote',2);
  reach(guardGame,'dawn');
  assert.ok(result(guardGame,0).includes('Votre cible est protégée.'));
  assert.equal(result(guardGame,2).length,0);
  assert.equal(guardGame.players[2].role,'villager');

  const survivorGame=gameFor(['vampire','survivor','wolf','seer']);
  reach(survivorGame,'survivor');act(survivorGame,1,'shield');
  reach(survivorGame,'vampires');act(survivorGame,0,'vote',1);
  reach(survivorGame,'dawn');
  assert.ok(result(survivorGame,0).includes('Votre cible est protégée.'));
  assert.equal(survivorGame.players[1].role,'survivor');
});

test('L’immunité de l’Assassin précède la protection du Garde contre les Vampires',()=>{
  const game=gameFor(['vampire','guard','assassin','wolf','villager']);
  reach(game,'guard');act(game,1,'vote',2);
  reach(game,'vampires');act(game,0,'vote',2);
  reach(game,'dawn');
  assert.ok(result(game,0).includes('Votre cible est immunisée.'));
  assert.equal(game.players[2].role,'assassin');
});

test('Le Chaperon est immunisé avant de consommer la protection du Garde',()=>{
  const game=gameFor(['guard','wolf','red','hunter','assassin','villager']);
  reach(game,'guard');act(game,0,'vote',2);
  reach(game,'wolves');act(game,1,'vote',2);
  reach(game,'assassin');
  assert.equal(game.guardTargets.has('p2'),true);
  act(game,4,'vote',2);
  assert.equal(game.guardTargets.has('p2'),false);
  reach(game,'dawn');
  assert.equal(game.players[2].alive,true);
});

test('Le Chasseur de vampires riposte même si le Garde le protège',()=>{
  const game=gameFor(['vampire','guard','slayer','wolf','villager']);
  reach(game,'guard');act(game,1,'vote',2);
  reach(game,'vampires');act(game,0,'vote',2);
  reach(game,'dawn');
  assert.ok(result(game,0).includes('Votre cible est immunisée.'));
  assert.equal(game.players[0].alive,false);
  assert.equal(game.players[2].alive,true);
});

test('Le capitaine ne départage pas un scrutin sans voix',()=>{
  const game=gameFor(['wolf','seer','witch','villager','villager']);
  reach(game,'captain');act(game,0,'vote',3);
  reach(game,'vote');
  reach(game,'voteResult');
  assert.equal(game.lastVote.target,null);
  assert.equal(game.lastVote.tie,false);
});
