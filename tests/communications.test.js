import test from 'node:test';
import assert from 'node:assert/strict';
import {access,communicationState,post,resetMessages} from '../communications.js';
import {roles,preset} from '../public/catalog.js';
import {parseConfig,defaultConfig,deckOf,startError} from '../config.js';

function makeRoom(){
  const members=['wolf','white','girl','medium','dead','vampire','recruit','villager'].map((id,i)=>({id,name:'Nom'+i,ws:true}));
  const players=members.map(p=>({...p,role:p.id,alive:p.id!=='dead',team:p.id==='wolf'?'wolves':p.id==='white'?'solo':p.id==='vampire'?'vampires':'village'}));
  const room={members,game:{phase:'wolves',players,view(){return {night:this.phase!=='vote'};}}};
  resetMessages(room);
  return {room,players,members,read:(i)=>communicationState(room,members[i])};
}
test('29 rôles publics, 51 préréglages jouables, effectifs et valeurs non valides refusés',()=>{
  assert.equal(Object.keys(roles).length,29);
  for(let n=4;n<=20;n++)for(const mode of ['classic','powers','chaos']){
    const c=parseConfig({counts:preset(n,mode)});
    assert.equal(deckOf(c).length,n);
    assert.equal(startError(c,n),null);
    assert.ok(startError(c,n-1));
  }
  for(const counts of [{wolf:3},{wolf:21},{fake:4},{wolf:'6'},{wolf:1.5},{wolf:4,guard:-1},{toString:4}]){
    assert.throws(()=>parseConfig({counts}));
  }
  assert.ok(startError({...defaultConfig(),counts:{villager:4}},4));
  assert.equal(defaultConfig().fill,false);
});
test('Meute, espionne anonyme et recrue tardive ont trois historiques différents',()=>{
  const {room,members,players,read}=makeRoom();
  assert.equal(post(room,members[0],{channel:'wolves',text:'On choisit qui ?'}),null);
  assert.equal(read(1).chat[0].speaker,'wolf');
  assert.deepEqual(read(1).voicePeers,['wolf']);
  const spy=read(2);
  assert.equal(spy.chat[0].text,'On choisit qui ?');
  assert.match(spy.chat[0].name,/^Loup \d+$/);
  assert.equal(spy.chat[0].speaker,'anonymous');
  assert.ok(!JSON.stringify(spy).includes('Nom0'));
  assert.deepEqual(spy.voicePeers,[]);
  assert.ok(post(room,members[2],{channel:'wolves',text:'Je vous lis'}));
  assert.ok(post(room,members[3],{channel:'day',text:'Fuite'}));
  for(let i=3;i<members.length;i++)assert.equal(read(i).chat.length,0);
  players[6].team='wolves';
  assert.equal(post(room,members[1],{text:'Bienvenue'}),null);
  assert.deepEqual(read(6).chat.map(m=>m.text),['Bienvenue']);
  assert.equal(read(0).chat.length,2);
  room.game.phase='vote';
  assert.ok(post(room,members[0],{channel:'wolves',text:'Trop tard'}));
  assert.equal(read(0).voiceChannel,'day');
  assert.equal(read(4).voiceChannel,'dead');
});
test('Le Médium s’exprime sous pseudonyme uniquement la nuit, les défunts lisent le jour',()=>{
  const {room,members,read}=makeRoom();
  assert.equal(post(room,members[3],{text:'Un indice ?'}),null);
  assert.equal(read(4).chat.at(-1).name,'Médium');
  assert.equal(read(4).chat.at(-1).speaker,'anonymous');
  assert.deepEqual(read(4).voicePeers,[]);
  assert.equal(post(room,members[4],{text:'Mon voisin !'}),null);
  assert.equal(read(3).chat.at(-1).name,'Nom4');
  room.game.phase='vote';
  assert.equal(post(room,members[4],{text:'Secret'},Date.now()+1000),null);
  assert.equal(read(3).chat.length,2);
  assert.equal(post(room,members[0],{text:'Débat'}),null);
  assert.equal(read(4).chat.at(-1).text,'Débat');
  assert.ok(post(room,members[4],{channel:'day',text:'Je suis mort'}));
  room.game.phase='wolves';
  assert.ok(!read(3).chat.some(m=>m.text==='Secret'));
});
test('Les messages ! sont visibles du seul couple concerné, y compris quand un autre couple existe',()=>{
  const {room,players,members,read}=makeRoom();
  for(const [a,b] of [[0,7],[1,6]]){
    players[a].lover=players[b].id;players[b].lover=players[a].id;
  }
  assert.equal(post(room,members[0],{text:'!Entre nous'}),null);
  assert.equal(read(7).chat.at(-1).text,'Entre nous');
  for(let i=1;i<7;i++)assert.deepEqual(read(i).chat,[]);
  assert.ok(post(room,members[5],{text:'!Un secret'}));
  players[0].alive=false;
  assert.ok(post(room,members[7],{text:'!Trop tard'}));
});
test('Les vampires ont leur propre canal, son accès suit les conversions et les décès',()=>{
  const {room,members,players,read}=makeRoom();
  room.game.phase='vampires';
  assert.equal(post(room,members[5],{text:'Première nuit'}),null);
  assert.equal(read(6).chat.length,0);
  players[6].team='vampires';
  assert.deepEqual(read(6).voicePeers,['vampire']);
  assert.equal(post(room,members[6],{channel:'vampires',text:'Seconde nuit'}),null);
  assert.equal(read(5).chat.length,2);
  assert.equal(read(6).chat.length,1);
  assert.equal(read(2).chat.length,0);
  players[5].alive=false;
  assert.equal(access(room,'vampire').voice,'dead');
  resetMessages(room);
  assert.equal(read(5).chat.length,0);
});

test('Les défunts ne soufflent pas de réponse au Chasseur avant sa décision',()=>{
  const {room,read,players,members}=makeRoom();
  room.game.phase='hunter';
  players[7].alive=false;
  players[7].role='hunter';
  room.game.pendingHunters=[players[7].id];
  assert.deepEqual(read(7).channels,[]);
  assert.equal(read(7).voiceChannel,null);
  assert.equal(post(room,members[4],{channel:'dead',text:'Secret'}),null);
  assert.equal(read(7).chat.length,0);
  room.game.pendingHunters=[];
  assert.equal(read(7).voiceChannel,'dead');
  assert.equal(read(7).chat.length,0);
});
