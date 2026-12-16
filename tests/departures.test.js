import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createDepartures} from '../public/departures.js';
import {createCapture,pedestal} from '../public/capture.js';
import {createRemains} from '../public/remains.js';
import {createAngelStone} from '../public/angel.js';

test('Une élimination publique crée une tombe et la résurrection retire le décor',()=>{
  const scene=new THREE.Scene();
  const visual=createDepartures(scene);
  const avatar=new THREE.Group();avatar.position.set(7,0,-2);
  const avatars=new Map([['ami',{root:avatar}]]);
  visual.reconcile([{id:'ami',alive:true}],avatars);
  assert.equal(scene.children.length,0);
  visual.strike('ami',avatars,true);
  assert.equal(scene.children.length,1);
  assert.deepEqual(scene.children[0].position.toArray(),[7,0,-2]);
  visual.reconcile([{id:'ami',alive:false}],avatars);
  assert.equal(scene.children.length,1);
  visual.reconcile([{id:'ami',alive:true}],avatars);
  assert.equal(scene.children.length,0);
});

test('Après reconnexion, une personne déjà morte a une tombe sans rejouer sa disparition',()=>{
  const scene=new THREE.Scene();
  const visual=createDepartures(scene);
  const avatar=new THREE.Group();
  const avatars=new Map([['ami',{root:avatar}]]);
  visual.reconcile([{id:'ami',alive:false}],avatars);
  visual.reconcile([{id:'ami',alive:false}],avatars);
  assert.equal(scene.children.length,1);
  visual.reconcile([],avatars);
  assert.equal(scene.children.length,0);
});

test('La sculpture conserve des proportions compatibles avec les sièges du village',()=>{
  const stone=createAngelStone();
  assert.equal(stone.isMesh,true);
  stone.geometry.computeBoundingBox();
  const size=stone.geometry.boundingBox.getSize(new THREE.Vector3());
  assert.ok(Math.abs(size.y-pedestal.top-3.226)<.005,`hauteur ${size.y}`);
  assert.ok(size.x>=2.2&&size.x<=2.75,`envergure ${size.x}`);
});

test('La caméra au niveau du siège ne traverse pas son monument',()=>{
  const scene=new THREE.Scene();
  const visual=createDepartures(scene);
  const avatar=new THREE.Group();avatar.position.set(7,0,-2);
  const avatars=new Map([['ami',{root:avatar}]]);
  visual.reconcile([{id:'ami',alive:false,name:'Ami'}],avatars);
  const grave=scene.children[0];
  visual.update(performance.now(),false,new THREE.Vector3(7,2.9,-2));
  assert.equal(grave.visible,false);
  visual.update(performance.now(),false,new THREE.Vector3(10,2.9,5));
  assert.equal(grave.visible,true);
});

test('Une apparition animée se termine avec un seul monument public',()=>{
  const scene=new THREE.Scene();
  const visual=createDepartures(scene);
  const avatar=new THREE.Group();avatar.position.set(4,0,2);
  const avatars=new Map([['ami',{root:avatar}]]);
  visual.strike('ami',avatars);
  visual.reconcile([{id:'ami',alive:false,name:'Ami'}],avatars);
  visual.update(performance.now()+6_000,false,new THREE.Vector3(-10,2.9,-10));
  assert.equal(scene.children.length,1);
  assert.equal(scene.children[0].visible,true);
  visual.reconcile([{id:'ami',alive:false,name:'Ami'}],avatars);
  assert.equal(scene.children.length,1);
});

test('Le monument suit sa place et fait face au feu même après déplacement',()=>{
  const scene=new THREE.Scene(), visual=createDepartures(scene);
  const root=new THREE.Group(), avatars=new Map([['ami',{root}]]);
  const dead=[{id:'ami',alive:false}];
  for(const [x,z] of [[3,7],[-6,-4],[4,-7]]){
    root.position.set(x,0,z);
    visual.reconcile(dead,avatars);
    assert.equal(scene.children.length,1);
    const grave=scene.children[0];
    assert.ok(grave.position.equals(root.position));
    const normal=new THREE.Vector3(0,0,-1).applyQuaternion(grave.quaternion);
    assert.ok(normal.dot(root.position.clone().normalize())<-.999);
  }
});

