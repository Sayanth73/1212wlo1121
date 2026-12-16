import * as THREE from 'three';

// Dense scenery lives beyond the voting ring. Three batches keep its cost
// essentially constant when the room grows from four to twenty players.
export function buildForest({scene,houseAngles=[]}) {
  const cube=new THREE.BoxGeometry(1,1,1);
  const bark=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1});
  const leaves=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,side:THREE.FrontSide});
  // Small clusters of pixels make broad crowns read as sprays of foliage.
  const texels=new Uint8Array(32*32*4);
  for(let i=0;i<1024;i++){
    const n=(Math.imul(i%32,1773)^Math.imul(i>>5,313))%73;
    texels.set([192+n*.85,190+n*.88,185+n*.95,255],i*4);
  }
  const map=new THREE.DataTexture(texels,32,32);
  map.magFilter=THREE.NearestFilter;map.minFilter=THREE.LinearMipMapLinearFilter;map.generateMipmaps=true;
  map.needsUpdate=true;leaves.map=map;bark.map=map;
  const undergrowth=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1});
  const barkParts=[],leafParts=[],floorParts=[];
  const point=(x,y,z,w,h,d,color,ry=0,rx=0,rz=0)=>({x,y,z,w,h,d,color,ry,rx,rz});
  let seed=1937;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const variation=(n=1)=>(random()-.5)*n;
  const nearHouse=(x,z,margin=6.5)=>houseAngles.some(([hx,hz])=>Math.hypot(hx-x,hz-z)<margin);

  function oak(x,z,s,variant) {
    const crown=6.8*s,axis=variant*.92;
    barkParts.push(point(x,crown*.48,z,.85*s,crown,.86*s,0));
    barkParts.push(point(x+.39*s,crown*.51,z+.17*s,.16*s,crown*.81,.12*s,1));
    for(let i=0;i<4;i++){
      const angle=axis+i*Math.PI*.5;
      const dx=Math.sin(angle),dz=Math.cos(angle);
      const length=(3.25+(i%2)*.55)*s;
      const bx=x+dx*length*.48,bz=z+dz*length*.48;
      barkParts.push(point(bx,crown+.3*s+(i%2)*.2*s,bz,.53*s,.5*s,length,0,angle));
      barkParts.push(point(x+dx*length*.95,crown+.6*s,bz+dz*length*.47,.37*s,1.45*s,.4*s,0,angle,0,dx*.30));
      for(let j=0;j<3;j++){
        const cx=x+dx*(length*.69+j*.49*s)+variation(.6*s);
        const cz=z+dz*(length*.69+j*.49*s)+variation(.6*s);
        const cy=crown+1.7*s+(j%2)*.38*s+variation(.25*s);
        leafParts.push(point(cx,cy,cz,(2.6+random()*.8)*s,(1.3+random()*.55)*s,(2.45+random()*.8)*s,(i+j)%4));
        // Uneven smaller leaf blocks create the layered silhouette of hand-built foliage.
        for(let k=0;k<5;k++){
          const dx=variation(2.7*s),dz=variation(2.7*s);
          leafParts.push(point(cx+dx,cy+variation(.65*s),cz+dz,.55*s+random()*.7*s,.36*s+random()*.54*s,.55*s+random()*.75*s,(i+j+k+1)%4));
        }
      }
    }
    for(let i=0;i<58;i++){
      const a=i*2.399963+axis,r=3.9*Math.sqrt(random()),h=10.55-r*.47+variation(.98);
      leafParts.push(point(x+Math.sin(a)*r*s,h*s,z+Math.cos(a)*r*s,(1.35+random())*s,(.95+random())*s,(1.45+random())*s,i%4));
    }
    for(let i=0;i<16;i++){
      const a=i*2.399963+axis,r=(3.6+random()*.8)*s;
      const xx=x+Math.sin(a)*r,zz=z+Math.cos(a)*r;
      for(let j=0;j<3;j++){
        const px=xx+variation(.77*s),pz=zz+variation(.77*s);
        leafParts.push(point(px,crown+.75+variation(.49),pz,.42*s,.45*s,.38*s,(i+j+1)%4));
      }
      for(let j=0;j<=i%4+1;j++){
        leafParts.push(point(xx+.08*Math.sin(j*3),crown+1-j*.34,zz,.24,.38,.25,(i+j)%4));
      }
    }
    for(let i=0;i<13;i++){
      const angle=i*2.4+variant,d=1.1*s+random()*1.5*s;
      floorParts.push(point(x+Math.sin(angle)*d,.32*s,z+Math.cos(angle)*d,.6*s+random()*.55*s,.45*s,.6*s+random()*.5*s,i%3));
    }
  }
  function fir(x,z,s,n){
    const h=6.4*s;
    barkParts.push(point(x,h*.43,z,.36*s,h*.86,.35*s,0));
    for(let tier=0;tier<6;tier++){
      const width=(3.35-tier*.44)*s;
      const y=1.9*s+tier*.86*s;
      // Terraced needles have small unequal corners, avoiding a flat cone.
      leafParts.push(point(x,y,z,width,.68*s,width,(n+tier)%4));
      for(let side=0;side<4;side++){
        const a=side*Math.PI/2;
        leafParts.push(point(x+Math.sin(a)*width*.36,y+.27*s,z+Math.cos(a)*width*.36,width*.4,.44*s,width*.42,(n+tier+side+1)%4));
      }
    }
    leafParts.push(point(x,h+.45*s,z,.4*s,.9*s,.4*s,n%4));
  }
  // The monumental oaks frame the plaza but sit well clear of the council and cottages.
  const oaks=[[-13,-9,1.26],[-10,-18,1.27],[3,-21,1.02],[17,-15,1.25],[19,1,1.16],[16,15,1.3],[0,21,1.18],[-16,7,1.25],[-22,-21,1.4],[-10,-32,1.42],[13,-29,1.36],[-31,-26,1.5],[32,-27,1.28],[-34,8,1.24],[34,12,1.45],[-30,31,1.32],[29,34,1.26]];
  oaks.forEach(([x,z,s],i)=>{if(!nearHouse(x,z,5.4))oak(x,z,s,i);});
  // Two staggered belts create depth between houses and distant mountains.
  for(let i=0;i<132;i++){
    const a=i*2.3999632,r=24.6+(i*29%24)*.93;
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    if(nearHouse(x,z,7.3))continue;
    fir(x,z,1+(i*13%11)*.104,i);
  }
  // Small shrubs collect beside the distant tree line rather than near seats.
  for(let i=0;i<116;i++){
    const a=i*2.399963,r=23+(i*17%24)*.55;
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    if(nearHouse(x,z,5.5))continue;
    floorParts.push(point(x,.45,z,.75+random()*.75,.65+random()*.5,.7+random()*.7,i%3));
  }

  const dummy=new THREE.Object3D();
  function batch(parts,material,cast){
    const mesh=new THREE.InstancedMesh(cube,material,parts.length);
    for(let i=0;i<parts.length;i++){
      const {x,y,z,w,h,d,ry,rx,rz}=parts[i];
      dummy.position.set(x,y,z);dummy.scale.set(w,h,d);
      dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
    mesh.castShadow=cast;mesh.receiveShadow=true;
    mesh.frustumCulled=false;
    scene.add(mesh);return mesh;
  }
  const trunks=batch(barkParts,bark,true);
  const canopy=batch(leafParts,leaves,true);
  const scrub=batch(floorParts,undergrowth,false);
  const colors={
    bois:{bark:[0x3b3029,0x705138],leaf:[0x244936,0x38664a,0x597c45,0x315842],floor:[0x335a36,0x557944,0x47774c]},
    automne:{bark:[0x402d26,0x795033],leaf:[0xb94223,0xd56527,0xffae33,0x773650],floor:[0x70482e,0xa97736,0x896345]},
    neige:{bark:[0x41535b,0x6b7b7e],leaf:[0x375966,0x668d96,0x9fbfc2,0x547784],floor:[0x6e959c,0xbed0ca,0x8eafb4]}
  };
  const color=new THREE.Color();
  function paint(mesh,parts,palette){
    for(let i=0;i<parts.length;i++)mesh.setColorAt(i,color.setHex(palette[parts[i].color%palette.length]));
    mesh.instanceColor.needsUpdate=true;
  }
  let current='';
  function setMap(map){
    map=colors[map]?map:'bois';if(map===current)return;
    current=map;const choice=colors[map];
    paint(trunks,barkParts,choice.bark);
    paint(canopy,leafParts,choice.leaf);
    paint(scrub,floorParts,choice.floor);
  }
  setMap('bois');
  let uniforms;
  leaves.onBeforeCompile=shader=>{
    shader.uniforms.uForestTime={value:0};
    shader.uniforms.uForestMotion={value:1};
    shader.uniforms.uForestWind={value:.5};
    shader.vertexShader=shader.vertexShader.replace('void main() {','uniform float uForestTime;\nuniform float uForestMotion;\nuniform float uForestWind;\nvoid main() {');
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float sway = sin(uForestTime * (.48 + uForestWind * .52) + instanceMatrix[3].x * .29 + instanceMatrix[3].z * .41);
      transformed.x += uForestMotion * (.012 + .042 * uForestWind) * sway;`);
    uniforms=shader.uniforms;
  };
  function update(t,_dark,motion=1,wind=.5){
    leaves.emissive.setRGB(.002*_dark,.013*_dark,.033*_dark);
    bark.emissive.setRGB(.002*_dark,.006*_dark,.014*_dark);
    if(uniforms){uniforms.uForestTime.value=t;uniforms.uForestMotion.value=motion;uniforms.uForestWind.value=wind;}
  }
  return {setMap,update,drawCalls:3,instanceCount:barkParts.length+leafParts.length+floorParts.length};
}
