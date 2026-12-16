import {createCollapse} from './collapse.js';
import {createCapture,pedestal} from './capture.js';
import * as THREE from 'three';
import {carving} from './carving.js';

const smooth=THREE.MathUtils.smoothstep;
const ivory=0xe7d7b7, aged=0xbdad8d, socket=0x17191c;
const boneMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,flatShading:true,side:THREE.DoubleSide});
const duskMaterial=boneMaterial.clone();
duskMaterial.color.setHex(0x515751);
const geometry=new Map();
function shape(key,sculpt){
  if(!geometry.has(key)){
    const kit=carving();
    sculpt(kit);
    geometry.set(key,kit.finish());
  }
  const mesh=new THREE.Mesh(geometry.get(key),boneMaterial);
  mesh.name=key;
  return mesh;
}
function skull({oval,tube,tri}){
  oval(0,.052,0,.282,.252,.244,ivory,16);
  oval(0,-.081,.109,.204,.129,.134,ivory,12);
  oval(0,-.203,.138,.151,.058,.092,aged,12);
  for(const s of [-1,1]){
    oval(s*.105,.002,.223,.078,.081,.032,socket,12);
    oval(s*.168,-.082,.185,.061,.052,.058,ivory,8);
    tube([[s*.021,.085,.219],[s*.139,.096,.21],[s*.203,.072,.165]],[.02,.033,.014],ivory);
    tube([[s*.119,-.203,.155],[s*.16,-.171,.055],[s*.177,-.063,.045]],.023,aged);
  }
  tri([0,-.04,.26,socket],[-.039,-.108,.255,socket],[.039,-.108,.255,socket]);
  for(let i=-3;i<=3;i++){
    const z=.242-.006*Math.abs(i);
    tube([[i*.035,-.128,z],[i*.035,-.178,z]],[.016,.012],ivory,6);
    tube([[i*.035,-.202,z-.013],[i*.035,-.182,z-.009]],[.013,.012],ivory,6);
  }
}
function chest({tube,oval}){
  tube([[0,-.30,.011],[0,.32,-.082],[0,.542,-.017]],.048,aged);
  for(let i=0;i<10;i++)oval(0,-.238+.077*i,-.043,.073,.03,.059,ivory,7);
  tube([[0,.225,.163],[0,.015,.198],[0,-.137,.156]],[.052,.041,.013],ivory);
  for(const s of [-1,1]){
    tube([[0,.206,.162],[s*.19,.238,.097],[s*.397,.226,0]],[.024,.036,.045],ivory);
    for(let i=0;i<6;i++){
      const y=.177-i*.068,w=.214+.074*Math.sin(.6*i);
      tube([[0,y-.027,.174],[s*w*.69,y-.02,.135],[s*w,y+.015,.025],
        [s*w*.76,y+.04,-.104],[0,y+.064,-.087]],[.019,.026,.023,.021,.016],ivory,6);
    }
  }
}
function hips({tube,oval}){
  for(const s of [-1,1]){
    oval(.174*s,.036,0,.115,.102,.067,ivory,8);
    tube([[0,.09,0],[s*.145,.063,.046],[s*.19,-.069,0],[s*.135,-.105,.016],[0,-.054,.065]],.041,aged);
  }
}
function longBone({tube,oval}){
  tube([[0,-.18,0],[0,-.095,.014],[0,.091,.017],[0,.18,0]],[.06,.035,.038,.059],ivory,7);
  for(const y of [-.177,.177])oval(0,y,0,.071,.048,.057,aged,7);
}
function forearm({tube,oval}){
  for(const s of [-1,1])tube([[0,.19,0],[s*.033,.055,0],[s*.034,-.144,0]],[.027,.022,.029],ivory,6);
  oval(0,-.167,0,.062,.05,.034,aged,8);
  for(let i=0;i<4;i++)tube([[i*.027-.041,-.169,0],[i*.036-.054,-.255,.025],
    [i*.031-.047,-.288,.062]],[.012,.009,.006],ivory,5);
}
function foot({tube,oval}){
  oval(0,0,0,.075,.062,.096,aged,8);
  for(let i=-2;i<=2;i++)tube([[.019*i,0,0],[.035*i,-.024,.127],[.034*i,-.032,.22-.016*Math.abs(i)]],[.022,.017,.011],ivory,5);
}
const pose=(x,y,z,rx=0,ry=0,rz=0)=>({
  p:new THREE.Vector3(x,y,z),q:new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ'))
});
const headRest=pose(.305+pedestal.x,3.156+pedestal.y,-.599+pedestal.z,-.15);
const chestRest=pose(.305+pedestal.x,2.463+pedestal.y,-.538+pedestal.z);

// Invert the monument's non-uniform sizing before the skull tilts.
// Scaling a pitched mesh in its own axes would shear it at the handoff.
export function fitRemains(body,mesh){
  const size=mesh.name==='cranium'?.89:1;
  mesh.scale.setScalar(size).divide(body.scale);
  mesh.matrixAutoUpdate=false;
  mesh.matrix.makeScale(mesh.scale.x,mesh.scale.y,mesh.scale.z)
    .multiply(new THREE.Matrix4().makeRotationFromQuaternion(mesh.quaternion))
    .setPosition(mesh.position);
  mesh.matrixWorldNeedsUpdate=true;
}

