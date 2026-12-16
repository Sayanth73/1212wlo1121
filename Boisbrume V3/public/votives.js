import * as THREE from 'three';
import {pedestal} from './capture.js';

// The plinth is modelled facing local -Z. The inscription is a flat decal on
// the stone, with a pale lower lip and a dark cut to suggest recessed type.
const face=new THREE.PlaneGeometry(1.28,.40);
export function engrave(name) {
  if(!name || typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=640;canvas.height=202;
  const ctx=canvas.getContext('2d');
  ctx.font='bold 146px Georgia, serif';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  const width=ctx.measureText(name).width;
  const scale=Math.min(1,610/width);
  ctx.translate(320,109);
  ctx.scale(scale,Math.max(.62,scale));
  ctx.fillStyle='#f8e5bd';
  ctx.fillText(name,0,4);
  ctx.fillStyle='#221d22';
  ctx.fillText(name,0,-1);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  const label=new THREE.Mesh(face,new THREE.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,toneMapped:false
  }));
  label.rotation.y=Math.PI;
  label.position.set(0,1.325*pedestal.heightScale,-.63*pedestal.footprint);
  // Keep the lettering at its original aspect ratio on the lower tablet.
  label.scale.set(pedestal.footprint,.86,1);
  return label;
}

// Bake both candles into two small meshes shared across the entire circle.
// The two flames can flicker together without adding a light at each seat.
export function createVotives() {
  const wax=[],fire=[];
  function profile(parts,x,z,rings,segments=9) {
    for(let i=0;i<rings.length-1;i++){
      const [y,r,c,offset=0]=rings[i], [top,R,C,shift=0]=rings[i+1];
      const geo=new THREE.CylinderGeometry(R,r,top-y,segments,1,true).toNonIndexed();
      const p=geo.attributes.position,colors=[];
      const base=new THREE.Color(c),tip=new THREE.Color(C);
      for(let j=0;j<p.count;j++){
        const upper=p.getY(j)>0;
        p.setX(j,p.getX(j)+(upper?shift:offset));
        (upper?tip:base).toArray(colors,3*j);
      }
      geo.translate(x,(top+y)/2,z);
      parts.push({geo,colors});
    }
  }
  for(const sign of [-1,1]){
    const x=sign*1.066*pedestal.footprint,z=-.786*pedestal.footprint,h=sign===1?.37:.28;
    profile(wax,x,z,[[0,.126,0x443024],[.035,.132,0xa67a43],[.058,.096,0x715535],
      [h-.065,.091,0xe8c088],[h,.092,0xffda8d],[h+.003,.062,0xffedc2],
      [h-.016,0,0xfaad41]]);
    profile(wax,x+.038*sign,z-.077,[[h-.12,0,0xd79b62],[h-.1,.019,0xffd598],[h,.016,0xfff0bd]],6);
    profile(wax,x,z,[[h-.015,.011,0x48342d],[h+.038,.008,0x3a261a]],6);
    profile(fire,x,z,[[h+.016,.009,0xe95b16],[h+.059,.05,0xffac30],
      [h+.108,.039,0xfff9c3],[h+.203,0,0xff8c1b,.016*sign]],7);
  }
  function join(parts,mat) {
    const g=new THREE.BufferGeometry();
    for(const attr of ['position','normal']){
      const data=parts.flatMap(({geo})=>Array.from(geo.attributes[attr].array));
      g.setAttribute(attr,new THREE.Float32BufferAttribute(data,3));
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(parts.flatMap(p=>p.colors),3));
    const mesh=new THREE.Mesh(g,mat);
    mesh.position.y=.20*pedestal.heightScale;
    return mesh;
  }
  return {
    wax:join(wax,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,emissive:0x4d290d})),
    fire:join(fire,new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}))
  };
}