test('La résurrection pendant la dispersion libère les fragments et permet une nouvelle mort',async()=>{
  const {buildCharacter}=await import('../public/characters.js');
  const scene=new THREE.Scene(), visual=createDepartures(scene);
  const root=new THREE.Group(), avatars=new Map([['ami',{root}]]);
  buildCharacter({root,seat:2});
  const fragments=()=>{
    let found;
    scene.traverse(obj=>{if(obj.isInstancedMesh)found=obj;});
    return found;
  };
  visual.strike('ami',avatars);
  visual.update(performance.now()+200);
  const first=fragments();
  assert.ok(first.count>100);
  assert.ok(first.instanceMatrix.array.every(Number.isFinite));
  let disposed=false;
  first.addEventListener('dispose',()=>{disposed=true;});
  visual.reconcile([{id:'ami',alive:true}],avatars);
  assert.ok(disposed);
  assert.equal(scene.children.length,0);
  visual.strike('ami',avatars);
  visual.update(performance.now(),true);
  assert.equal(fragments(),undefined);
  assert.equal(scene.children.length,1);
});

test('La chute mène le corps au sol avant que la cape le capture',()=>{
  const scene=new THREE.Scene(),visual=createDepartures(scene);
  const avatars=new Map([['a',{root:new THREE.Group(),seat:4}]]);
  visual.strike('a',avatars);
  visual.reconcile([{id:'a',alive:false}],avatars);
  const begin=performance.now();
  const skull=scene.getObjectByName('cranium'),chest=scene.getObjectByName('thorax');
  const position=part=>part.getWorldPosition(new THREE.Vector3());
  visual.update(begin+500);
  const standing=position(skull).y;
  visual.update(begin+1900);
  const fallen=position(skull).y;
  assert.ok(standing>2.5&&fallen<1.3,`chute ${standing} → ${fallen}`);
  assert.ok(position(chest).y<1.4);
  visual.update(begin+5100);
  assert.ok(scene.getObjectByName('cranium')===skull);
  assert.ok(scene.getObjectByName('thorax')===chest);
  assert.ok(!scene.getObjectByName('pelvis')?.parent?.visible);
  assert.ok(position(skull).y>3);
  assert.ok(skull.material.color.r<.1);
  visual.reconcile([{id:'a',alive:true}],avatars);
  assert.equal(scene.children.length,0);
});

test('Deux éliminations voisines ont des chutes distinctes et peuvent être interrompues séparément',()=>{
  const scene=new THREE.Scene(),visual=createDepartures(scene);
  const avatars=new Map(['a','b'].map((id,seat)=>[id,{root:new THREE.Group(),seat}]));
  for(const id of avatars.keys())visual.strike(id,avatars);
  const start=performance.now();
  visual.update(start+1900);
  const [a,b]=scene.children.map(g=>g.getObjectByName('cranium'));
  assert.ok(a.position.x*b.position.x<0);
  visual.reconcile([{id:'a',alive:true},{id:'b',alive:false}],avatars);
  visual.update(start+2600,true);
  assert.equal(scene.children.length,1);
  assert.ok(scene.getObjectByName('cranium')===b);
  assert.ok(!scene.getObjectByName('pelvis')?.parent?.visible);
});

test('La cape apparaît auprès du corps tombé avant la sculpture complète',()=>{
  const scene=new THREE.Scene(),visual=createDepartures(scene);
  const avatars=new Map([['a',{root:new THREE.Group(),seat:4}]]);
  visual.strike('a',avatars);
  const begin=performance.now(),stone=scene.getObjectByName('Ange funéraire');
  const cloth=stone.geometry.getAttribute('cloak');
  assert.ok(cloth.array.includes(-3)&&cloth.array.includes(3));
  for(let i=0;i<cloth.count;i+=3){
    assert.equal(cloth.getX(i),cloth.getX(i+1));
    assert.equal(cloth.getX(i),cloth.getX(i+2));
  }
  visual.update(begin+1200);
  assert.equal(stone.parent.visible,false);
  visual.update(begin+2050);
  assert.equal(stone.parent.visible,true);
  assert.ok(scene.getObjectByName('cranium').getWorldPosition(new THREE.Vector3()).y<1.3);
  visual.update(begin+5600);
  assert.ok(scene.getObjectByName('cranium').parent===stone.parent);
  assert.ok(!scene.getObjectByName('skeleton'));
});

