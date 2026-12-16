import {byTrail} from './trails.js';
import {createReactions} from './reactions.js';
import {createVillageCamera} from './village-camera.js';
import {getLook} from './appearance.js';
import {buildWeather} from './weather.js';
import {createDepartures,createSpectatorControls} from './departures.js';
import {skyBodies} from './orbit.js';
import {createDaylight} from './daylight.js';
import {buildGarden} from './garden.js';
import {buildRadiance} from './radiance.js';
import {buildSeasons} from './seasons.js';
import {buildHearth} from './hearth.js';
import {buildPlaza} from './plaza.js';
import {buildHorizon} from './horizon.js';
import {buildCharacter} from './characters.js';
import {poseHead} from './regard.js';
import {createArrivals} from './arrivals.js';
import {buildCottages} from './cottages.js';
import {buildForest} from './forest.js';
import * as THREE from 'three';

// The village is built entirely from simple geometry so every browser receives
// the same scene without a texture pack or a model download.
const PALETTE = {
  earth: 0x273c34, grass: 0x456b4b, grassLight: 0x56825a,
  bark: 0x3b3028, barkLight: 0x574232, leaf: 0x284c3e,
  leafLight: 0x3c6750, leafGold: 0x65845b,
  plank: 0x86664b, plankLight: 0xa18059, plankDark: 0x59483b,
  stone: 0x838276, stoneDark: 0x595e5b, stoneLight: 0xa39d86,
  plaster: 0xd4bd91, plasterDark: 0xaa9570,
  roof: 0x59453d, roofLight: 0x79604c,
  amber: 0xffb85b, moon: 0x7fb7d5,
  flowerWhite: 0xf7dec1, flowerBlue: 0x7ba5b6,
  flowerRed: 0xb8655e, flowerGold: 0xd5ae61,
};

