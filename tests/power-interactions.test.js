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
  // Le premier verdict, même non mortel, réserve la cible jusqu’au matin.
  assert.equal(game.guardTargets.has('p2'),true);
  assert.equal(game.nightDeaths.has('p2'),false);
  reach(game,'dawn');
  assert.ok(game.view('p2').events.some(e=>e.text.includes('Le Chasseur t’a protégé')));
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

test('La première attaque bloquée par le Garde empêche une seconde mort cette nuit',()=>{
  const game=gameFor(['guard','wolf','villager','witch','assassin','villager']);
  reach(game,'guard');act(game,0,'vote',2);
  reach(game,'wolves');act(game,1,'vote',2);
  reach(game,'assassin');act(game,4,'vote',2);
  reach(game,'witch');
  assert.equal(game.view('p3').wolfTarget,'p2');
  assert.equal(game.view('p5').wolfTarget,null);
  act(game,3,'save');
  reach(game,'dawn');
  assert.equal(game.players[2].alive,true);
  assert.equal(game.view('p3').me.witchLife,false);
});

test('Faute de victime de meute, la Sorcière peut sauver celle du Grand méchant loup',()=>{
  const game=gameFor(['big','witch','villager','villager','wolf']);
  reach(game,'big');act(game,0,'vote',2);
  reach(game,'witch');
  assert.equal(game.view('p1').wolfTarget,'p2');
  act(game,1,'save');
  reach(game,'dawn');
  assert.ok(game.players[2].alive);
});

test('Un Prêtre infecté peut rappeler le Loup blanc, jamais l’Ange encore neutre',()=>{
  const game=gameFor(['priest','white','angel','wolf','villager','villager']);
  game.players[0].wolfPack=true;
  game.players[0].team='wolves';
  game._kill([{id:'p1',reason:'assassin'},{id:'p2',reason:'assassin'}],game.now+1);
  reach(game,'priest');
  assert.deepEqual(game.view('p0').eligible,['p1']);
  act(game,0,'vote',1);
  assert.ok(game.view('p1').events.some(e=>e.kind==='revival'));
  assert.ok(!game.view('p3').events.some(e=>e.kind==='revival'));
  reach(game,'dawn');
  assert.equal(game.view('p1').me.role,'villager');
  assert.equal(game.view('p1').me.wolfPack,false);
});

test('Un otage ressuscité n’est plus sacrifié à la place du Pirate',()=>{
  const game=gameFor(['pirate','priest','villager','wolf','villager','villager']);
  reach(game,'pirate');act(game,0,'vote',2);
  reach(game,'vote');act(game,4,'vote',2);
  reach(game,'priest');act(game,1,'vote',2);
  reach(game,'vote');act(game,4,'vote',0);
  reach(game,'voteResult');
  assert.ok(game.players[2].alive);
  assert.ok(!game.players[0].alive);
});

test('Le dernier Pirate ayant choisi un otage est le seul qui puisse le sacrifier',()=>{
  const game=gameFor(['pirate','pirate','villager','wolf','villager','villager']);
  reach(game,'pirate');act(game,0,'vote',2);
  game.tick(game.phaseEndsAt+1);act(game,1,'vote',2);
  reach(game,'vote');act(game,3,'vote',0);
  reach(game,'voteResult');
  assert.ok(!game.players[0].alive);
  assert.ok(game.players[2].alive);
});

test('Le Chasseur de vampires reste endormi quand le clan est absent',()=>{
  const game=gameFor(['slayer','villager','wolf','villager']);
  reach(game,'dawn');
  assert.ok(!game.events.some(e=>e.text.includes('traque')));
});

test('Le Grand méchant loup ne récupère pas son bonus quand le Prêtre rappelle le seul loup mort',()=>{
  const game=gameFor(['big','wolf','priest','villager','villager','villager']);
  game.players[2].team='wolves';game.players[2].wolfPack=true;
  reach(game,'vote');act(game,3,'vote',1);
  reach(game,'priest');act(game,2,'vote',1);
  reach(game,'dawn');
  assert.equal(game.players[1].role,'villager');
  reach(game,'wolves');
  game.tick(game.phaseEndsAt+1);
  assert.notEqual(game.phase,'big');
});

test('La potion consommée ne révèle jamais une seconde cible pendant la fermeture du tour',()=>{
  const game=gameFor(['big','witch','villager','villager','wolf']);
  reach(game,'wolves');act(game,0,'vote',2);
  reach(game,'big');act(game,0,'vote',3);
  reach(game,'witch');
  assert.equal(game.view('p1').wolfTarget,'p2');
  act(game,1,'save');
  assert.equal(game.view('p1').wolfTarget,null);
  assert.equal(game.view('p1').canAct,false);
  reach(game,'dawn');
  assert.ok(game.players[2].alive&&!game.players[3].alive);
});