for(const style of ['embrace','spiral','wings']){
  test(`Le mouvement traverse la chute et la capture sans saut visible (${style})`,()=>{
    for(const seat of [4,5]){
      const group=new THREE.Group(),body=new THREE.Group();
      body.scale.set(seat===4?1.23:.96,.9,.94);
      body.position.y=.705;
      group.add(body);
      const motion=createCapture(style);
      const effect=createRemains(body)(group,{seat},motion);
      const skeleton=group.getObjectByName('skeleton');
      const parts=skeleton.children.slice();
      const skull=group.getObjectByName('cranium'),ribs=group.getObjectByName('thorax');
      const position=mesh=>mesh.getWorldPosition(new THREE.Vector3());
      const previous=new Map(),angles=new Map();
      let lowest=Infinity,peakStep=0,settledSkull;
      for(let frame=30;frame<=Math.ceil(motion.rest*60);frame++){
        const age=frame/60;
        effect.animate(age);
        group.updateMatrixWorld(true);
        for(const mesh of parts){
          if(!mesh.visible||mesh.parent!==skeleton)continue;
          const point=position(mesh),prior=previous.get(mesh);
          assert.ok(point.toArray().every(Number.isFinite),`${mesh.name} à ${age.toFixed(2)} s`);
          if(prior){
            const step=point.distanceTo(prior);
            peakStep=Math.max(peakStep,step);
            assert.ok(step<.16,`${style} ${mesh.name} saute de ${step.toFixed(3)} à ${age.toFixed(2)} s`);
          }
          // A wrist can flip in place even if its centre barely moves.
          const priorRotation=angles.get(mesh);
          if(priorRotation){
            const angle=priorRotation.angleTo(mesh.quaternion);
            assert.ok(angle<.20,`${mesh.name} pivote de ${angle.toFixed(3)} rad à ${age.toFixed(2)} s`);
          }
          angles.set(mesh,mesh.quaternion.clone());
          previous.set(mesh,point);
          if(age>1.12&&age<3.84){
            const floor=new THREE.Box3().setFromObject(mesh,true).min.y;
            assert.ok(floor>.704,`${style} ${mesh.name} sous le sol à ${age.toFixed(2)} s, y=${floor}`);
          }
        }
        if(age>1.9&&age<=motion.embraced){
          assert.ok(Math.abs(skull.scale.x-.89)<1e-6,'Le crâne change de taille avant la prise');
        }
        if(frame<126)lowest=Math.min(lowest,position(skull).y);
        if(frame===117){
          settledSkull=position(skull);
          const crown=new THREE.Box3().setFromObject(skull,true).min.y;
          assert.ok(crown<.77,`${style} le crâne n'a pas touché les planches`);
        }
        if(frame===126)assert.ok(position(skull).distanceTo(settledSkull)<.09);

      }
      assert.ok(lowest<1.3,`le crâne doit rejoindre le plancher, minimum ${lowest}`);
      effect.animate(motion.rest+.01);
      assert.ok(peakStep>.005,`le mouvement ${style} semble figé`);
      assert.ok(skull.parent===body);
      assert.ok(ribs.parent===body);
      assert.ok(group.getObjectByName('skeleton')===skeleton);
      const head=position(skull),chest=position(ribs);
      assert.ok(Math.abs(head.y-(.705+.90*(3.156+pedestal.y)))<.001);
      assert.ok(head.y>chest.y);
      effect.dispose();
      assert.ok(!group.getObjectByName('skeleton'));
      assert.equal(body.children.length,2);
    }
  });

  test(`La tête suit la capuche puis reste dans la statue (${style})`,()=>{
    const group=new THREE.Group(),body=new THREE.Group();
    body.scale.set(1.23,.9,.94);body.position.y=.705;group.add(body);
    const motion=createCapture(style),effect=createRemains(body)(group,{seat:4},motion);
    const skull=group.getObjectByName('cranium');
    const position=()=>skull.getWorldPosition(new THREE.Vector3());
    effect.animate(1.9);
    assert.ok(position().y<1.3);
    effect.animate(motion.start+.25);
    assert.ok(position().y<2);
    effect.animate(motion.caught);
    const hood=new THREE.Vector3(motion.hood.x,motion.hood.y,motion.hood.z)
      .multiply(body.scale).add(body.position);
    assert.ok(position().distanceTo(hood)<.18);
    effect.animate(motion.rest-.01);
    const previous=position();
    effect.animate(motion.rest+.01);
    assert.ok(skull.parent===body);
    assert.ok(position().distanceTo(previous)<.12);
    const finalPosition=position();
    effect.animate(5.5);
    assert.ok(position().distanceTo(finalPosition)<1e-8);
    assert.ok(Math.abs(motion.cloth.x)<1e-6);
    effect.dispose();
  });

  test(`Une élimination interrompue pendant la capture nettoie les os et le tissu (${style})`,()=>{
    const scene=new THREE.Scene(),visual=createDepartures(scene,null,style);
    const avatars=new Map([['a',{root:new THREE.Group(),seat:4}]]);
    visual.strike('a',avatars);
    const stone=scene.getObjectByName('Ange funéraire');
    let disposed=false;
    stone.material.addEventListener('dispose',()=>{disposed=true;});
    visual.update(performance.now()+2900);
    visual.reconcile([{id:'a',alive:true}],avatars);
    assert.equal(disposed,true);
    assert.equal(scene.children.length,0);
  });
}

