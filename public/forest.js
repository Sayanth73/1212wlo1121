import * as THREE from 'three';

import {byTrail, deadTrees} from './trails.js';
import {forestEffects} from './forestEffects.js';

// Dense scenery lives beyond the voting ring. Instanced batches keep its cost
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
  const barkParts=[],leafParts=[],floorParts=[],fineLeaves=[];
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
          fineLeaves.push(point(cx+dx,cy+variation(.65*s),cz+dz,.55*s+random()*.7*s,.36*s+random()*.54*s,.55*s+random()*.75*s,(i+j+k+1)%4));
        }
      }
    }
    for(let i=0;i<38;i++){
      const a=i*2.399963+axis,r=3.9*Math.sqrt(random()),h=10.55-r*.47+variation(.98);
      leafParts.push(point(x+Math.sin(a)*r*s,h*s,z+Math.cos(a)*r*s,(1.35+random())*s,(.95+random())*s,(1.45+random())*s,i%4));
    }
    for(let i=0;i<12;i++){
      const a=i*2.399963+axis,r=(3.6+random()*.8)*s;
      const xx=x+Math.sin(a)*r,zz=z+Math.cos(a)*r;
      for(let j=0;j<3;j++){
        const px=xx+variation(.77*s),pz=zz+variation(.77*s);
        fineLeaves.push(point(px,crown+(.75+variation(.49))*s,pz,.42*s,.45*s,.38*s,(i+j+1)%4));
      }
      for(let j=0;j<=i%4+1;j++){
        fineLeaves.push(point(xx+.08*Math.sin(j*3),crown+(1-j*.34)*s,zz,.24*s,.38*s,.25*s,(i+j)%4));
      }
    }
    for(let i=0;i<13;i++){
      const angle=i*2.4+variant,d=1.1*s+random()*1.5*s;
      floorParts.push(point(x+Math.sin(angle)*d,.10*s,z+Math.cos(angle)*d,.6*s+random()*.55*s,.45*s,.6*s+random()*.5*s,i%3));
    }
  }
  function fir(x,z,s,n){
    const h=6.4*s;
    barkParts.push(point(x,h*.43-.07,z,.36*s,h*.86+.14,.35*s,0));
    for(let tier=0;tier<6;tier++){
      const width=(3.35-tier*.44)*s;
      const y=1.9*s+tier*.86*s;
      // Terraced needles have small unequal corners, avoiding a flat cone.
      leafParts.push(point(x,y,z,width,.88*s,width,4+(tier+n)%3));
      for(let side=0;side<4;side++){
        const a=side*Math.PI/2;
        fineLeaves.push(point(x+Math.sin(a)*width*.36,y+.27*s,z+Math.cos(a)*width*.36,width*.4,.44*s,width*.42,4+(n+tier+side+1)%3));
      }
    }
    leafParts.push(point(x,h+.22*s,z,.4*s,.9*s,.4*s,6));
  }
  // The monumental oaks frame the plaza but sit well clear of the council and cottages.
  const oaks=[[-13,-9,1.26],[-10,-18,1.27],[3,-21,1.02],[17,-15,1.25],[19,1,1.16],[16,15,1.3],[0,21,1.18],[-16,7,1.25],[-22,-21,1.4],[-10,-32,1.42],[13,-29,1.36],[-31,-26,1.5],[32,-27,1.28],[-34,8,1.24],[34,12,1.45],[-30,31,1.32],[29,34,1.26]];
  oaks.forEach(([x,z,s],i)=>{if(!nearHouse(x,z,5.4) && !byTrail(x,z,3.3))oak(x,z,s,i);});
  // Slim silver birches grow in pairs in the spaces between cottages.
  function birch(x,z,s){
    barkParts.push(point(x,3.15*s-.07,z,.34*s,6.3*s+.14,.34*s,2));
    for(let j=0;j<5;j++){
      barkParts.push(point(x,(.72+j*.81+variation(.36))*s,z,.36*s,.11*s,.36*s,0));
    }
    for(let j=0;j<5;j++){
      const w=(2.85-.35*j)*s;
      leafParts.push(point(x+variation(.48*s),(4.9+j*.91)*s,z+variation(.48*s),w,1.34*s,w, j<2?1:7));
      const a=j*2.4;
      fineLeaves.push(point(x+Math.sin(a)*w*.47,(4.57+j*.91)*s,z+Math.cos(a)*w*.47,.84*s,1.44*s,.86*s,j%2?7:2));
    }
  }
  for(let i=0;i<19;i++){
    const a=i*2.399963,r=17+random()*10;
    for(let j=0;j<2;j++){
      const x=Math.sin(a)*r+Math.cos(a)*j*1.65,z=Math.cos(a)*r-Math.sin(a)*j*1.65;
      if(!nearHouse(x,z,6) && !byTrail(x,z) && !oaks.some(([ox,oz])=>Math.hypot(x-ox,z-oz)<3.7))
        birch(x,z,.83+random()*.42-j*.18);
    }
  }
  // Two staggered belts create depth between houses and distant mountains.
  for(let i=0;i<132;i++){
    const a=i*2.3999632,r=24.6+(i*29%24)*.93;
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    if(nearHouse(x,z,7.3) || byTrail(x,z,4.5))continue;
    fir(x,z,.88+(r-24)*.038+random()*.57,i);
  }
  // Distant blue-green silhouettes use only four solid steps per tree.
  for(let i=0;i<86;i++){
    const a=(i+variation(.72))*Math.PI*2/86,r=49+random()*10;
    const x=Math.sin(a)*r,z=Math.cos(a)*r,h=10+4*Math.sin(5*a)+random()*7;
    for(let j=0;j<4;j++){
      const w=(5.9-1.48*j);
      leafParts.push(point(x,h*(j+.5)/4-.1,z,w,h/4+.1,w,8+(i+j)%2));
    }
  }
  // Small shrubs collect beside the distant tree line rather than near seats.
  for(let i=0;i<116;i++){
    const a=i*2.399963,r=23+(i*17%24)*.55;
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    if(nearHouse(x,z,5.5) || byTrail(x,z,2.5))continue;
    floorParts.push(point(x,-.09+variation(.025),z,2+random()*2,.10,1.6+random(),3+i%2,a));
    floorParts.push(point(x,.18,z,.75+random()*.75,.65+random()*.5,.7+random()*.7,i%3));
  }

  deadTrees(barkParts,point);
  const effects=forestEffects(scene);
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
  const coreLeaves=leafParts.length;
  leafParts.push(...fineLeaves);
  const canopy=batch(leafParts,leaves,true);
  // World disables shadow maps in eco. Keep the silhouette and omit only
  // small branch tips, with no buffer rebuild when changing quality.
  canopy.onBeforeRender=renderer=>{
    canopy.count=renderer.shadowMap.enabled?leafParts.length:coreLeaves;
  };
  canopy.onBeforeShadow=()=>{canopy.count=leafParts.length;};
  const scrub=batch(floorParts,undergrowth,false);
  const colors={
    bois:{bark:[0x3b3029,0x705138,0xc9bda1],leaf:[0x244936,0x38664a,0x597c45,0x315842,0x183e36,0x235340,0x376652,0x91aa51,0x23434a,0x2e5356],floor:[0x335a36,0x557944,0x47774c,0x364932,0x485f38]},
    automne:{bark:[0x402d26,0x795033,0xd3b491],leaf:[0xb94223,0xd56527,0xffae33,0x773650,0x323f31,0x445335,0x686637,0xf6bb46,0x493f42,0x5e5146],floor:[0x70482e,0xa97736,0x896345,0x6e462f,0x875933]},
    neige:{bark:[0x41535b,0x6b7b7e,0xd9e5e4],leaf:[0x375966,0x668d96,0x9fbfc2,0x547784,0x284956,0x486974,0xbcd5d3,0xe4f1ec,0x3f596a,0x627d88],floor:[0x6e959c,0xbed0ca,0x8eafb4,0x9aacb3,0xc1d3da]}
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
  const clock={value:0}, movement={value:1}, strength={value:.5}, village={value:0};
  leaves.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{uForestTime:clock,uForestMotion:movement,uForestWind:strength,uVillage:village});
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      uniform float uForestTime, uForestMotion, uForestWind, uVillage;`);
    // Displace in world units so a large crown and its small twigs stay together.
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      vec4 mvPosition = instanceMatrix * vec4(transformed,1.0);
      vec3 root = instanceMatrix[3].xyz;
      float phase = dot(root.xz,vec2(.29,.41));
      float gust = sin(uForestTime*.84 + phase);
      float ripple = sin(uForestTime*1.73 + phase*1.8 + root.y*.51);
      float bend = smoothstep(.5,10.,root.y)*uForestMotion*(.024+.11*uForestWind);
      mvPosition.xz += bend*vec2(gust+.23*ripple,.36*gust-.16*ripple);
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;
      // Pull back overhanging boughs only between the high lobby camera and
      // the hearth. Cull whole instances, never slice leaves across a seat.
      if (uVillage > .5 && root.y > 4. && distance(cameraPosition.xz,root.xz)<10.)
        gl_Position=vec4(2.,2.,2.,1.);`);
  };
  function update(t,dark,motion=1,wind=.5,lobby=false,dread=0){
    effects.update(t,dark,motion,dread);
    leaves.color.setRGB(1-.28*dread,1-.62*dread,1-.44*dread);
    undergrowth.color.copy(leaves.color);
    bark.color.setScalar(1-.32*dread);
    village.value=lobby?1:0;
    leaves.emissive.setRGB(.002*dark,.013*dark,.033*dark);
    bark.emissive.setRGB(.002*dark,.006*dark,.014*dark);
    clock.value=t;movement.value=motion;strength.value=wind;
  }
  return {setMap,update,get drawCalls(){return 3+effects.drawCalls;},instanceCount:barkParts.length+leafParts.length+floorParts.length};
}
