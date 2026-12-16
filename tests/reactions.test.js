import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Box3} from 'three';
import {buildCharacter} from '../public/characters.js';
import {createReactions} from '../public/reactions.js';

function village(){
  return new Map(Array.from({length:12},(_,seat)=>[seat,{seat,alive:true,ambient:seat%2===0}]));
}

test('Les témoins réagissent en décalé, sans modifier les regards explicites',()=>{
  const actors=village(), reactions=createReactions();
  reactions.trigger('accuse',0,actors,100);
  const samples=now=>Array.from(actors.values(),a=>reactions.sample(a,now,1)).filter(Boolean);
  assert.equal(samples(110).length,0);
  assert.ok(samples(300).length>1 && samples(300).length<actors.size);
  assert.equal(samples(650).length,actors.size);
  assert.ok(samples(650).some(r=>r.turn>0 && r.turn<.55));
  assert.equal(reactions.sample(actors.get(0),650,1).turn,0);
  actors.get(1).looking=true;
  const explicit=reactions.sample(actors.get(1),650,1);
  assert.equal(explicit.turn,0);
  assert.equal(explicit.pitch,0);
  assert.equal(samples(1800).length,0);
});

test('Une élimination épargne la statue, les morts, le décor et les animations réduites',()=>{
  const actors=village(), reactions=createReactions();
  reactions.trigger('eliminate',0,actors,0);
  actors.get(1).alive=false;
  actors.get(2).idle=true;
  for(const i of [0,1,2])assert.equal(reactions.sample(actors.get(i),600,1),null);
  const bot=actors.get(4);
  assert.equal(reactions.sample(bot,600,0),null);
  assert.ok(reactions.sample(bot,600,1).pitch<0);
  reactions.clear();
  assert.equal(reactions.target,null);
  assert.equal(reactions.sample(bot,600,1),null);
  for(const [kind,id] of [['vote',0],['accuse',90]]){
    reactions.trigger(kind,id,actors,0);
    assert.equal(reactions.sample(bot,600,1),null);
  }
});

test('Chaque coupe garde son volume avec ou sans accessoire et les bras restent indépendants',()=>{
  const silhouettes=new Set();
  for(let style=0;style<7;style++)for(let accessory=0;accessory<4;accessory++){
    const root=new Group();
    const model=buildCharacter({root,seat:1,appearance:{version:1,style,accessory}});
    model.animate(1,null,1,1,0,0,{intensity:.8,startled:true});
    assert.notEqual(model.leftArm.rotation.x,model.rightArm.rotation.x);
    const mouth=root.getObjectByName('mouth');
    assert.ok(mouth.morphTargetInfluences[0]>.4);
    model.animate(1,null,0);
    assert.deepEqual(mouth.morphTargetInfluences,[0,0,0]);
    const box=new Box3().setFromObject(root);
    assert.ok(box.min.y>.9 && box.max.y<3.25);
    if(!accessory){
      const blocks=model.head.children[0].geometry.userData.voxels;
      silhouettes.add(JSON.stringify(blocks.filter(part=>part[2]>.20).map(part=>part.slice(1))));
    }
  }
  assert.equal(silhouettes.size,7);
});