test('Le rendu 2D dessine les os à chaque chute même après une autre capture',async t=>{
  const {drawMemorial2D}=await import('../public/memorial2d.js');
  const previous=globalThis.Image;
  t.after(()=>{if(previous)globalThis.Image=previous;else delete globalThis.Image;});
  globalThis.Image=class {naturalWidth=0};
  const radii=[],sizes=[];
  const context=new Proxy({
    arc(x,y,r){radii.push(r);},
    scale(x,y){sizes.push([x,y]);},
    createRadialGradient(){return {addColorStop(){}};}
  },{get:(obj,key)=>obj[key]??(()=>{})});
  const draw=drawMemorial2D(context,()=>{});
  const fall=()=>{
    radii.length=sizes.length=0;
    draw(0,0,1,'Milo',.82,true);
    assert.deepEqual(radii,[.268,.071,.071]);
    assert.equal(sizes.length,14);
    return sizes.slice();
  };
  const first=fall();
  draw(0,0,1,'Cléo',3.94,true);
  assert.deepEqual(fall(),first);
});

test('Les mains se referment sur le corps avant le retrait sous la capuche',()=>{
  for(const seat of [4,5]){
    const group=new THREE.Group(),body=new THREE.Group(),motion=createCapture();
    body.scale.set(seat===4?1.23:.96,.9,.94);
    body.position.y=.705;
    group.add(body);
    const rig=createRemains(body)(group,{seat},motion);
    const spread=()=>motion.hands[1].x-motion.hands[0].x;
    const hip=group.getObjectByName('pelvis'),head=group.getObjectByName('cranium');
    rig.animate(2.32);
    const open=spread();
    rig.animate(motion.start);
    assert.ok(spread()<open*.5);
    const floor=hip.position.y,atRest=head.position.y;
    rig.animate(3.08);
    assert.ok(head.position.y>atRest+.15);
    assert.ok(Math.abs(hip.position.y-floor)<.01);
    rig.animate(motion.embraced);
    assert.ok(spread()<.2);
    assert.ok(rig.parts.every(m=>m.visible));
    assert.ok(Math.abs(head.scale.x-.89)<1e-6);
    rig.animate(motion.caught);
    assert.ok(!hip.visible);
    rig.dispose();
  }
});

