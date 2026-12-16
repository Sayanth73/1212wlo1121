import * as THREE from 'three';
import {trails} from './trails.js';

export function forestEffects(scene) {
  // A single batch of shallow wisps confined to the distant trail openings.
  const mist = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true,
    uniforms:{amount:{value:0}, tint:{value:new THREE.Color()}},
    vertexShader:`
      varying vec2 q;
      void main(){
        q=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 q;
      uniform float amount;
      uniform vec3 tint;
      void main(){
        float edge=1.-smoothstep(.02,1.,dot(q,q));
        gl_FragColor=vec4(tint,amount*edge);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const wisps = new THREE.InstancedMesh(new THREE.PlaneGeometry(),mist,trails.length*3);
  const dummy = new THREE.Object3D();
  trails.forEach(({at,angle},i)=>{
    for(let j=0;j<3;j++){
      const [x,z]=at(23+4*j, (j-1)*1.28);
      dummy.position.set(x,.42+j*.25,z);
      dummy.rotation.set(0,angle,.045*(j-1));
      dummy.scale.set(9+j,2+j*.54,1);
      dummy.updateMatrix();
      wisps.setMatrixAt(3*i+j,dummy.matrix);
    }
  });
  scene.add(wisps);

  // One fleeting, low quadruped. No relation to players or hidden roles.
  const shade = new THREE.MeshBasicMaterial({color:0x080b13,transparent:true,depthWrite:false});
  const body = [[0,.75,1.43,.61],[.68,.98,.56,.54],[.96,.91,.42,.23],
    [.54,1.31,.16,.23],[-.92,.64,.51,.29],[-.45,.32,.19,.58],[.43,.32,.2,.6]];
  const animal = new THREE.InstancedMesh(new THREE.BoxGeometry(),shade,body.length);
  body.forEach(([x,y,w,h],i)=>{
    dummy.position.set(x,y,0);
    dummy.rotation.set(0,0,i===4?.48:0);
    dummy.scale.set(w,h,.38);
    dummy.updateMatrix();
    animal.setMatrixAt(i,dummy.matrix);
  });
  animal.visible=false;
  scene.add(animal);
  const pale=new THREE.Color(0xcee2da), blue=new THREE.Color(0x627499);
  function update(t,dark,motion,dread){
    mist.uniforms.tint.value.copy(pale).lerp(blue,dark);
    mist.uniforms.amount.value=.065+.085*dark+.17*dread;
    const pass=Math.floor((t+29)/53), u=((t+29)%53)/1.72;
    animal.visible=!!motion && dark>.54 && u<1;
    if(!animal.visible)return;
    const trail=trails[(pass*3)%trails.length];
    const [x,z]=trail.at(26, (u-.5)*9);
    animal.position.set(x,.05*Math.sin(u*26),z);
    animal.rotation.y=trail.angle;
    shade.opacity=.8*Math.sin(Math.PI*u)*THREE.MathUtils.smoothstep(dark,.54,.8);
  }
  return {update, get drawCalls(){return animal.visible ? 2 : 1;}};
}
