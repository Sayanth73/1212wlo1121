import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {createVillageCamera} from '../public/village-camera.js';

function village(){
  class Surface extends EventTarget{
    closest(){return null;}
    append(...children){this.children=children;}
    setPointerCapture(){}
    send(type,props={}){
      return this.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),
        {pointerId:1,button:0,clientX:0,clientY:0},props));
    }
  }
  const bar=new Surface(),win=new Surface(),canvas=new Surface(),labels=new Surface();
  canvas.clientWidth=1200;
  canvas.clientHeight=800;
  canvas.ownerDocument={defaultView:win,body:{matches:()=>true},createElement:()=>new Surface(),
    getElementById:id=>id==='labels'?labels:bar,querySelector:()=>null};
  const camera=new PerspectiveCamera(72,1.5,.08,110);
  const cameraLook=new Vector3(),cameraTarget=new Vector3();
  const avatars=new Map([['ami',{root:{position:new Vector3(0,0,7.35)}}]]);
  const controls=createVillageCamera({camera,cameraLook,cameraTarget,avatars,canvas,hit:()=>'ami'});
  controls.frameVillage(7.35);
  controls.update(.016,true);
  return {bar,win,canvas,camera,cameraLook,avatars,...controls};
}

test('les noms restent dans le cadre en vue initiale, de quatre à vingt places',()=>{
  const {camera,cameraLook,frameVillage,update}=village();
  for(const aspect of [.45,.65,.8,.9,1,1.2,1.78,2.2]){
    camera.aspect=aspect;
    camera.updateProjectionMatrix();
    for(let count=4;count<=20;count++){
      const radius=7.35+Math.max(0,count-6)*.195;
      frameVillage(radius);
      update(.016,false);
      camera.lookAt(cameraLook);
      camera.updateMatrixWorld();
      for(let i=0;i<count;i++){
        const angle=(i+.5)*2*Math.PI/count;
        const point=new Vector3(radius*Math.sin(angle),3.87,radius*Math.cos(angle)).project(camera);
        assert.ok(Math.abs(point.x)<.98&&Math.abs(point.y)<.96&&Math.abs(point.z)<1,
          JSON.stringify({aspect,count,point}));
      }
    }
  }
});

test('glisser et pincer ne déclenchent pas un portrait et le zoom reste borné',()=>{
  const {camera,canvas,cameraLook,update,bar}=village();
  const start=camera.position.clone(),fov=camera.fov;
  canvas.send('pointerdown');
  canvas.send('pointermove',{clientX:200});
  canvas.send('pointerup',{clientX:200});
  update(.016,false);
  assert.ok(start.distanceTo(camera.position)>1);
  assert.equal(cameraLook.z,0);
  canvas.send('pointerdown');
  canvas.send('pointerdown',{pointerId:2,clientX:20});
  canvas.send('pointermove',{pointerId:2,clientX:100});
  canvas.send('pointerup',{pointerId:2,clientX:100});
  canvas.send('pointerup');
  update(.016,false);
  assert.equal(cameraLook.z,0);
  assert.ok(camera.fov>20&&camera.fov<fov);
  bar.children[0].send('click');
  update(.016,false);
  assert.ok(start.distanceTo(camera.position)<.001);
  assert.equal(camera.fov,fov);
});

test('portrait au toucher, retour au départ du joueur et commandes limitées au salon',()=>{
  const {camera,canvas,win,cameraLook,avatars,frameVillage,update,bar}=village();
  canvas.send('pointerdown');
  canvas.send('pointerup');
  update(.016,false);
  assert.equal(cameraLook.z,7.35);
  assert.ok(camera.position.z<cameraLook.z);
  avatars.clear();
  frameVillage(7.35);
  update(.016,false);
  assert.equal(cameraLook.z,0);
  assert.equal(win.send('keydown',{key:'ArrowLeft'}),false);
  win.isContentEditable=true;
  assert.equal(win.send('keydown',{key:'ArrowLeft'}),true);
  win.isContentEditable=false;
  assert.equal(canvas.send('wheel',{deltaY:100,deltaMode:0}),false);
  bar.hidden=true;
  assert.equal(win.send('keydown',{key:'ArrowLeft'}),true);
  assert.equal(canvas.send('wheel',{deltaY:100,deltaMode:0}),true);
});