test('La tête et les côtes entrent à taille réelle et restent celles de la statue',()=>{
  for(const width of [1.23,.96])for(const seat of [4,5]){
    const group=new THREE.Group(),body=new THREE.Group(),motion=createCapture();
    body.scale.set(width,.9,.94);body.position.y=.705;group.add(body);
    const rig=createRemains(body)(group,{seat},motion);
    const head=group.getObjectByName('cranium'),chest=group.getObjectByName('thorax');
    const socket=new THREE.Vector3(),scale=new THREE.Vector3();
    for(let frame=168;frame<=312;frame++){
      const age=frame/60;
      rig.animate(age);group.updateMatrixWorld(true);
      for(const part of [head,chest]){
        const expected=part===head?.89:1;
        part.getWorldScale(scale);
        assert.ok(scale.distanceTo(new THREE.Vector3(expected,expected,expected))<1e-5);
      }
      if(age>=3.51&&age<=4.10)assert.ok(Math.min(motion.lapels.x,motion.lapels.y)>.99);
      if(age>=motion.caught){
        socket.copy(motion.hood).multiply(body.scale).add(body.position);
        assert.ok(head.getWorldPosition(new THREE.Vector3()).distanceTo(socket)<.001);
      }
    }
    assert.equal(head.parent,body);assert.equal(chest.parent,body);
    assert.equal(motion.lapels.x,0);assert.equal(motion.lapels.y,0);
    rig.dispose();
  }
});

test('Les mains demeurent croisées sur le torse une fois la statue figée',()=>{
  const motion=createCapture();
  for(let frame=240;frame<=336;frame++){
    motion.update(frame/60);
    const [low,high]=motion.hands;
    assert.ok(low.x>motion.hood.x && high.x<motion.hood.x);
    assert.ok(low.y<high.y && high.y<motion.hood.y);
  }
  assert.equal(motion.pose.w,1);
  // The resting mesh is also used for reconnects and reduced motion.
  const {position,cloak,seam}=createAngelStone().geometry.attributes;
  for(const side of [-1,1]){
    const hand=new THREE.Box3(),point=new THREE.Vector3();
    for(let i=0;i<position.count;i++){
      if(cloak.getX(i)===4*side && seam.getZ(i)===0)
        hand.expandByPoint(point.fromBufferAttribute(position,i));
    }
    assert.ok(!hand.isEmpty());
    assert.ok(side>0?hand.max.x<motion.hood.x:hand.min.x>motion.hood.x);
    assert.ok(hand.max.y<2.9+pedestal.y && hand.min.y>2.25+pedestal.y);
    assert.ok(hand.max.z<-.86+pedestal.z);
  }
});

test('La robe repose entièrement sur la dalle haute et la capuche monte à la verticale',()=>{
  const {position,cloak,wing}=createAngelStone().geometry.attributes;
  const foot=new THREE.Box3(),top=new THREE.Box3(),p=new THREE.Vector3();
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i);
    if(!cloak.getX(i)&&!wing.getX(i)){
      if(Math.abs(p.y-pedestal.top)<1e-5)top.expandByPoint(p);
      continue;
    }
    assert.ok(p.y>=pedestal.top-1e-5);
    if(Math.abs(cloak.getX(i))===1&&Math.abs(p.y-pedestal.top)<1e-5)foot.expandByPoint(p);
  }
  assert.ok(!foot.isEmpty() && !top.isEmpty());
  assert.ok(Math.abs(top.max.y-2.23*.86*.70)<1e-5);
  assert.ok(Math.abs(top.max.x-top.min.x-2.31*.92)<1e-5);
  assert.ok(Math.abs(top.max.z-top.min.z-1.54*.92)<1e-5);
  for(const axis of ['x','z']){
    assert.ok(foot.min[axis]>top.min[axis]+.1);
    assert.ok(foot.max[axis]<top.max[axis]-.1);
    assert.ok(Math.abs(foot.getCenter(p)[axis])<.10);
  }
  const motion=createCapture();
  for(const groundX of [-.29,.29]){
    let lastY=0;
    for(let frame=255;frame<333;frame++){
      motion.update(frame/60,groundX);
      assert.ok(Math.abs(motion.hood.z+.185)<1e-5);
      assert.ok(motion.hood.y>=lastY);
      lastY=motion.hood.y;
    }
  }
});
