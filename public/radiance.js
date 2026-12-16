import * as THREE from 'three';
import {windowLight} from './cottages.js';

// Local light halos share a point batch, with depth testing behind the players.
// Positions are derived from the lanterns and the actual cottage windows.
export function buildRadiance({scene,houseAngles}){
  const origins=[],sizes=[],hues=[],modes=[];
  const add=(x,y,z,size,r,g,b,mode=0)=>{
    origins.push(x,y,z);sizes.push(size);hues.push(r,g,b);modes.push(mode);
  };
  const windows=[];
  for(const [x,z,,s=1,variant=0] of houseAngles){
    windows.push(sizes.length);
    const a=Math.atan2(x,z),w=(4+variant*.35)*.34;
    const windowAt=(dx,y,d,radius)=>add(x+s*(dx*Math.cos(a)-d*Math.sin(a)),y*s,z-s*(d*Math.cos(a)+dx*Math.sin(a)),radius*s,1,.42,.09);
    windowAt(-w,2.51,2.97,3.5);
    windowAt(w,2.51,2.97,3.5);
    windowAt(0,5.18,3,2.9);
    for(const side of [-1,1])windowAt(side*(2.2+variant*.175),3.01,3.76,2.58);
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6+.16;
    add(Math.sin(a)*11.72,3.31,Math.cos(a)*11.72,3.6,1,.5,.105);
  }
  add(0,1.55,0,5.4,1,.32,.025,1);
  add(0,1.9,0,2.6,1,.62,.13,1);
  for(let i=0;i<60;i++){
    const a=i*2.3999632,r=14.4+i*7.81%11.3;
    add(Math.sin(a)*r,1+i*13%11*.22,Math.cos(a)*r,1.48,1,.79,.21,2);
  }
  for(let i=0;i<29;i++){
    const a=i*2.3999632,r=26+i*7.81%12;
    add(Math.sin(a)*r,1.18+i%4*1.4,Math.cos(a)*r,17,.23,.47,.96,3);
  }
  const geometry=new THREE.BufferGeometry();
  for(const [name,values,count] of [['position',origins,3],['hue',hues,3],['diameter',sizes,1],['mode',modes,1]])
    geometry.setAttribute(name,new THREE.Float32BufferAttribute(values,count));
  const uniforms={clock:{value:0},dark:{value:0},lamps:{value:0},height:{value:800},rain:{value:0}};
  const material=new THREE.ShaderMaterial({depthWrite:false,transparent:true,blending:THREE.AdditiveBlending,uniforms,
    vertexShader:`
      attribute float mode,diameter;
      attribute vec3 hue;
      uniform float clock,height,dark,lamps,rain;
      varying vec3 tint;
      varying float kind;
      void main(){
        vec3 pos=position;
        kind=mode;
        float strength=.31+1.05*lamps;
        if(mode==1.)strength=(.81+.09*sin(clock*9.))*(.68+dark*.32);
        if(mode==2.){
          strength=dark*(1.-rain*.88)*(.63+.37*sin(clock*2.+pos.x*3.));
          pos.x+=.53*sin(clock*.53+pos.z);
          pos.y+=.32*sin(clock*1.43+pos.x);
        }
        if(mode==3.){
          strength=.064+dark*.22;
          pos.x+=sin(clock*.13+pos.x)*2.;
          pos.y+=.42*sin(clock*.25+pos.z);
        }
        tint=hue*strength;
        vec4 eye=modelViewMatrix*vec4(pos,1.);
        gl_PointSize=clamp(.5*diameter*height*projectionMatrix[1][1]/max(.1,-eye.z),1.,720.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec3 tint;
      varying float kind;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        if(kind>2.5)d.y*=3.1;
        float r=length(d);
        float glow=pow(max(0.,1.-r),3.)*.46;
        if(kind<2.5)glow+=.6*exp(-9.*r);
        if(kind==2.)glow+=1.5*(1.-smoothstep(.055,.138,r));
        gl_FragColor=vec4(tint,glow);
      }`});
  const radiance=new THREE.Points(geometry,material);
  radiance.frustumCulled=false;radiance.renderOrder=2;scene.add(radiance);
  let previousDread;
  return {update(t,dark,motion,height,lamps,rain=0,dread=0){
    if (previousDread !== dread) {
      previousDread = dread;
      const hue = geometry.attributes.hue;
      for (let i = 0; i < windows.length; i++) {
        const light = windowLight(i, dread);
        // Only the three facade windows fade. Porch lanterns stay lit.
        for (let j = windows[i]; j < windows[i] + 3; j++) {
          const strength = (j === windows[i] + 2 ? .52 : .20) * light;
          hue.setXYZ(j, strength, .42 * strength, .09 * strength);
        }
      }
      hue.needsUpdate = true;
    }
    uniforms.clock.value=t*motion;
    uniforms.dark.value=dark;
    uniforms.lamps.value=lamps;
    uniforms.height.value=height;
    uniforms.rain.value=rain;
  }};
}
