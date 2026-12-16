import * as THREE from 'three';
import { weatherAt, hashWeather } from './climate.js';

// Weather is decorative. Every player receives the same seed and clock, while
// local quality only changes density. No role or private action enters here.
export function buildWeather(scene) {
  // One line segment per drop. Points were barely visible at normal quality;
  // these short world-space strokes read as rain without a screen-wide veil.
  const dropCount=1800;
  const drops = new Float32Array(dropCount * 2 * 3);
  const delays = new Float32Array(dropCount * 2);
  const speeds = new Float32Array(dropCount * 2);
  const ends = new Float32Array(dropCount * 2);
  for (let i = 0; i < dropCount; i++) {
    const x=(hashWeather('rain-x', i)-.5)*28;
    const y=hashWeather('rain-y', i)*18;
    const z=(hashWeather('rain-z', i)-.5)*28;
    for(let end=0;end<2;end++){
      const index=i*2+end;
      drops[index*3]=x;
      drops[index*3+1]=y;
      drops[index*3+2]=z;
      delays[index]=hashWeather('rain-delay',i);
      speeds[index]=11+hashWeather('rain-speed',i)*8;
      ends[index]=end;
    }
  }
  const rainGeometry = new THREE.BufferGeometry();
  rainGeometry.setAttribute('position', new THREE.Float32BufferAttribute(drops, 3));
  rainGeometry.setAttribute('delay', new THREE.Float32BufferAttribute(delays, 1));
  rainGeometry.setAttribute('speed', new THREE.Float32BufferAttribute(speeds, 1));
  rainGeometry.setAttribute('end',new THREE.Float32BufferAttribute(ends,1));
  const rainUniforms = {
    clock: { value: 0 }, amount: { value: 0 }, wind: { value: .5 },
    camera: { value: new THREE.Vector3() }, seed: { value: 0 },
    tint: { value: new THREE.Color(0xa7c5e6) }
  };
  const rainMaterial = new THREE.ShaderMaterial({
    uniforms: rainUniforms, transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.NormalBlending,
    vertexShader: `
      attribute float delay,speed,end;
      uniform float clock,wind,seed;
      uniform vec3 camera;
      varying float vFade;
      void main() {
        vec3 p = position;
        float phase = mod(p.y + delay*18. + (clock+seed)*speed, 18.);
        p.y = camera.y + 11. - phase + end*(.36+.20*delay);
        p.x += camera.x + phase*wind*.22 - end*(.10+.21*wind);
        p.z += camera.z;
        vec4 v = modelViewMatrix * vec4(p,1.);
        float distanceFromEye=length(p-camera);
        float distanceFade = smoothstep(1.8,3.7,distanceFromEye) *
          (1. - smoothstep(8.,23.,distanceFromEye));
        vFade = distanceFade * (.56 + .44*delay);
        gl_Position = projectionMatrix*v;
      }`,
    fragmentShader: `
      uniform float amount;
      uniform vec3 tint;
      varying float vFade;
      void main(){
        gl_FragColor=vec4(tint,amount*vFade*.82);
      }`
  });
  const rain = new THREE.LineSegments(rainGeometry, rainMaterial);
  rain.frustumCulled = false;
  rain.renderOrder = 5;
  scene.add(rain);
  const sunlight=scene.children.find(child=>child.isDirectionalLight&&child.castShadow);
  const skylight=scene.children.find(child=>child.isHemisphereLight);
  const stormTint=new THREE.Color(0x8cacc2);
  const stormFog=new THREE.Color(0x667d8c);

  const fogLayers = [];
  const fogShader = {
    vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      uniform float clock,opacity,offset;
      varying vec2 vUv;
      void main(){
        float x=vUv.x, y=vUv.y;
        float strand=sin(x*14.+clock*.22+offset)*.06+
          sin(x*33.-clock*.31+offset*2.)*.025;
        float shape=smoothstep(.04,.35,y+strand)*
          (1.-smoothstep(.55,.98,y+strand));
        shape*=smoothstep(0.,.14,x)*(1.-smoothstep(.82,1.,x));
        gl_FragColor=vec4(.37,.52,.64,opacity*shape*.3);
      }`
  };
  for (const [x,z,width,angle] of [[-18,-14,25,.3],[21,-20,31,-.4],[-7,-28,34,.7],[12,22,25,-.6]]) {
    const material = new THREE.ShaderMaterial({
      ...fogShader, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { clock:{value:0},opacity:{value:0},offset:{value:x*.26} }
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width,7),material);
    mesh.position.set(x,3.6,z);
    mesh.rotation.y = angle;
    mesh.renderOrder = 4;
    scene.add(mesh);
    fogLayers.push(mesh);
  }

  // In high quality, integrate density through four small volumes beyond
  // the play area. Depth testing on their front faces keeps avatars clear.
  const banks=fogLayers.map(plane=>{
    const half=new THREE.Vector3(plane.geometry.parameters.width*.5,3.5,3.7);
    const material=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{halfExtent:{value:half},clock:{value:0},density:{value:0},moon:{value:new THREE.Vector3()}},
      vertexShader:`
        varying vec3 entry;
        varying vec3 localEye;
        void main(){
          entry=position;
          localEye=transpose(mat3(modelMatrix))*(cameraPosition-modelMatrix[3].xyz);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec3 entry;
        varying vec3 localEye;
        uniform vec3 halfExtent,moon;
        uniform float clock,density;
        void main(){
          vec3 dir=normalize(entry-localEye);
          vec3 farSide=(halfExtent-sign(dir)*entry)/max(abs(dir),vec3(.0001));
          float stepSize=min(min(farSide.x,farSide.y),farSide.z)/10.;
          vec3 p=entry+dir*stepSize*.5;
          float sum=0., glow=0.;
          for(int k=0;k<10;k++){
            vec3 q=p/halfExtent;
            float edge=1.-smoothstep(.53,1.,max(abs(q.x),abs(q.z)));
            float curl=.38*sin(p.x*.72+p.z*.28+clock*.31)+.23*sin(p.z*.93-clock*.16+p.x*.26);
            float h=(p.y+1.3+curl)*.55;
            float mist=exp(-h*h)*edge*(1.-smoothstep(.7,1.,abs(q.y)));
            vec2 canopy=p.xz-(p.y-4.)*moon.xz/max(.25,moon.y);
            float sunbreak=smoothstep(.78,1.8,sin(canopy.x*1.25)+sin(canopy.y*2.1+.12*clock));
            glow+=mist*sunbreak;
            sum+=mist;
            p+=dir*stepSize;
          }
          float a=1.-exp(-density*sum*stepSize*.043);
          gl_FragColor=vec4(vec3(.30,.45,.62)+vec3(.33,.39,.45)*glow/max(.1,sum),a);
        }`
    });
    const bank=new THREE.Mesh(new THREE.BoxGeometry(half.x*2,half.y*2,half.z*2),material);
    bank.position.copy(plane.position);
    bank.quaternion.copy(plane.quaternion);
    bank.renderOrder=4;
    bank.visible=false;
    scene.add(bank);
    return bank;
  });
  const beamGroups=[];
  const beamGeometry = new THREE.PlaneGeometry(2.5,17);
  for (const [x,z,lean] of [[-22,-15,.2],[17,-13,-.14],[-9,-27,.27],[22,12,-.22]]) {
    const material = new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      uniforms:{ strength:{value:0},clock:{value:0},offset:{value:lean} },
      vertexShader:fogShader.vertexShader,
      fragmentShader:`
        uniform float strength,clock,offset;
        varying vec2 vUv;
        void main(){
          float horizontal=pow(max(0.,1.-abs(vUv.x-.5)*2.),2.);
          float taper=smoothstep(0.,.32,vUv.y)*(1.-smoothstep(.8,1.,vUv.y));
          float breaks=.7+.3*sin(vUv.y*17.+offset*13.+clock*.08);
          gl_FragColor=vec4(.26,.44,.74,strength*horizontal*taper*breaks*.16);
        }`
    });
    const mesh=new THREE.Mesh(beamGeometry,material);
    mesh.position.set(x,7,z);
    mesh.rotation.z=lean;
    mesh.renderOrder=3;
    scene.add(mesh);
    beamGroups.push(mesh);
  }

  const eyesGeometry = new THREE.BufferGeometry();
  const eyePoints = [];
  for(let i=0;i<20;i++){
    const a=i*2.3999632,r=27+(i*17%10);
    const x=Math.sin(a)*r,z=Math.cos(a)*r,y=1.75+(i%4)*.32;
    eyePoints.push(x-.065,y,z,x+.065,y,z);
  }
  eyesGeometry.setAttribute('position',new THREE.Float32BufferAttribute(eyePoints,3));
  const eyesMaterial=new THREE.PointsMaterial({
    color:0xefc982,size:.065,transparent:true,opacity:0,
    sizeAttenuation:true,depthWrite:false
  });
  const eyes=new THREE.Points(eyesGeometry,eyesMaterial);
  eyes.frustumCulled=false;
  scene.add(eyes);

  const meteorGeometry = new THREE.BufferGeometry();
  meteorGeometry.setAttribute('position',new THREE.Float32BufferAttribute([
    38,62,-62, 37,62.3,-62,
    -23,67,-69, -24,67.4,-69
  ],3));
  const meteorMaterial=new THREE.LineBasicMaterial({
    color:0xe8f6ff,transparent:true,opacity:0,depthWrite:false,fog:false
  });
  const meteors=new THREE.LineSegments(meteorGeometry,meteorMaterial);
  meteors.frustumCulled=false;
  scene.add(meteors);

  let last={kind:'clear',intensity:0,wind:.5,lightning:0};
  let currentSeed='';
  let disposed=false;
  function update({camera,t=0,dark=0,motion=1,orbit,quality='normal',weather='auto',
    now=0,flashes=true,seed='BOISBRUME',map='bois'}={}) {
    if(disposed)return last;
    last=weatherAt({weather,now,seed,flashes:flashes&&!!motion});
    const premium=quality==='high',economic=quality==='eco';
    const rainAmount=last.intensity*(economic?.55:premium?1:.82);
    rain.visible=rainAmount>.015;
    rainGeometry.setDrawRange(0,(motion?(economic?500:premium?1800:1250):
      (economic?180:premium?650:420))*2);
    rainUniforms.clock.value=motion?t:0;
    rainUniforms.amount.value=rainAmount;
    rainUniforms.wind.value=last.wind;
    rainUniforms.camera.value.copy(camera?.position??new THREE.Vector3());
    if(currentSeed!==seed){rainUniforms.seed.value=hashWeather(seed,71)*11;currentSeed=seed;}
    rainUniforms.tint.value.setHex(map==='neige'?0xc5dcec:0xabc9e5);
    // World sets base lighting at the start of each frame. Attenuating that
    // light here gives an overcast day while the warm shared fire stays legible.
    const overcast=last.intensity*(1-dark*.35);
    if(sunlight){
      sunlight.intensity*=1-overcast*.7;
      sunlight.color.lerp(stormTint,overcast*.42);
    }
    if(skylight){
      skylight.intensity*=1-overcast*.25;
      skylight.color.lerp(stormTint,overcast*.18);
    }
    if(scene.fog){
      scene.fog.color.lerp(stormFog,overcast*.33);
      scene.fog.density+=overcast*.002;
    }

    for(const fog of fogLayers){
      fog.visible=!economic && !premium && dark>.12;
      fog.material.uniforms.clock.value=motion?t:0;
      fog.material.uniforms.opacity.value=dark*(premium?.62:.38)*(1-last.intensity*.42);
    }
    const moonHigh=Math.max(0,Math.min(1,((orbit?.moon?.[1]??0)-.1)*2.6));
    for(const bank of banks){
      bank.visible=premium&&dark>.12;
      if(!bank.visible)continue;
      const u=bank.material.uniforms;
      u.density.value=dark*(.87+moonHigh*.22);
      u.clock.value=motion?t:0;
      u.moon.value.fromArray(orbit?.moon??[0,1,0]).applyAxisAngle(bank.up,-bank.rotation.y);
    }
    for(const beam of beamGroups){
      beam.visible=premium && dark>.35 && moonHigh>.08 && last.intensity<.35;
      beam.material.uniforms.strength.value=moonHigh*dark*(1-last.intensity);
      beam.material.uniforms.clock.value=motion?t:0;
    }
    const rareEyes=hashWeather(seed,Math.floor(now/23000)+119)>.68;
    eyesMaterial.opacity=motion&&rareEyes&&dark>.62
      ? .29*dark*(1-last.intensity)*Math.sin(Math.PI*(now%23000)/23000) : 0;
    eyes.visible=eyesMaterial.opacity>.025 && !economic;
    const meteorSlot=Math.floor(now/37000);
    const meteorLife=(now%37000)/1000;
    const meteor=hashWeather(seed,meteorSlot+728)>.85;
    meteors.position.copy(camera?.position??new THREE.Vector3());
    meteors.material.opacity=meteor&&meteorLife<.32&&motion&&dark>.75&&last.intensity<.2
      ? (1-meteorLife/.32)*.8 : 0;
    meteors.visible=meteors.material.opacity>.05 && !economic;
    return last;
  }
  function dispose(){
    disposed=true;
    for(const object of [rain,...banks,...fogLayers,...beamGroups,eyes,meteors]){
      scene.remove(object);
      object.geometry?.dispose();
      object.material?.dispose();
    }
  }
  return {update,dispose};
}
