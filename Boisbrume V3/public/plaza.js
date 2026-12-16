import * as THREE from 'three';

// The council floor is one dark, continuous substrate with individually
// coloured timber boards above it. Joints stay visible even at a shallow
// camera angle, while instancing keeps the floor inexpensive to render.
function grainTexture(){
  const width=128,height=128,data=new Uint8Array(width*height*4);
  let seed=45127;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const lines=Array.from({length:11},(_,i)=>({x:5+i*11+(rand()-.5)*4, bend:rand()*5+2}));
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const wave=Math.sin(y*.035+x*.55)*.012;
    let streak=0;
    for(const line of lines){
      const bend=Math.sin(y*.046+line.x*.27)*line.bend*.29+Math.sin(y*.009)*1.2;
      streak+=Math.exp(-Math.pow((x-line.x-bend)/1.7,2))*.1;
    }
    const small=(rand()-.5)*.045;
    const value=Math.max(134,Math.min(255,Math.floor(225*(1-streak+wave+small))));
    const at=(y*width+x)*4;
    data[at]=value;data[at+1]=value;data[at+2]=value;data[at+3]=255;
  }
  const map=new THREE.DataTexture(data,width,height);
  map.colorSpace=THREE.SRGBColorSpace;
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.needsUpdate=true;
  return map;
}

const THEMES={
  bois:{base:0x39251e,wood:[0x9d7049,0xb08052,0x94633e,0xb88957,0x895e40],
    stone:[0x84796a,0xb0a18c,0x635f58],metal:0x604331},
  automne:{base:0x40201d,wood:[0xa36c46,0xb7804b,0x8e5b3c,0xc48f53,0x835338],
    stone:[0x9c7d69,0xd0ac8a,0x705749],metal:0x654130},
  neige:{base:0x2a3339,wood:[0x74828a,0x88999e,0x64767e,0xa1acaa,0x5c6e74],
    stone:[0x9db2bc,0xdde8eb,0x617986],metal:0x49565d}
};