// The same two pieces which fall out of the avatar remain inside the hood.
// Joining mid-game only constructs those two pieces, already in shadow.
export function createRemains(body){
  const head=shape('cranium',skull),ribs=shape('thorax',chest);
  function rest(){
    for(const [mesh,target] of [[head,headRest],[ribs,chestRest]]){
      body.add(mesh);
      mesh.position.copy(target.p);mesh.quaternion.copy(target.q);
      fitRemains(body,mesh);mesh.material=duskMaterial;mesh.visible=true;
    }
  }
  rest();
  return function animateBones(parent,avatar,capture=createCapture()){
    const skeleton=new THREE.Group(),parts=[];
    skeleton.name='skeleton';
    parent.add(skeleton);
    const material=boneMaterial.clone();
    const side=(avatar.seat??0)%2?-1:1;
    const yaw=avatar.head?.rotation.y??0;
    const hip=shape('pelvis',hips);
    function add(mesh,socket,scale){
      skeleton.add(mesh);
      mesh.matrixAutoUpdate=true;
      mesh.scale.setScalar(1);
      mesh.material=material;
      parts.push({mesh,socket,scale});
      return mesh;
    }
    add(head,headRest,.89);
    add(ribs,chestRest,1);
    add(hip);
    const limbs=[-1,1].map(s=>{
      return {
        s,arm:(s===1?avatar.rightArm:avatar.leftArm)?.rotation.x??0,
        upper:add(shape('upper-arm',longBone)),
        lower:add(shape('forearm',forearm)),
        thigh:add(shape('thigh',longBone)),
        shin:add(shape('shin',longBone)),
        foot:add(shape('foot',foot))
      };
    });
    const collapse=createCollapse({hip,ribs,head,limbs,side,yaw});
    const origin=new THREE.Vector3(),seat=new THREE.Vector3(),target=new THREE.Vector3();
    const shoulderOffset=new THREE.Vector3();
    const knee=new THREE.Vector3(),heel=new THREE.Quaternion(),axis=new THREE.Vector3(1,0,0);
    const turn=new THREE.Quaternion(),follow=new THREE.Quaternion(),align=new THREE.Quaternion();
    // Seat the spine from the shoulders up. All bones share the same
    // transform about the skull, including the trailing legs. The hood
    // and collar open around the skull at its original size.
    function take(t){
      const {hood,rotation,lapels}=capture;
      const fit=lapels.z;
      origin.copy(head.position);
      target.set(hood.x,hood.y,hood.z).multiply(body.scale).add(body.position);
      seat.lerpVectors(origin,target,fit);
      seat.z-=.047*Math.sin(Math.PI*fit);
      align.copy(ribs.quaternion).invert().premultiply(rotation);
      follow.identity().slerp(align,fit);
      shoulderOffset.set(0,.127*fit,0).applyQuaternion(rotation);
      for(const {mesh,socket,scale} of parts){
        mesh.position.sub(origin).applyQuaternion(follow).add(seat);
        mesh.quaternion.premultiply(follow);
        if(!socket){
          if(mesh.name==='upper-arm'||mesh.name==='forearm')mesh.position.add(shoulderOffset);
          mesh.visible=t<capture.caught;
          continue;
        }
        target.copy(socket.p).sub(headRest.p).applyQuaternion(rotation);
        target.x+=hood.x;target.y+=hood.y;target.z+=hood.z;
        target.multiply(body.scale).add(body.position);
        if(mesh===ribs)mesh.position.lerp(target,fit);
        turn.multiplyQuaternions(rotation,socket.q);
        mesh.quaternion.slerp(turn,fit);
        // Keep the chin down on entry. Lift it as the new wearer
        // straightens, slightly after the shoulders carry the robe.
        if(mesh===head)mesh.rotateX(-.18*smooth(t,3.71,4.24)*(1-smooth(t,4.26,4.85)));
        mesh.scale.setScalar(scale);
      }
      // A planted toe rolls off the boards as the shoulder line rises.
      // Pivot the whole shin at the knee, keeping the ankle joined.
      if(t>3.41&&t<4.16){
        const flex=.22*smooth(t,3.41,3.81)*(1-smooth(t,3.86,4.16));
        heel.setFromAxisAngle(axis,-flex);
        for(const {shin,foot} of limbs){
          knee.copy(shin.position).multiplyScalar(2).sub(foot.position);
          for(const segment of [shin,foot]){
            segment.position.sub(knee).applyQuaternion(heel).add(knee);
            segment.quaternion.premultiply(heel);
          }
        }
      }
      material.color.copy(boneMaterial.color).lerp(duskMaterial.color,smooth(t,3.96,4.86));
    }
    return {
      parts:skeleton.children,
      animate(age){
        if(!skeleton.visible){capture.update(age);return;}
        if(age>=capture.rest){capture.update(age);skeleton.visible=false;rest();return;}
        // The canvas renderer samples several seats on the same rig,
        // so every pose starts with the original limb proportions.
        for(const {mesh} of parts){
          mesh.visible=age>.055;
          mesh.scale.setScalar(1);
        }
        material.color.copy(boneMaterial.color);
        collapse(age);
        capture.update(age,hip.position.x/body.scale.x,body.scale.x);
        if(age>capture.start)take(age);
      },
      dispose(){
        parent.remove(skeleton);
        material.dispose();
        rest();
      }
    };
  };
}
