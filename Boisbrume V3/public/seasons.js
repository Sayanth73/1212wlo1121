import * as THREE from 'three';

// Seasonal scenery stays outside the council circle and uses a handful of
// shared draw calls. The default forest map adds nothing to the scene.
export function buildSeasons({scene, houseAngles = []}) {
  const autumn = new THREE.Group();
  const winter = new THREE.Group();
  scene.add(autumn, winter);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const transform = new THREE.Object3D();
  const amber = new THREE.MeshStandardMaterial({color:0xffca77,emissive:0xffaf48,emissiveIntensity:2.3,roughness:.55});
  const copper = new THREE.MeshStandardMaterial({color:0x51332a,roughness:.9});
  const pumpkin = new THREE.MeshStandardMaterial({color:0xdc7b2d,roughness:.92});
  const foliage = new THREE.MeshStandardMaterial({color:0x8a4528,roughness:1});
  const mushroom = new THREE.MeshStandardMaterial({color:0x6ddce8,emissive:0x1786a6,emissiveIntensity:2.5,roughness:.7});
  const white = new THREE.MeshBasicMaterial({color:0xecf6ff,transparent:true,opacity:.72,depthWrite:false});
  const leafColors=[0xd95835,0xf0a13b,0xa44a4d];
  function add(group, material, boxes, castShadow=false) {
    const mesh=new THREE.InstancedMesh(box,material,boxes.length);
    for(let i=0;i<boxes.length;i++) {
      const [x,y,z,w,h,d,ry=0]=boxes[i];
      transform.position.set(x,y,z);
      transform.scale.set(w,h,d);
      transform.rotation.set(0,ry,0);
      transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
    mesh.castShadow=castShadow;mesh.receiveShadow=true;
    group.add(mesh);
    return mesh;
  }

  // The lamps form a twelve point ring immediately outside the player seats.
  // Lamps are already present in world.js, so these wires only dress them.
  const lamps=Array.from({length:12},(_,i)=>{
    const a=i*Math.PI/6+.16;
    return [Math.sin(a)*12.1,Math.cos(a)*12.1];
  });
  const cords=[],bulbs=[];
  for(let i=0;i<lamps.length;i++) {
    const [x,z]=lamps[i],[xx,zz]=lamps[(i+1)%lamps.length];
    cords.push([x,5.09,z,.095,2.54,.095,0]);
    for(let j=0;j<18;j++) {
      const p=j/18,q=(j+1)/18,mid=(p+q)*.5;
      const bend=u=>6.3-1.04*4*u*(1-u);
      const a=new THREE.Vector3(THREE.MathUtils.lerp(x,xx,p),bend(p),THREE.MathUtils.lerp(z,zz,p));
      const b=new THREE.Vector3(THREE.MathUtils.lerp(x,xx,q),bend(q),THREE.MathUtils.lerp(z,zz,q));
      const delta=b.clone().sub(a),point=a.clone().add(b).multiplyScalar(.5);
      const yaw=Math.atan2(delta.x,delta.z);
      // The fine cable is horizontal per section. The .04 rise is hidden at a distance.
      cords.push([point.x,point.y,point.z,.021,.027,delta.length(),yaw]);
      if(j%3===0) {
        const u=(j+.5)/18;
        bulbs.push([THREE.MathUtils.lerp(x,xx,u),bend(u)-.19,THREE.MathUtils.lerp(z,zz,u),.235,.32,.235,Math.PI/4]);
      }
    }
  }
  add(autumn,copper,cords);
  add(autumn,amber,bulbs);

  // Cluster harvest details close to the outer fence, away from the seat ring.
  const pumpkins=[],stems=[],crates=[],apples=[],shrooms=[];
  for(let i=0;i<22;i++) {
    const a=i*2.399963+.27,r=15.5+(i*7%8)*.51;
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    const nearHouse=houseAngles.some(([hx,hz])=>Math.hypot(hx-x,hz-z)<3.5);
    if(nearHouse)continue;
    const size=.39+(i%3)*.095;
    pumpkins.push([x,size*.49,z,size,size*.94,size,Math.PI/4]);
    stems.push([x,size+.07,z,.085,.17,.083]);
  }
  for(let i=0;i<5;i++) {
    const a=i*2.399963+1.2,r=17.5+(i%2)*2.5,x=Math.sin(a)*r,z=Math.cos(a)*r;
    if(houseAngles.some(([hx,hz])=>Math.hypot(hx-x,hz-z)<3.2))continue;
    crates.push([x,.21,z,.8,.4,.66,a]);
    for(let j=0;j<5;j++)apples.push([x+Math.sin(j*2.5)*.22,.45+(j%2)*.06,z+Math.cos(j*2.5)*.18,.12,.12,.12,j]);
  }
  for(let i=0;i<26;i++) {
    const a=i*2.399963+.62,r=14.3+(i*11%22)*.55,x=Math.sin(a)*r,z=Math.cos(a)*r;
    if(houseAngles.some(([hx,hz])=>Math.hypot(hx-x,hz-z)<2.8))continue;
    shrooms.push([x,.18,z,.20,.12,.20,Math.PI/4]);
  }
  add(autumn,pumpkin,pumpkins,true);
  add(autumn,foliage,[...stems,...crates],true);
  add(autumn,new THREE.MeshStandardMaterial({color:0xb83e34,roughness:.76}),apples);
  add(autumn,mushroom,shrooms);
  // Winter shares the fairy lights. Icicles make the seasonal change legible.
  const frost=new THREE.MeshStandardMaterial({color:0xbbe5f2,emissive:0x3d84a7,emissiveIntensity:.28,roughness:.6});
  const icicles=[];
  for(let i=0;i<lamps.length;i++) {
    const [x,z]=lamps[i];
    for(let j=0;j<4;j++)icicles.push([x+(j-1.5)*.16,3.96-(j%2)*.075,z,.075,.25+(j%3)*.1,.075]);
  }
  add(winter,frost,icicles);
  // A spare winter set uses its own parent so hiding autumn stays inexpensive.
  add(winter,copper,cords);
  const winterBulbs=add(winter,new THREE.MeshBasicMaterial({color:0xc9edff,transparent:true,opacity:.86}),bulbs);

  const leaves=[];
  const leafMesh=new THREE.InstancedMesh(box,new THREE.MeshStandardMaterial({vertexColors:false,side:THREE.DoubleSide,roughness:1}),90);
  for(let i=0;i<90;i++) {
    const a=i*2.399963,r=12.7+(i*17%18)*.71;
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    leaves.push({x,z,y:.6+(i*13%47)*.11,phase:i*3.47});
    leafMesh.setColorAt(i,new THREE.Color(leafColors[i%3]));
  }
  leafMesh.frustumCulled=false;
  autumn.add(leafMesh);
  const snow=[];
  const snowMesh=new THREE.InstancedMesh(box,white,180);
  for(let i=0;i<180;i++) {
    const a=i*2.399963,r=8+(i*13%48)*.6;
    snow.push({x:Math.sin(a)*r,z:Math.cos(a)*r,y:.7+(i*23%85)*.12,phase:i*1.73});
  }
  snowMesh.frustumCulled=false;
  winter.add(snowMesh);
  let selected='';
  function setMap(map){
    selected=map;
    autumn.visible=map==='automne';
    winter.visible=map==='neige';
  }
  function update(t,dark,motion=1){
    if(selected==='automne'){
      for(let i=0;i<leaves.length;i++){
        const p=leaves[i],k=motion?t:0;
        transform.position.set(p.x+.45*Math.sin(k*.52+p.phase),p.y+.3*Math.sin(k*.9+p.phase),p.z+.3*Math.cos(k*.59+p.phase));
        transform.rotation.set(.35*k+p.phase,k*.4+p.phase,0);
        transform.scale.set(.2,.025,.15);
        transform.updateMatrix();leafMesh.setMatrixAt(i,transform.matrix);
      }
      leafMesh.instanceMatrix.needsUpdate=true;
      amber.emissiveIntensity=1.25+dark*1.4;
    }else if(selected==='neige'){
      const k=motion?t:0;
      for(let i=0;i<snow.length;i++){
        const p=snow[i];
        transform.position.set(p.x+.31*Math.sin(k*.39+p.phase),.5+((p.y-k*(.65+i%3*.12)-.5+1000)%10.8),p.z+.2*Math.cos(k*.31+p.phase));
        transform.rotation.set(0,0,0);transform.scale.set(.065+(i%3)*.02,.065,.065);
        transform.updateMatrix();snowMesh.setMatrixAt(i,transform.matrix);
      }
      snowMesh.instanceMatrix.needsUpdate=true;
      winterBulbs.material.opacity=.66+dark*.22;
    }
  }
  setMap('bois');
  return {setMap,update};
}