export function buildPlaza({scene}){
  const group=new THREE.Group();
  scene.add(group);
  const woodMap=grainTexture();
  const baseMaterial=new THREE.MeshStandardMaterial({roughness:.97,color:THEMES.bois.base});
  const base=new THREE.Mesh(new THREE.CylinderGeometry(11.98,12.02,.092,96),baseMaterial);
  base.position.y=.616;
  base.receiveShadow=true;
  group.add(base);

  const boards=[];
  // Pairs of staggered concentric courses make a radial timber floor without
  // the large open gaps that triangles would leave near the hearth.
  for(let ring=0;ring<13;ring++){
    const radius=2.45+ring*.72;
    const count=Math.max(18,Math.round(2*Math.PI*radius/1.34));
    const step=2*Math.PI/count;
    const shift=ring%2?.47:0;
    for(let j=0;j<count;j++){
      const angle=(j+shift)*step;
      const ordinal=((ring*193+j*31)%23);
      const shade=ordinal%11===0?4:ordinal%7===0?2:ordinal%5===0?3:ordinal%3===0?1:0;
      const sideLength=2*radius*Math.sin(step*.5);
      boards.push({x:Math.sin(angle)*radius,z:Math.cos(angle)*radius,
        angle,radial:.704,tangent:sideLength*.99,step,radius,
        y:.662+(ordinal%3)*.002,shade});
    }
  }
  // Warp each board to its own radius so joints stay tight at both ends.
  const boardGeometry=new THREE.BoxGeometry(1,1,1,5,1,1);
  boardGeometry.setAttribute('course',new THREE.InstancedBufferAttribute(
    Float32Array.from(boards.flatMap(b=>[b.radius,b.step,b.radial,b.tangent])),4));
  const boardMesh=new THREE.InstancedMesh(boardGeometry,
    new THREE.MeshStandardMaterial({map:woodMap,vertexColors:false,roughness:.9,metalness:0}),boards.length);
  boardMesh.material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec4 course;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float arc=position.x*(course.y-.015/course.x);
      float radius=course.x+position.z*course.z;
      transformed.x=sin(arc)*radius/course.w;
      transformed.z=(cos(arc)*radius-course.x)/course.z;
    `);
  };
  const dummy=new THREE.Object3D();
  boards.forEach((b,i)=>{
    dummy.position.set(b.x,b.y,b.z);
    dummy.rotation.set(0,b.angle,0);
    dummy.scale.set(b.tangent,.102,b.radial);
    dummy.updateMatrix();boardMesh.setMatrixAt(i,dummy.matrix);
  });
  boardMesh.receiveShadow=true;boardMesh.castShadow=false;
  boardMesh.instanceMatrix.needsUpdate=true;
  group.add(boardMesh);

  // The worn stone inset around the fire and the heavy outer curb retain a
  // readable circle under all crowd sizes. Each block has a different tint.
  const cobbles=[];
  for(const [radius,count,depth] of [[1.94,32,.25],[11.75,102,.34]]){
    for(let j=0;j<count;j++){
      const a=(j+.5)*Math.PI*2/count;
      cobbles.push({x:Math.sin(a)*radius,z:Math.cos(a)*radius,a,
        span:2*radius*Math.sin(Math.PI/count)*.92,depth,
        shade:(j*7+Math.round(radius))%3});
    }
  }
  const stoneMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),
    new THREE.MeshStandardMaterial({roughness:.94}),cobbles.length);
  cobbles.forEach((b,i)=>{
    dummy.position.set(b.x,.712+(i%5)*.003,b.z);
    dummy.rotation.set(0,b.a,0);
    dummy.scale.set(b.span,.105,b.depth);
    dummy.updateMatrix();stoneMesh.setMatrixAt(i,dummy.matrix);
  });
  stoneMesh.receiveShadow=true;
  stoneMesh.instanceMatrix.needsUpdate=true;
  group.add(stoneMesh);

  const tacks=[];
  boards.forEach((b,i)=>{
    if(i%2||b.tangent<.52)return;
    for(const side of [-1,1]){
      const radius=Math.hypot(b.x,b.z),rr=radius+side*b.radial*.34;
      tacks.push([Math.sin(b.angle)*rr,.718,Math.cos(b.angle)*rr]);
    }
  });
  const tackMesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(.024,.024,.007,5),
    new THREE.MeshStandardMaterial({roughness:.69,metalness:.22}),tacks.length);
  tacks.forEach(([x,y,z],i)=>{
    dummy.position.set(x,y,z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);
    dummy.updateMatrix();tackMesh.setMatrixAt(i,dummy.matrix);
  });
  tackMesh.instanceMatrix.needsUpdate=true;
  group.add(tackMesh);

  const mark=[];
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    mark.push([Math.sin(a)*1.49,.714,Math.cos(a)*1.49,a]);
  }
  const markMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),
    new THREE.MeshStandardMaterial({color:0xd4a56b,roughness:.84}),mark.length);
  mark.forEach(([x,y,z,a],i)=>{
    dummy.position.set(x,y,z);dummy.rotation.set(0,a,0);dummy.scale.set(.13,.03,.48);
    dummy.updateMatrix();markMesh.setMatrixAt(i,dummy.matrix);
  });
  markMesh.instanceMatrix.needsUpdate=true;
  group.add(markMesh);

  function setMap(map='bois'){
    const t=THEMES[map]??THEMES.bois;
    baseMaterial.color.setHex(t.base);
    const c=new THREE.Color();
    boards.forEach((b,i)=>boardMesh.setColorAt(i,c.setHex(t.wood[b.shade])));
    cobbles.forEach((b,i)=>stoneMesh.setColorAt(i,c.setHex(t.stone[b.shade])));
    boardMesh.instanceColor.needsUpdate=true;
    stoneMesh.instanceColor.needsUpdate=true;
    tackMesh.material.color.setHex(t.metal);
    markMesh.material.color.setHex(map==='neige'?0xbdd4d8:map==='automne'?0xe6a75a:0xd4a56b);
  }
  setMap('bois');
  return {setMap};
}
