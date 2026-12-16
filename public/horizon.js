import * as THREE from 'three';

// A cyclic noise atlas keeps the cloud layers and the lunar markings stable
// as the observer turns. No lookup or image download at runtime.
function noiseAtlas(){
  const size=256, pixels=new Uint8Array(size*size);
  let seed=723;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let step=32,weight=112;step>=1;step/=2,weight*=.55){
    const n=size/step,grid=Float32Array.from({length:n*n},random);
    const sample=(x,y)=>grid[(y%n)*n+x%n];
    const ease=t=>t*t*(3-2*t);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=Math.floor(x/step),j=Math.floor(y/step),u=ease(x/step-i),v=ease(y/step-j);
      pixels[y*size+x]+=weight*((1-v)*((1-u)*sample(i,j)+u*sample(i+1,j))+v*((1-u)*sample(i,j+1)+u*sample(i+1,j+1)));
    }
  }
  const tex=new THREE.DataTexture(pixels,size,size,THREE.RedFormat);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

export function buildHorizon(scene){
  const uniforms={night:{value:0},time:{value:0},noiseMap:{value:noiseAtlas()},
    autumn:{value:0},winter:{value:0},dawn:{value:0},glow:{value:0},blue:{value:0},
    starLight:{value:0},sunOpacity:{value:0},moonOpacity:{value:0},moonLight:{value:0},sunLight:{value:0},
    weatherCover:{value:0},weatherWind:{value:.5},
    moonDir:{value:new THREE.Vector3()},sunDir:{value:new THREE.Vector3()}};
  const sky=new THREE.Mesh(new THREE.SphereGeometry(92,40,24), new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,fog:false,uniforms,
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      uniform float night,time,autumn,winter,dawn,glow,blue,moonLight,sunLight,sunOpacity,moonOpacity,weatherCover,weatherWind;
      uniform vec3 moonDir,sunDir;
      uniform sampler2D noiseMap;
      varying vec3 direction;
      float noiseAt(vec2 p){return texture2D(noiseMap,p).r;}
      void main(){
        vec3 d=normalize(direction);

        float h=smoothstep(.03,.87,d.y);
        vec3 zenith=mix(vec3(.14,.42,.73),vec3(.32,.22,.54),autumn);
        vec3 horizon=mix(vec3(1.,.88,.64),vec3(1.,.53,.31),autumn);
        vec3 day=mix(horizon,zenith,pow(h,.52));
        day=mix(day,vec3(.79,.89,.96),winter*.43);
        float sd=length(d-sunDir),md=length(d-moonDir);
        float facing=exp(-sd*1.35);
        // Copper afterglow in the west, pearly pink light before sunrise.
        vec3 rim=mix(vec3(1.,.31,.105),vec3(1.,.63,.41),dawn);
        vec3 rose=mix(vec3(.88,.235,.29),vec3(.98,.55,.61),dawn);
        vec3 violet=mix(vec3(.205,.105,.375),vec3(.33,.39,.72),dawn);
        vec3 sunset=mix(rim,rose,smoothstep(.07,.42,d.y));
        sunset=mix(sunset,violet,smoothstep(.21,.75,d.y));
        sunset+=facing*vec3(.43,.29,.065);
        vec3 midnight=mix(vec3(.12,.31,.57),vec3(.009,.034,.105),pow(h,.48));
        vec3 sky=mix(day,midnight,smoothstep(.16,.87,night));
        sky=mix(sky,sunset,glow);
        vec3 lastLight=mix(vec3(.56,.24,.4),vec3(.98,.43,.37),facing);
        sky=mix(sky,mix(lastLight,vec3(.045,.076,.26),smoothstep(.02,.56,d.y)),blue*.95);
        vec3 rays=mix(vec3(1.,.74,.33),vec3(1.,.62,.22),glow);
        sky+=sunLight*rays*(.39*exp(-sd*4.)+.7*exp(-sd*24.));
        float disc=(1.-smoothstep(.060,.064,sd))*sunOpacity;
        sky=mix(sky,vec3(1.,.99,.91),disc);
        sky+=moonLight*vec3(.35,.6,1.)*(.54*exp(-md*4.)+.55*exp(-md*14.));
        vec3 axis=normalize(cross(moonDir,vec3(0.,1.,0.)));
        vec2 moonUV=vec2(dot(d,axis),dot(d,cross(axis,moonDir)));
        float rock=noiseAt(floor(moonUV*420.)/170.+.34);
        float disk=(1.-smoothstep(.093,.096,md))*moonOpacity;
        vec3 pearl=mix(vec3(.54,.71,.95),vec3(1.,1.,.98),smoothstep(.29,.57,rock));
        sky=mix(sky,pearl+vec3(.25)*smoothstep(.084,.1,md),disk);
        vec2 plane=d.xz/(max(.04,d.y)+.09);
        vec2 p=plane*vec2(.132,.185)+vec2((.0012+.002*weatherWind)*time,.0003*time*weatherWind);
        vec2 highP=plane*vec2(.34,.29)-vec2(.0017*time*weatherWind,.0007*time);
        float density=noiseAt(p)*.68+noiseAt(p*3.23+.14)*.20+noiseAt(highP)*.12;
        float cloud=smoothstep(.474-.18*weatherCover,.60-.18*weatherCover,density)*smoothstep(.01,.19,d.y);
        vec3 warmCloud=mix(vec3(.94,.86,.79),vec3(1.,.99,.94),smoothstep(.47,.55,density));
        warmCloud=mix(warmCloud,mix(vec3(.76,.33,.4),vec3(1.,.78,.51),smoothstep(.43,.6,density)),autumn*.9);
        vec3 coldCloud=mix(vec3(.10,.17,.32),vec3(.32,.49,.81),exp(-md*4.));
        vec3 clouds=mix(warmCloud,coldCloud,smoothstep(.09,.88,night));
        clouds=mix(clouds,vec3(.10,.17,.24),weatherCover*(.75-.12*night));
        float edge=1.-smoothstep(.49,.60,density);
        vec3 cloudBase=mix(vec3(.37,.163,.37),vec3(.59,.49,.76),dawn);
        vec3 sunlit=mix(cloudBase,vec3(1.,.71+.14*dawn,.47+.2*dawn),clamp(edge*.93+facing*.55,0.,1.));
        clouds=mix(clouds,sunlit,glow);
        clouds+=blue*edge*vec3(.31,.1,.16);
        sky=mix(sky,vec3(.18,.25,.32),weatherCover*(.38-.13*night)*smoothstep(-.07,.3,d.y));
        sky=mix(sky,clouds,cloud*(.95-night*.42+.27*weatherCover)*(1.-disk*.85)*(1.-disc*.79));
        gl_FragColor=vec4(sky,1.);
      }`
  }));
  sky.renderOrder=-100;sky.frustumCulled=false;scene.add(sky);
  const points=[];
  for(let i=0;i<1100;i++){
    const a=i*2.39996323, h=.14+.85*(i+.5)/1100, r=Math.sqrt(1-h*h);
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    points.push(x*86,h*86,z*86);
  }
  const stars=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(points,3)),
    new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms,
      vertexShader:`
        uniform float starLight,time,weatherCover,weatherWind;
        uniform vec3 moonDir;
        uniform sampler2D noiseMap;
        varying float shine;
        void main(){
          vec3 d=normalize(position);
          float seed=fract(dot(position,vec3(12.9,4.73,8.19)));
          float onset=.12+.33*seed+.22*(1.-d.y);
          vec2 uv=d.xz/(d.y+.09)*vec2(.132,.185)+vec2((.0012+.002*weatherWind)*time,.0003*time*weatherWind);
          vec2 highUv=d.xz/(d.y+.09)*vec2(.34,.29)-vec2(.0017*time*weatherWind,.0007*time);
          float cloud=smoothstep(.47-.18*weatherCover,.61-.18*weatherCover,
            texture2D(noiseMap,uv).r*.88+texture2D(noiseMap,highUv).r*.12);
          shine=smoothstep(onset,onset+.31,starLight)*smoothstep(.10,.18,length(d-moonDir));
          shine*=(.84+.16*sin(time*(.8+seed)+seed*57.))*(1.-.85*cloud);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_PointSize=1.25+1.22*seed;
        }`,
      fragmentShader:`
        varying float shine;
        void main(){
          gl_FragColor=vec4(.83,.91,1.,shine*(1.-smoothstep(.15,.50,length(gl_PointCoord-.5))));
        }`
    }));
  scene.add(stars);
  // Voxel terraces span two concentric ridges. Inner slopes are lit by the sky.
  const matrix=new THREE.Object3D(),stone=new THREE.Color(),ranges=[];
  for(let layer=0;layer<2;layer++){
    const columns=layer?410:296,steps=layer?4:3;
    const cliff=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial(),columns*steps);
    for(let i=0;i<columns;i++){
      const a=2*Math.PI*i/columns+layer*.26;
      const wave=n=>Math.abs(Math.sin(a*n+layer*9.1));
      const peak=layer?3+Math.pow(wave(3),4)*12+Math.pow(wave(7),4)*12+wave(13)*3+wave(39)*2:
          1+Math.pow(wave(4),3)*7+wave(12)*4+wave(29)*1.1;
      for(let j=0;j<steps;j++){
        const r=(layer?67:49)+j*2.6+Math.cos(i*78)*.32;
        const y=Math.max(1,Math.round(peak-(steps-j-1)*(layer?3.25:2.23)+Math.sin(i*15+j)*.45)+1);
        const k=i*steps+j;
        matrix.position.set(Math.sin(a)*r,y*.5-1,Math.cos(a)*r);
        matrix.scale.set(1.31,y,3.1);matrix.rotation.y=a;matrix.updateMatrix();cliff.setMatrixAt(k,matrix.matrix);
        const snow=y>21+Math.sin(i*.89)*1.8;
        stone.setHex(snow?0xd7e2ed:layer?0x738097:0x445969);
        cliff.setColorAt(k,stone.multiplyScalar(.87+.12*Math.cos(k*8.43)));
      }
    }
    ranges.push(cliff);scene.add(cliff);
  }
  return {
    setMap(map){
      uniforms.autumn.value=Number(map==='automne');
      uniforms.winter.value=Number(map==='neige');
    },
    update(camera,t,light,motion,orbit,weatherState){
      const {dark,dawn,glow,blue,stars:starLight,moon,sun}=light;
      sky.position.copy(camera.position);stars.position.copy(camera.position);
      uniforms.time.value=motion?t:0;uniforms.night.value=dark;
      uniforms.glow.value=glow;uniforms.dawn.value=dawn;uniforms.blue.value=blue;
      uniforms.moonLight.value=moon;uniforms.sunLight.value=sun;
      uniforms.sunOpacity.value=orbit.sunOpacity;
      uniforms.moonOpacity.value=orbit.moonOpacity;
      uniforms.sunDir.value.fromArray(orbit.sun);
      uniforms.moonDir.value.fromArray(orbit.moon);
      uniforms.starLight.value=starLight;stars.visible=starLight>.1;
      uniforms.weatherCover.value=weatherState?.intensity??0;
      uniforms.weatherWind.value=weatherState?.wind??.5;
      for(const c of ranges)c.material.emissive.setRGB(.008*dark,.03*dark,.082*dark);
    }
  };
}