const seatRadius = count => Math.min(10.1, 7.35 + Math.max(0,count-6)*.195);
const seatPosition = (seat, count = 6, radius = seatRadius(count)) => {
  const a = (seat / count) * Math.PI * 2 + Math.PI / count;
  return new THREE.Vector3(Math.sin(a) * radius, 0, Math.cos(a) * radius);
};

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Update the shadow map only when geometry or the incoming light changes.
  renderer.shadowMap.autoUpdate=false;
  let shadowKey='';

  const scene = new THREE.Scene();
  const daySky = new THREE.Color(0xc5dded);
  const nightSky = new THREE.Color(0x306ab3);
  scene.background = daySky.clone();
  scene.fog = new THREE.FogExp2(daySky, 0.015);
  const horizon=buildHorizon(scene);
  const camera = new THREE.PerspectiveCamera(72, 1, 0.08, 110);
  const hemisphere = new THREE.HemisphereLight(0xffefd9, 0x8b867c, 1.45);
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight(0xffda98, 3.25);
  sun.position.set(-14, 23, -18);
  sun.shadow.normalBias=.035;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -27;
  sun.shadow.camera.right = 27;
  sun.shadow.camera.top = 27;
  sun.shadow.camera.bottom = -27;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 65;
  sun.shadow.bias = -0.0003;
  scene.add(sun);
  const profiles={
    eco:{scale:.84,max:1,shadow:0,delay:30},
    normal:{scale:1,max:1.32,shadow:1536,delay:15},
    high:{scale:1.12,max:1.8,shadow:3072,delay:15}
  };
  let profile,lobbyView=false;
  function setQuality(level){
    profile=profiles[level]??profiles.normal;
    renderer.setPixelRatio(Math.min(profile.max,(window.devicePixelRatio||1)*profile.scale));
    if(sun.shadow.map){
      sun.shadow.map.dispose();
      sun.shadow.map=null;
    }
    sun.castShadow=renderer.shadowMap.enabled=profile.shadow>0;
    if(profile.shadow)sun.shadow.mapSize.set(profile.shadow,profile.shadow);
    renderer.shadowMap.needsUpdate=true;
    resize();
  }
  setQuality(localStorage.getItem('bb-quality')||'normal');
  const moonlight=new THREE.DirectionalLight(0x81b5ff,0);
  moonlight.position.set(17,24,-12);
  scene.add(moonlight);
  const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
  const materials = Object.fromEntries(Object.entries(PALETTE).map(([key, color]) => [
    key,
    new THREE.MeshStandardMaterial({ color, roughness: key === 'amber' ? 0.36 : 0.9,
      emissive: key === 'amber' ? 0xc7762c : 0x000000,
      emissiveIntensity: key === 'amber' ? 2 : 0 }),
  ]));
  // A small palette of hand-tuned texels breaks up large, flat silhouettes.
  function pattern(name,grain,amount) {
    const pixels=new Uint8Array(16*16*4);
    const hash=(a,b)=>((Math.imul(a+14,3557)^Math.imul(b+33,2579))%97)/97;
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){
      const a=grain==='horizontal'?Math.floor((x+y%3)/5):x;
      const b=grain==='vertical'?Math.floor((y+x%3)/6):y;
      const lum=255-Math.round(amount*(.75*hash(a,b)+.25*hash(x+48,y))+
        ((x===0||y===0)&&grain==='horizontal'?11:0));
      pixels.set([lum,lum,lum,255],4*(16*y+x));
    }
    const texture=new THREE.DataTexture(pixels,16,16);
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.magFilter=THREE.NearestFilter;
    texture.minFilter=THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps=true;
    texture.needsUpdate=true;
    materials[name].map=texture;
  }
  for(const name of ['plank','plankLight','plankDark','roof','roofLight'])pattern(name,'horizontal',28);
  for(const name of ['leaf','leafGold','leafLight','grass','grassLight'])pattern(name,'speckles',56);
  for(const name of ['stone','stoneLight','stoneDark','plaster'])pattern(name,'speckles',23);
  for(const name of ['bark','barkLight'])pattern(name,'vertical',37);
  const grouped = new Map();
  const makeBox = (parent, mat, x, y, z, w, h, d, ry = 0, cast = true) => {
    const mesh = new THREE.Mesh(boxGeometry, typeof mat === 'string' ? materials[mat] : mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.rotation.y = ry;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  function block(mat, x, y, z, w, h, d, ry = 0) {
    if (!grouped.has(mat)) grouped.set(mat, []);
    grouped.get(mat).push([x, y, z, w, h, d, ry]);
  }
  function finishBlocks() {
    const dummy = new THREE.Object3D();
    for (const [key, boxes] of grouped) {
      const mesh = new THREE.InstancedMesh(boxGeometry, materials[key], boxes.length);
      for (let i = 0; i < boxes.length; i++) {
        const [x, y, z, w, h, d, ry] = boxes[i];
        dummy.position.set(x, y, z);
        dummy.scale.set(w, h, d);
        dummy.rotation.set(0, ry, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.castShadow = !['grass', 'earth', 'grassLight'].includes(key);
      mesh.receiveShadow = true;
      mesh.instanceMatrix.needsUpdate = true;
      scene.add(mesh);
    }
    grouped.clear();
  }

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), materials.grass);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.12;
  ground.receiveShadow = true;
  scene.add(ground);
  const dirt = new THREE.Mesh(new THREE.CylinderGeometry(12.3, 13.3, 0.7, 12), materials.earth);
  dirt.position.y = 0.23;
  dirt.receiveShadow = true;
  scene.add(dirt);

  const plaza=buildPlaza({scene});
  // Rocks and low banks frame the arena without hiding the people.
  for (let i = 0; i < 54; i++) {
    const a = i * 2.399963;
    const r = 12.5 + (i * 13 % 11) * .35;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if(byTrail(x,z,1.5))continue;
    const s = .44 + ((i * 7) % 9) * .09;
    block(i % 3 ? 'stone' : 'stoneDark', x, s * .18, z, s * 1.3, s * .4, s * .9, a);
  }

  const houseAngles = [
    [-20,-3,Math.PI/2,1.03,0],[-17,-14,.8,.92,1],[-4,-21,.08,1.1,1],
    [11,-20,-.5,.9,0],[21,-8,-Math.PI/2,1.08,2],
    [22,8,-Math.PI/2,.94,1],[11,20,Math.PI,1.05,2],
    [-7,20,Math.PI,.9,0],[-19,14,Math.PI/2,1.0,1]
  ];
  const cottages=buildCottages({scene,houseAngles});
  const forest=buildForest({scene,houseAngles});
  const {chimneyBases}=cottages;
  const smokePositions=new Float32Array(chimneyBases.length*4*3);
  const smokeGeometry=new THREE.BufferGeometry();
  smokeGeometry.setAttribute('position',new THREE.BufferAttribute(smokePositions,3));
  const vapor=document.createElement('canvas');
  vapor.width=vapor.height=64;
  const painter=vapor.getContext('2d');
  const gradient=painter.createRadialGradient(32,32,3,32,32,32);
  gradient.addColorStop(0,'#fff');gradient.addColorStop(.45,'#ffffffa0');gradient.addColorStop(1,'#ffffff00');
  painter.fillStyle=gradient;painter.fillRect(0,0,64,64);
  const smokeMaterial=new THREE.PointsMaterial({map:new THREE.CanvasTexture(vapor),color:0xffeada,size:2.9,
    sizeAttenuation:true,transparent:true,opacity:.22,depthWrite:false});
  const smoke=new THREE.Points(smokeGeometry,smokeMaterial);
  smoke.frustumCulled=false;
  scene.add(smoke);

  function fence(x,z,angle,length=3){
    const dx=Math.sin(angle),dz=Math.cos(angle);
    for(const sign of [-1,1]){
      block('bark',x+dx*length*.5*sign,.68,z+dz*length*.5*sign,.23,1.32,.23);
      block('roofLight',x+dx*length*.5*sign,1.36,z+dz*length*.5*sign,.36,.15,.36);
    }
    block('barkLight',x,.58,z,.15,.13,length,angle);
    block('barkLight',x,1.08,z,.15,.13,length,angle);
  }
  for(let i=0;i<18;i++){
    const a=i*Math.PI/9;
    if(i%6===1||i%6===2)continue;
    const cx=Math.sin(a)*15.35,cz=Math.cos(a)*15.35;
    fence(cx,cz,a+Math.PI/2,2.7);
  }

  const hearth=buildHearth({scene});
  const radiance=buildRadiance({scene,houseAngles});
  const seasons=buildSeasons({scene,houseAngles});

  function lamp(x,z,tall=2.9) {
    block('stoneDark',x,.34,z,.64,.7,.64);
    const a=Math.atan2(x,z);
    const post=(mat,dx,y,dz,w,h,d)=>block(mat,x+dx*Math.cos(a)+dz*Math.sin(a),y,z-dx*Math.sin(a)+dz*Math.cos(a),w,h,d,a);
    post('bark',0,1.8,0,.235,3.3,.235);
    post('barkLight',0,1,0,.34,.53,.34);
    post('barkLight',0,tall+.34,0,.62,.13,.62);
    post('amber',0,tall+.72,0,.41,.63,.41);
    for(const dx of [-.23,.23])for(const dz of [-.23,.23])
      post('bark',dx,tall+.72,dz,.06,.67,.06);
    post('bark',0,tall+1.08,0,.72,.11,.72);
    post('roofLight',0,tall+1.18,0,.51,.1,.51);
    post('flowerGold',0,tall+1.28,0,.15,.14,.15);
  }
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6+.16;
    lamp(Math.sin(a)*12.1,Math.cos(a)*12.1,2.6);
  }
  const garden=buildGarden({scene,houseAngles});
  finishBlocks();

  // Seasonal details are instanced in two removable groups. The original
  // timber plaza remains legible in every preset.
  function themeBoxes(group,mat,entries){
    const mesh=new THREE.InstancedMesh(boxGeometry,mat,entries.length);
    const obj=new THREE.Object3D();
    entries.forEach(([x,y,z,w,h,d,ry=0],i)=>{
      obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(0,ry,0);
      obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
    });
    mesh.castShadow=false;mesh.receiveShadow=true;
    group.add(mesh);
  }
  const snowGroup=new THREE.Group();
  const snowMat=new THREE.MeshStandardMaterial({color:0xe9f2f1,roughness:.92});
  const frostMat=new THREE.MeshStandardMaterial({color:0xb9d9df,roughness:.8});
  const snowPatches=[],icePatches=[];
  for(let i=0;i<120;i++){
    const a=i*2.399963,r=12.1+(i*17%34)*.67;
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    snowPatches.push([x,.035,z,.55+(i%5)*.26,.09,.48+(i%3)*.26,a]);
  }
  for(let i=0;i<55;i++){
    const a=i*2.399963,r=10.9+(i*11%10)*.15;
    icePatches.push([Math.sin(a)*r,.72,Math.cos(a)*r,.16,.025,.21,a]);
  }
  themeBoxes(snowGroup,snowMat,snowPatches);
  themeBoxes(snowGroup,frostMat,icePatches);
  scene.add(snowGroup);
  const autumnGroup=new THREE.Group();
  const leafMats=[0x9e4a2d,0xdb9652,0xe0b567].map(color=>new THREE.MeshStandardMaterial({color,roughness:1}));
  for(let k=0;k<3;k++){
    const entries=[];
    for(let i=k;i<240;i+=3){
      const a=i*2.399963,r=4.2+(i*17%39)*.37;
      const x=Math.sin(a)*r,z=Math.cos(a)*r;
      entries.push([x,r<11.6?.73:.08,z,.085+(i%3)*.05,.019,.14+(i%4)*.033,a+i*.72]);
    }
    themeBoxes(autumnGroup,leafMats[k],entries);
  }
  scene.add(autumnGroup);

  // Visible glowing lanterns are inexpensive because light is supplied by a
  // few shared point lights, rather than one light for every lantern.
  const warmLights = [];
  for(const a of [0,Math.PI*2/3,Math.PI*4/3]) {
    const glow = new THREE.PointLight(0xffae54, 8, 19, 2);
    glow.position.set(Math.sin(a)*12.1,3.7,Math.cos(a)*12.1);
    scene.add(glow);
    warmLights.push(glow);
  }

  const weatherLayer=buildWeather(scene);
  let climate={}, followSpeaker=false, focusSpeaker=null, switchAt=0;
  const avatars = new Map();
  const reactions=createReactions();
  function react(kind,id) {
    if (!kind) reactions.clear();
    else reactions.trigger(kind,id,avatars,performance.now());
  }
  const captureStyle=new URLSearchParams(window.location.search).get('capture')||undefined;
  const departures=createDepartures(scene,smokeMaterial.map,captureStyle);
  const spectatorControls=createSpectatorControls();
  let spectatorOrigin=null,wasSpectator=false,endingView=false;
  let speakerIds=new Set();
  let speech=new Map();
  const emptySeats = new Map();
  const raycaster = new THREE.Raycaster();
  const tempV = new THREE.Vector3();
  const tempV2 = new THREE.Vector3();
  const pointer = new THREE.Vector2();
  let currentPlayers = [];
  let currentMe = null;
  let seatCount = 6;
  let mapName='';
  const mapStyles={
    bois:{sky:0xc5dded,horizon:0xffb566,zenith:0x216e9b,sun:0xffda98,
      colors:{}},
    neige:{sky:0xb5ccd6,horizon:0xe6edf0,zenith:0x5c91ab,sun:0xe0efff,
      colors:{earth:0x627c85,grass:0xd3e1de,grassLight:0xe9f2ef,
        leaf:0x3d6770,leafLight:0x8db6bd,leafGold:0xb5d1d2,
        bark:0x4a5c60,barkLight:0x687678,plank:0x7d8586,plankLight:0xaab4b2,
        plankDark:0x52666e,stone:0xaebec5,stoneDark:0x68808b,stoneLight:0xe2ebeb,
        plaster:0xd9e4e7,plasterDark:0xafc1c8,roof:0x657d8b,roofLight:0x91a7ad,
        flowerWhite:0xf8ffff,flowerBlue:0xb9e1ee,flowerRed:0xb8d3dc,flowerGold:0xddeaf0}},
    automne:{sky:0xd6aa85,horizon:0xffbd7e,zenith:0x695d75,sun:0xffaa64,
      colors:{earth:0x49382f,grass:0x66704a,grassLight:0xa49758,
        leaf:0x995333,leafLight:0xce8242,leafGold:0xe4b05a,
        bark:0x402c28,barkLight:0x614333,plank:0x966746,plankLight:0xc1965c,
        plankDark:0x604239,stone:0x9a806c,stoneDark:0x63534a,stoneLight:0xc9ad8f,
        plaster:0xe6bf91,plasterDark:0xba8f66,roof:0x623a31,roofLight:0x915c39,
        flowerWhite:0xf6dcb1,flowerBlue:0xe0aa6c,flowerRed:0xb15b3f,flowerGold:0xf0b84b}}
  };
  const sunDayColor=new THREE.Color(0xffda98);

  function applyMap(name){
    const next=mapStyles[name]?name:'bois';
    if(next===mapName)return;
    mapName=next;
    const theme=mapStyles[next];
    for(const [key,material] of Object.entries(materials)){
      material.color.setHex(theme.colors[key]??PALETTE[key]);
    }
    daySky.setHex(theme.sky);
    horizon.setMap(next);
    garden.setMap(next);
    plaza.setMap(next);
    seasons.setMap(next);
    forest.setMap(next);
    cottages.setMap(next);
    sunDayColor.setHex(theme.sun);
    snowGroup.visible=next==='neige';
    autumnGroup.visible=next==='automne';
    renderer.shadowMap.needsUpdate=true;
  }
  let titleView=false, stationarySky=false;
  const arrivals=createArrivals();
  const daylight=createDaylight();
  let yaw = 0, pitch = 0;
  let dread=0, dreadTarget=0;

  let cameraTarget = new THREE.Vector3(-13, 6.8, 18.4);
  let cameraLook = new THREE.Vector3(-6.2, 2.1, 0);
  const villageCamera=createVillageCamera({canvas,camera,cameraTarget,cameraLook,avatars,hit});
  let focusYaw = 0;
  const selfView=new THREE.Group();
  const selfCoat=new THREE.MeshStandardMaterial({color:0x9b684c,roughness:.86});
  makeBox(selfView,'stoneDark',0,.35,0,1.22,.7,1.16);
  makeBox(selfView,'stoneLight',0,.73,0,1.42,.14,1.34);
  makeBox(selfView,selfCoat,-.2,1.08,-.18,.27,.36,.34);
  makeBox(selfView,selfCoat,.2,1.08,-.18,.27,.36,.34);
  makeBox(selfView,'stoneDark',-.2,.92,-.34,.33,.17,.52);
  makeBox(selfView,'stoneDark',.2,.92,-.34,.33,.17,.52);
  selfView.scale.setScalar(1.12);
  selfView.visible=false;
  scene.add(selfView);

  const contact=new THREE.MeshBasicMaterial({map:smokeMaterial.map,color:0x13090e,
    transparent:true,opacity:.9,depthWrite:false});
  function makeAvatar(seat,id,appearance) {
    const root = new THREE.Group();
    const pos=seatPosition(seat,seatCount);
    root.position.copy(pos);
    root.scale.setScalar(1.23);
    root.rotation.y=Math.atan2(pos.x,pos.z);
    scene.add(root);
    const look=getLook(seat,appearance), c=[look.coat,look.skin,look.hair];
    const selectMat=new THREE.MeshStandardMaterial({color:0xf9ce80,emissive:0xffb860,emissiveIntensity:.9,transparent:true,opacity:.86});
    const selectRing=new THREE.Mesh(new THREE.TorusGeometry(.84,.048,5,28),selectMat);
    selectRing.rotation.x=-Math.PI/2;
    selectRing.position.y=.82;
    selectRing.visible=false;
    root.add(selectRing);
    const plinth=new THREE.Group();
    root.add(plinth);
    makeBox(plinth,'stoneDark',0,.35,0,1.22,.7,1.16);
    makeBox(plinth,'stoneLight',0,.69,0,1.42,.14,1.34);
    makeBox(plinth,'stone',0,.785,0,1.33,.06,1.25);
    makeBox(plinth,'plankDark',0,.865,0,1.23,.11,1.16);
    // A physical signal on each occupied seat. The glass lights up without
    // adding a point light or a shadow pass for each guest.
    const lantern=new THREE.Group();
    lantern.position.set(.49,.92,-.46);
    plinth.add(lantern);
    const glass=new THREE.MeshStandardMaterial({color:0x615846,roughness:.45});
    makeBox(lantern,'plankDark',0,.032,0,.29,.064,.29);
    makeBox(lantern,glass,0,.193,0,.208,.264,.208,0,false);
    for(const x of [-.113,.113])for(const z of [-.113,.113])
      makeBox(lantern,'bark',x,.193,z,.027,.27,.027,0,false);
    makeBox(lantern,'plankDark',0,.34,0,.296,.054,.296);
    makeBox(lantern,'barkLight',0,.39,0,.18,.05,.18);
    const hook=new THREE.Mesh(new THREE.TorusGeometry(.062,.014,4,8),materials.bark);
    hook.position.y=.45;
    lantern.add(hook);
    const character=new THREE.Group();
    root.add(character);
    const {head,shoulders,leftArm,rightArm,animate,legs}=buildCharacter({root:character,seat,colors:c,appearance});
    // Ground contact remains visible in indirect light and under the moon.
    const shadow=new THREE.Mesh(new THREE.PlaneGeometry(2.5,2.45),contact);
    shadow.position.y=.593;
    shadow.rotation.x=-Math.PI/2;
    shadow.raycast=()=>{};
    root.add(shadow);
    const crown=new THREE.Group();
    makeBox(crown,'flowerGold',0,.43,0,.72,.16,.72);
    for(const xx of [-.29,0,.29]){
      makeBox(crown,'flowerGold',xx,.64,-.27,.15,.32,.15);
      makeBox(crown,'flowerGold',xx,.82,-.27,.08,.09,.08);
    }
    makeBox(crown,'flowerBlue',0,.43,-.39,.15,.13,.055,false);
    crown.visible=false;
    head.add(crown);
    crown.position.y=.135;
    const packMask=new THREE.Group();
    const wolfMat=new THREE.MeshStandardMaterial({color:0x29343a,roughness:.83});
    const wolfEye=new THREE.MeshStandardMaterial({color:0xffb96a,emissive:0x8c4b19,emissiveIntensity:.8});
    makeBox(packMask,wolfMat,0,.10,-.35,.59,.33,.094);
    for(const xx of [-.24,.24]){
      const ear=makeBox(packMask,wolfMat,xx,.37,-.26,.18,.34,.18);
      ear.rotation.z=xx<0?-.15:.15;
      makeBox(packMask,wolfEye,xx*.5,.10,-.41,.095,.055,.025,false);
    }
    makeBox(packMask,wolfMat,0,-.10,-.41,.16,.13,.19);
    packMask.visible=false;
    head.add(packMask);
    const vampireSign=new THREE.Group();
    const blood=new THREE.MeshStandardMaterial({color:0x9b3346,emissive:0x4b0b18,emissiveIntensity:.65,roughness:.55});
    for(const xx of [-.18,.18]){
      const wing=makeBox(vampireSign,blood,xx,0,-.01,.26,.13,.06);
      wing.rotation.z=xx<0?-.36:.36;
    }
    const gem=makeBox(vampireSign,blood,0,-.015,-.07,.15,.22,.09);
    gem.rotation.z=Math.PI/4;
    vampireSign.position.set(0,1.79,-.25);
    vampireSign.visible=false;
    root.add(vampireSign);
    head.scale.setScalar(1.26);
    const speakerMaterial=new THREE.MeshBasicMaterial({color:0x8de8dc,
      transparent:true,opacity:.72,depthWrite:false});
    const speakerRing=new THREE.Mesh(new THREE.TorusGeometry(.86,.045,4,28),speakerMaterial);
    speakerRing.rotation.x=-Math.PI/2;
    speakerRing.position.y=.98;
    speakerRing.visible=false;
    root.add(speakerRing);
    const speakerBars=new THREE.Group();
    for(let i=0;i<3;i++)makeBox(speakerBars,speakerMaterial,(i-1)*.18,0,0,.105,
      i===1?.38:.22,.105,0,false);
    speakerBars.position.y=3.72;
    speakerBars.visible=false;
    root.add(speakerBars);
    const voteBeacon=new THREE.Mesh(new THREE.OctahedronGeometry(.18,0),
      new THREE.MeshBasicMaterial({color:0xffd47d,transparent:true,opacity:.9}));
    voteBeacon.position.y=3.76;
    voteBeacon.visible=false;
    root.add(voteBeacon);
    root.userData.playerId=id;
    avatars.set(id,{appearanceKey:JSON.stringify(appearance),root,plinth,head,leftArm,rightArm,animate,ring:selectRing,crown,packMask,vampireSign,
      speakerRing,speakerBars,voteBeacon,shoulders,character,legs,lantern,glass,
      seat,alive:true,gaze:0,pitch:0,looking:false});
  }

  function look(person) {
    const obj=avatars.get(person.id);
    if(!obj)return;
    obj.looking=!!person.looking;
    obj.gaze=obj.looking?person.gaze:0;
    obj.pitch=obj.looking?person.pitch:0;
  }

  function update({players=[],me=null,night=false,selected=null,hovered=null,
    weather="clear",seed="BOISBRUME",offset=0,flashes=true,publicTalk=false,spectator=false,ended=false,
    dread:publicLoss=0,lobby=false,
    map='bois',title=false,fixedSky=false,eveningSky=night,skyElapsed,playerCount=0,seatCount:givenSeatCount=0}={}) {
    applyMap(map);
    dreadTarget=publicLoss;
    if (title || lobby || ended) dread=0;
    climate={weather,seed,offset,flashes};
    followSpeaker=publicTalk;
    spectatorControls.active=!!spectator&&!ended;
    endingView=!!ended;
    if(!followSpeaker)focusSpeaker=null;
    const active=players.filter(p=>p.id!=null);
    const nextCount=THREE.MathUtils.clamp(Math.max(playerCount,givenSeatCount,
      ...players.map(p=>Number.isInteger(p.seat)?p.seat+1:0),4),4,20);
    const countChanged=nextCount!==seatCount;
    seatCount=nextCount;
    const newKey=seatCount+':'+active.filter(p=>p.alive!==false && p.id!==me).map(p=>p.seat).join(',');
    if(newKey!==shadowKey){renderer.shadowMap.needsUpdate=true;shadowKey=newKey;}
    currentPlayers=active;
    currentMe=me;

    daylight.set(eveningSky,performance.now(),{instant:title!==titleView,elapsed:skyElapsed});
    titleView=title;
    lobbyView=lobby;
    if(!lobby)villageCamera.reset();
    if(!lobby && camera.near!==.08){
      camera.near=.08;
      camera.updateProjectionMatrix();
    }
    stationarySky=fixedSky;
    const valid=new Set(active.map(p=>p.id));
    function discard(id,obj){
      const disposable=new Set();
      obj.root.traverse(m=>{
        if(!m.isMesh)return;
        if(m.geometry!==boxGeometry)m.geometry.dispose();
        if(m.material!==contact&&!Object.values(materials).includes(m.material))disposable.add(m.material);
      });
      for(const m of disposable)m.dispose();
      scene.remove(obj.root);
      avatars.delete(id);
    }
    for(const [id,obj] of avatars) if(!valid.has(id))discard(id,obj);
    for(const p of active) {
      let obj=avatars.get(p.id);
      if(!obj || obj.seat!==p.seat || obj.appearanceKey!==JSON.stringify(p.appearance)) {
        if(obj)discard(p.id,obj);
        makeAvatar(p.seat,p.id,p.appearance);
        obj=avatars.get(p.id);
      }
      obj.alive=p.alive!==false;
      if(countChanged){
        const pos=seatPosition(p.seat,seatCount);
        obj.root.position.copy(pos);
        obj.root.rotation.y=Math.atan2(pos.x,pos.z);
      }
      look(night?{id:p.id}:p);
      obj.idle=!me;
      obj.ambient=!me||p.bot;
      obj.root.visible=obj.alive&&p.id!==me;
      obj.crown.visible=Boolean(p.isCaptain);
      obj.packMask.visible=Boolean(p.packVisible);
      obj.vampireSign.visible=Boolean(p.clanVisible);
      const ready=lobby&&p.ready&&p.online;
      obj.lantern.visible=lobby;
      obj.glass.color.set(ready?0xffdf86:0x615846);
      obj.glass.emissive.set(ready?0xffb332:0x000000);
      obj.glass.emissiveIntensity=1.55;
      obj.ring.visible=obj.alive&&!lobby&&(p.id===selected||p.id===hovered);
      obj.ring.material.color.set(p.id===selected?0xf9ce80:0xb6e5d2);
      const speaking=obj.root.visible&&speakerIds.has(String(p.id));
      obj.speakerRing.visible=speaking;
      obj.speakerBars.visible=speaking;
      obj.voteBeacon.visible=obj.root.visible&&p.id===selected;
    }
    // Empty lobby seats retain a visible plinth without a selectable avatar.
    const occupied=new Set(active.map(p=>p.seat));
    for(const [seat,marker] of emptySeats)if(seat>=seatCount||occupied.has(seat)){
      scene.remove(marker);emptySeats.delete(seat);
    }
    for(let seat=0;seat<seatCount;seat++){
      if(occupied.has(seat))continue;
      let marker=emptySeats.get(seat);
      if(!marker){
        marker=new THREE.Group();
        makeBox(marker,'stoneDark',0,.36,0,1.22,.7,1.16);
        makeBox(marker,'stoneLight',0,.73,0,1.42,.14,1.34);
        makeBox(marker,'plankDark',0,.88,0,.68,.16,.52);
        marker.scale.setScalar(1.15);
        scene.add(marker);emptySeats.set(seat,marker);
      }
      marker.position.copy(seatPosition(seat,seatCount));
    }
    arrivals.sync(lobby,active,avatars,performance.now());
    departures.reconcile(active,avatars,seatCount);
    const mine=active.find(p=>p.id===me);
    if(mine){
      const pos=seatPosition(mine.seat,seatCount,seatRadius(seatCount)+1.1);
      if(spectatorControls.active){
        if(!wasSpectator||!spectatorOrigin)spectatorOrigin=pos.clone();
        cameraTarget.copy(spectatorOrigin);cameraTarget.y=2.9;
      }else cameraTarget.set(pos.x,2.71,pos.z);
      wasSpectator=spectatorControls.active;
      focusYaw=Math.atan2(-pos.x,pos.z);
      selfView.visible=mine.alive!==false&&!spectatorControls.active;
      selfView.userData.playerId=mine.id;
      selfCoat.color.set(getLook(mine.seat,mine.appearance).coat);
      const nextFov=seatCount>=14?84:seatCount>=10?78:72;
      if(camera.fov!==nextFov){camera.fov=nextFov;camera.updateProjectionMatrix();}
    } else {
      if(title){
        cameraTarget.set(-3.36,3.29,5.32);
        cameraLook.set(-2.62,3.88,-4);
        camera.position.copy(cameraTarget);
      }else if(endingView){
        cameraTarget.set(-12,6.2,15.5);
        cameraLook.set(0,2,0);
      }else frameVillage();
      wasSpectator=false;
      selfView.visible=false;
      selfView.userData.playerId=null;
      const nextFov=title?67:lobby?camera.fov:72;
      if(camera.fov!==nextFov){camera.fov=nextFov;camera.updateProjectionMatrix();}
    }
  }

  function turn(deltaYaw,deltaPitch) {
    yaw+=deltaYaw;
    pitch=THREE.MathUtils.clamp(pitch-deltaPitch,-1.43,1.14);
  }
  function speakers(ids=[]){
    speakerIds=new Set((Array.isArray(ids)?ids:[]).map(String));
    for(const [id,obj] of avatars){
      const active=obj.root.visible&&speakerIds.has(String(id));
      obj.speakerRing.visible=active;
      obj.speakerBars.visible=active;
    }
  }
  function reset(){ yaw=0; pitch=0; spectatorOrigin=null; wasSpectator=false; spectatorControls.active=false; }
  function focus(id){
    if(id===currentMe){pitch=-1.24;return;}
    const obj=avatars.get(id);
    if(!obj)return;
    const from=seatPosition((currentPlayers.find(p=>p.id===currentMe)||{seat:0}).seat,
      seatCount,seatRadius(seatCount)+1.1);
    const to=obj.root.position.clone().sub(from);
    yaw=Math.atan2(to.x,-to.z)-focusYaw;
    pitch=THREE.MathUtils.clamp(Math.atan2(2.22-2.71,Math.hypot(to.x,to.z)),-1.43,1.14);
  }
  const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
  function aimTarget(){
    if(!currentMe)return null;
    if(pitch<=-Math.PI/3)return currentMe;
    const forward=focusYaw+yaw;
    let chosen=null,best=1;
    for(const p of currentPlayers){
      if(p.id===currentMe||p.alive===false||p.awaiting)continue;
      const obj=avatars.get(p.id);
      if(!obj)continue;
      const dx=obj.root.position.x-cameraTarget.x;
      const dz=obj.root.position.z-cameraTarget.z;
      const distance=Math.hypot(dx,dz);
      const bearing=Math.atan2(dx,-dz);
      const elevation=Math.atan2(2.2-cameraTarget.y,distance);
      const horizontal=Math.max(.09,Math.min(.27,.66/distance));
      const vertical=Math.max(.14,Math.min(.42,1.45/distance));
      const score=(wrapAngle(bearing-forward)/horizontal)**2+((pitch-elevation)/vertical)**2;
      if(score<best){best=score;chosen=p.id;}
    }
    return chosen;
  }
  function frameVillage(){villageCamera.frameVillage(seatRadius(seatCount));}
  function resize(){
    const r=canvas.getBoundingClientRect();
    const w=Math.max(1,Math.floor(r.width)),h=Math.max(1,Math.floor(r.height));
    if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio())||camera.aspect!==w/h){
      renderer.setSize(w,h,false);
      camera.aspect=w/h;
      if(lobbyView)frameVillage();
      camera.updateProjectionMatrix();
    }
  }
  const headHeight=new THREE.Vector3(0,3.87,0);
  function project(id){
    const obj=avatars.get(id);
    if(!obj||!obj.alive||!obj.root.visible)return{x:0,y:0,visible:false};
    tempV.copy(obj.root.position).add(headHeight);
    if(lobbyView){
      tempV2.copy(obj.character.position).multiplyScalar(obj.root.scale.x).applyQuaternion(obj.root.quaternion);
      tempV.add(tempV2);
    }
    tempV.y+=Math.max(obj.crown.visible?.51:0,obj.voteBeacon.visible?.51:0,obj.speakerBars.visible?.79:0);
    tempV.project(camera);
    const rect=canvas.getBoundingClientRect();
    return {x:rect.left+(tempV.x*.5+.5)*rect.width,
      y:rect.top+(-tempV.y*.5+.5)*rect.height,
      visible:tempV.z>-1&&tempV.z<1&&Math.abs(tempV.x)<.98&&Math.abs(tempV.y)<.96};
  }
  function hit(x,y){
    const rect=canvas.getBoundingClientRect();
    if(!lobbyView && Math.abs(x-(rect.left+rect.width/2))<12 &&
      Math.abs(y-(rect.top+rect.height/2))<12)return aimTarget();
    pointer.set((x-rect.left)/rect.width*2-1,-(y-rect.top)/rect.height*2+1);
    raycaster.setFromCamera(pointer,camera);
    const targets=[...avatars.values()].filter(a=>a.root.visible).map(a=>a.root);
    if(selfView.visible)targets.push(selfView);
    const hits=raycaster.intersectObjects(targets,true);
    for(const h of hits) {
      let obj=h.object;
      while(obj&&!obj.userData.playerId)obj=obj.parent;
      if(obj?.userData.playerId)return obj.userData.playerId;
    }
    // Labels and first-person mouse input can land just outside voxel edges.
    let best=null,dist=50;
    for(const p of currentPlayers){
      if(p.alive===false||p.awaiting||p.id===currentMe)continue;
      const v=project(p.id);
      if(!v.visible)continue;
      const d=Math.hypot(v.x-x,v.y+47-y);
      if(d<dist){best=p.id;dist=d;}
    }
    return best;
  }
  function strike(id){
    departures.strike(id,avatars,reducedMotion?.matches);
  }

  const clock=new THREE.Clock();
  const reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const amber=new THREE.Color(0xff9856),peach=new THREE.Color(0xffc78f);
  const sunsetFog=new THREE.Color(0xed7763),sunriseFog=new THREE.Color(0xffc6ad);
  const twilightFog=new THREE.Color(0x756296);
  const horizonTint=new THREE.Color();
  const shadowDirection=new THREE.Vector3();
  let lastShadow=-Infinity;
  function positionLights(orbit,now) {
    // Use the same sky directions for diffuse light and the visible disks.
    sun.position.fromArray(orbit.sun).multiplyScalar(34);
    moonlight.position.fromArray(orbit.moon).multiplyScalar(34);
    if (!profile.shadow || sun.shadow.intensity<=0) return;
    const change=shadowDirection.distanceToSquared(sun.position);
    if (!change) return;
    // Keep the render budget bounded while the sun is moving. Force a
    // refresh on reappearance and when the light comes to rest.
    if (change>25 || now-lastShadow>=65 || orbit.sun[1]>.43399) {
      renderer.shadowMap.needsUpdate=true;
      shadowDirection.copy(sun.position);
      lastShadow=now;
    }
  }
  let lastTime=performance.now();
  function frame(){
    requestAnimationFrame(frame);
    if(document.hidden || performance.now()-lastTime < (currentMe?profile.delay:31))return;
    resize();
    const t=clock.getElapsedTime();
    const now=performance.now(), dt=Math.min(.1,(now-lastTime)/1000);
    lastTime=now;
    const motion=reducedMotion?.matches?0:1;
    const light=daylight.sample(now,!motion);
    dread+=(dreadTarget-dread)*(motion?1-Math.exp(-dt*.55):1);
    const {dark,dawn,glow,blue,lamps}=light;
    const orbit=skyBodies(light,stationarySky);
    scene.background.copy(daySky).lerp(nightSky,dark);
    scene.fog.color.copy(scene.background)
      .lerp(horizonTint.copy(sunsetFog).lerp(sunriseFog,dawn),glow*.92)
      .lerp(twilightFog,blue*.8);
    scene.fog.density=(mapName==='neige'?.021:.014)+glow*.003+blue*.002+(spectatorControls.active?.006:0);
    if(spectatorControls.active)scene.fog.color.lerp(nightSky,.18);

    scene.fog.color.lerp(twilightFog,.3*dread);
    scene.fog.density+=dread*(.009+.006*dark);
    cottages.update(lamps,dread);
    hemisphere.intensity=(1.92-dark*.82-blue*.23)*(1-.16*dread);
    hemisphere.color.setRGB(1.-dark*.72+.16*glow,.91-dark*.45-.12*glow,.83+dark*.17-.22*glow);
    hemisphere.color.r*=1-.2*dread;
    const sunlight=THREE.MathUtils.smoothstep(orbit.sun[1],0,.38);
    const moonshine=THREE.MathUtils.smoothstep(orbit.moon[1],0,.38);
    sun.intensity=3.45*sunlight*orbit.sunOpacity;
    sun.shadow.intensity=.85*THREE.MathUtils.smoothstep(orbit.sun[1],.15,.43);
    sun.color.copy(sunDayColor)
      .lerp(horizonTint.copy(amber).lerp(peach,dawn),glow);
    moonlight.intensity=moonshine*2.6*orbit.moonOpacity;
    positionLights(orbit,now);
    warmLights.forEach((l,i)=>{l.intensity=(6+lamps*35)*(1-.45*dread)*
      (1+motion*.045*Math.sin(t*7+i*2.4));});
    garden.update(t,dark,motion);

    seasons.update(t,dark,motion);

    smokeMaterial.opacity=(.52-dark*.31)*(1-dread*.88);
    for(let i=0;i<smokePositions.length/3;i++){
      const [sx,sy,sz]=chimneyBases[Math.floor(i/4)];
      const life=(motion?t*.13+i*.25:i*.25)%1;
      smokePositions[i*3]=sx+Math.sin(i*1.7+life*5)*life*.58+life*1.35;
      smokePositions[i*3+1]=sy+life*4.4;
      smokePositions[i*3+2]=sz+Math.cos(i*1.3+life*5)*life*.35;
    }
    smokeGeometry.attributes.position.needsUpdate=true;
    renderer.toneMappingExposure=1.22-dark*.07-(spectatorControls.active?.13:0);
    if(spectatorControls.active&&spectatorOrigin){
      const move=spectatorControls.vector();
      const a=focusYaw+yaw,velocity=Math.min(.1,dt)*5.3;
      spectatorOrigin.x+=(Math.sin(a)*move.forward+Math.cos(a)*move.side)*velocity;
      spectatorOrigin.z+=(-Math.cos(a)*move.forward+Math.sin(a)*move.side)*velocity;
      const radius=Math.hypot(spectatorOrigin.x,spectatorOrigin.z);
      if(radius>17.8){spectatorOrigin.x*=17.8/radius;spectatorOrigin.z*=17.8/radius;}
      spectatorOrigin.y=2.9;cameraTarget.copy(spectatorOrigin);
    }
    if(lobbyView)villageCamera.update(dt,motion);
    else camera.position.lerp(cameraTarget,motion?1-Math.exp(-dt*5):1);
    if(currentMe){
      const a=focusYaw+yaw;
      const forward=Math.cos(pitch);
      tempV2.set(Math.sin(a)*forward,Math.sin(pitch),-Math.cos(a)*forward).add(camera.position);
      camera.lookAt(tempV2);
      selfView.position.set(camera.position.x+Math.sin(a)*.08,0,
        camera.position.z-Math.cos(a)*.08);
      selfView.rotation.y=-a;
    } else {
      if(titleView){
        const swing=motion*Math.sin(t*.14);
        camera.position.x=-3.36+swing*.21;
        cameraLook.x=(camera.aspect<.85?1.37:-2.62)+swing*.12;
        cameraLook.y=camera.aspect<.85?4.21:3.88;
      }
      camera.lookAt(cameraLook);
    }
    const weather=weatherLayer.update({...climate,camera,t,dark,motion,orbit,map:mapName,
      quality:profile===profiles.eco?'eco':profile===profiles.high?'high':'normal',now:Date.now()+climate.offset});
    forest.update(t,dark,motion,weather.wind*(1-.55*dread),lobbyView,dread);
    hearth.update(t,dark,motion,weather.intensity,dread);
    radiance.update(t,dark,motion,canvas.height,lamps,weather.intensity,dread);
    // A short hold prevents heads flicking from speaker to speaker during overlap.
    if(followSpeaker && (!focusSpeaker || (!speakerIds.has(focusSpeaker) && now>switchAt))){
      focusSpeaker=[...speakerIds].find(id=>avatars.get(id)?.alive)??null;
      switchAt=now+650;
    }
    const speaker=avatars.get(focusSpeaker);
    for(const a of avatars.values()){
      const speaking=a.speakerRing.visible;
      const voice=speaking?speech.get(String(a.root.userData.playerId)):null;
      let glance=a.ambient?motion*Math.sin(t*.75+a.seat*2)*.39:-a.gaze;
      if(motion&&speaker?.alive&&speaker!==a&&!speaking&&!a.looking){
        const from=a.root.position,to=speaker.root.position;
        const angle=Math.atan2(from.x-to.x,from.z-to.z)-a.root.rotation.y;
        glance=THREE.MathUtils.clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-.93,.93);
      }
      const reaction=reactions.sample(a,now,motion);
      if(reaction?.turn&&!a.looking&&!speaking){
        const from=a.root.position,to=reactions.target.root.position;
        const angle=Math.atan2(from.x-to.x,from.z-to.z)-a.root.rotation.y;
        const toward=THREE.MathUtils.clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-1.10,1.10);
        glance+=(toward-glance)*reaction.turn;
      }
      a.animate(t,voice,motion,dt,a.head.rotation.y-glance,a.pitch-a.head.rotation.x,reaction);
      const energy=motion*Math.min(1,voice?.level??0);
      const idlePitch=motion*.023*Math.sin(t*1.55+a.seat*1.3)+energy*.052*Math.sin(t*4+a.seat)+(reaction?.pitch??0);
      poseHead(a,glance,a.pitch,dt,motion,idlePitch);
      a.ring.scale.setScalar(1+motion*Math.sin(t*3.5)*.045);
      if(speaking){
        a.speakerBars.scale.y=motion?.64+(voice?.level??0)*.75:1;
        a.speakerRing.scale.setScalar(1+motion*Math.sin(t*5+a.seat)*.09);
        a.speakerBars.position.y=3.72+motion*Math.sin(t*3+a.seat)*.05;
      }
      if(a.voteBeacon.visible){
        a.voteBeacon.rotation.y=motion*t*.9;
        a.voteBeacon.position.y=3.76+motion*Math.sin(t*3+a.seat)*.09;
      }
    }
    if(arrivals.update(now,motion))renderer.shadowMap.needsUpdate=true;
    if(departures.update(now,!motion,camera.position))renderer.shadowMap.needsUpdate=true;
    horizon.update(camera,t,light,motion,orbit,weather);
    renderer.render(scene,camera);
  }
  update();
  frame();
  return {update,turn,setQuality,focus,hit,aimTarget,project,strike,react,reset,speakers,look,pitch:()=>pitch,
    setSpeech:shapes=>{speech=shapes;},
    gaze:()=>Math.atan2(Math.sin(yaw),Math.cos(yaw))};
}
