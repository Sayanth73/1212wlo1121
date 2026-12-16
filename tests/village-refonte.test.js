import test from 'node:test';
import assert from 'node:assert/strict';
import {gazeSender,poseHead} from '../public/regard.js';
import {villageDread} from '../public/mood.js';
import {resizeSeats} from '../public/composition.js';

test('aucun angle privé à l’aube, même lorsque la direction traverse la limite ±π',()=>{
  const view=gazeSender(), game={me:{alive:true},phase:'vote',phaseStartedAt:600};
  view.reset(Math.PI-.002,.42);
  assert.equal(view.sample(game,610,-Math.PI+.001,.42),undefined);
  const nod=view.sample(game,640,-Math.PI+.001,.2);
  assert.deepEqual(nod,{type:'look',phaseStartedAt:600,yaw:-Math.PI+.001,pitch:.2});
  assert.equal(view.sample(game,690,.3,.7),undefined);
  assert.equal(view.sample({...game,night:true},900,.3,.7),undefined);
  assert.equal(view.sample({...game,me:{alive:false}},940,.3,.7),undefined);
  assert.equal(view.sample({...game,phaseStartedAt:1050},1100,.3,.7),undefined);
});

test('la tête entraîne les épaules et le signe vertical reste lisible à 30 ou 60 Hz',()=>{
  const turns=[];
  for(const fps of [30,60]){
    const a={head:{rotation:{x:0,y:0,z:0}},shoulders:{rotation:{y:0}}};
    poseHead(a,1.3,.3,1/fps,1,0);
    assert.ok(a.head.rotation.y>a.shoulders.rotation.y);
    for(let i=1;i<fps;i++)poseHead(a,1.3,.3,1/fps,1,0);
    assert.ok(a.head.rotation.y-a.shoulders.rotation.y<1.04);
    assert.ok(Math.abs(a.head.rotation.x-.3)<.001);
    turns.push(a.head.rotation.y);
  }
  assert.ok(Math.abs(turns[0]-turns[1])<.002);
});

test('le village ne s’assombrit que pour les morts annoncées, et se rallume au retour',()=>{
  const game={players:Array.from({length:6},()=>({alive:true}))};
  const p=game.players[2];
  p.alive=false;
  assert.equal(villageDread(game),0);
  p.publicRole='wolf';
  const once=villageDread(game);
  assert.ok(once>0 && once<1);
  game.players[4]={alive:false,publicRole:'villager'};
  assert.ok(villageDread(game)>once);
  p.alive=true;
  assert.equal(villageDread(game),once);
  assert.equal(villageDread({...game,phase:'ended'}),0);
});

test('ajouter puis retirer une place conserve chaque rôle personnalisé',()=>{
  const deck={cupid:1,wolf:1,witch:1,detective:1,guard:1};
  const larger=resizeSeats(deck,1);
  assert.deepEqual(larger,{...deck,villager:1});
  assert.deepEqual(resizeSeats(larger,-1),deck);
  assert.equal(resizeSeats(deck,-1),null);
  assert.equal(resizeSeats({villager:20},1),null);
});
