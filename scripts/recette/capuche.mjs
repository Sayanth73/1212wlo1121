import * as T from 'three';import {createRemains} from '../../public/remains.js';import {createCapture,pedestal} from '../../public/capture.js';import {createAngelStone} from '../../public/angel.js';
const {smoothstep:s}=T.MathUtils;
const attrs=createAngelStone().geometry.attributes;
const {position,cloak,seam}=attrs;
const inds=[];for(let i=0;i<position.count;i+=3)if(Math.abs(cloak.getX(i))===2)inds.push(i);
const tri=new T.Triangle(),zero=new T.Vector3(),near=new T.Vector3(),rot=new T.Quaternion(),pivot=new T.Vector3(0,3.156+pedestal.y,-.185);
for (const wid of [1.23,.96])for(const seat of [4,5]){
const g=new T.Group(),body=new T.Group();body.scale.set(wid,.9,.94);body.position.y=.705;g.add(body);const cap=createCapture();const bones=createRemains(body)(g,{seat},cap);
const head=bones.parts[0],inv=new T.Matrix4();
const center=new T.Vector3(0,.052,0),radii=new T.Vector3(.282,.252,.244);
const h=new T.Vector3();
let worst=10;let bad=[];
function apply(i,v,age){
  v.fromBufferAttribute(position,i);
  const y=v.y-pedestal.y;
  v.sub(pivot);
  const parting=cloak.getX(i)<0?cap.lapels.x:cap.lapels.y;
  const mouth=s(Math.abs(2*seam.getX(i)-1),.29,1);
  const wrap=s(age,3.54,4.18)*(1-s(age,4.37,4.96));
  const flare=parting*(1-s(y,3.22,3.57))*mouth*(1-wrap*(1-s(y,2.71,3.19)));
  v.x+=Math.sign(cloak.getX(i))*flare*(.182+.171*(1-s(y,2.6,3.02)));
  v.z+=.06*flare-.15*wrap*mouth*(1-s(y,2.55,3.12));
  v.y+=.08*parting*s(y,3.2,3.50);
  v.applyQuaternion(cap.rotation).add(h).multiply(body.scale).add(body.position);
  v.applyMatrix4(inv).sub(center).divide(radii);
}
for(let f=132;f<=300;f++){
 const age=f/60;bones.animate(age);g.updateMatrixWorld(true);inv.copy(head.matrixWorld).invert();h.copy(cap.hood);
 let min=10;
 for(let i of inds){
  apply(i,tri.a,age); apply(i+1,tri.b,age);apply(i+2,tri.c,age);
  min=Math.min(min,tri.closestPointToPoint(zero,near).length());
 }
 if(min<1)bad.push([age.toFixed(2),min.toFixed(2)]);worst=Math.min(worst,min)
}
if(bad.length||!Number.isFinite(worst))throw Error(`Collision sur la place ${seat} (largeur ${wid}) : ${JSON.stringify(bad.slice(0,4))}`);
console.log(`Capuche, place ${seat}, largeur ${wid} • passage libre`);
bones.dispose();
}
