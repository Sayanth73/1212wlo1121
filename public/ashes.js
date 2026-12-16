import * as THREE from 'three';

const cube=new THREE.BoxGeometry(1,1,1);
const material=new THREE.MeshStandardMaterial({roughness:1});
const cinder=new THREE.Color(0xffae50);
const smooth=THREE.MathUtils.smoothstep;

// Split the actual clothes, face and limbs in their current pose. Only character
// meshes have voxel data, so private team signs and voting markers are excluded.
export function scatterAvatar({root,plinth},parent) {
  const pieces=[];
  const origin=new THREE.Matrix4().makeRotationY(-parent.rotation.y)
    .multiply(new THREE.Matrix4().makeTranslation(-parent.position.x,0,-parent.position.z));
  root.updateWorldMatrix(true,true);
  root.traverseVisible(obj=>{
    const boxes=obj.geometry?.userData.voxels;
    if(!boxes)return;
    const matrix=origin.clone().multiply(obj.matrixWorld);
    const scale=new THREE.Vector3().setFromMatrixScale(matrix);
    const rotation=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(matrix));
    for(const [tint,x,y,z,w,h,d] of boxes){
      const nx=Math.ceil(w*scale.x/.145),ny=Math.ceil(h*scale.y/.145),nz=Math.ceil(d*scale.z/.145);
      const size=new THREE.Vector3(w/nx,h/ny,d/nz).multiply(scale);
      const color=new THREE.Color(tint);
      for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(let k=0;k<nz;k++){
        const p=new THREE.Vector3(x+w*((i+.5)/nx-.5),y+h*((j+.5)/ny-.5),z+d*((k+.5)/nz-.5)).applyMatrix4(matrix);
        const n=pieces.length;
        const phase=n*2.39996+Math.atan2(p.z,p.x);
        const start=.025+.146*Math.max(0,p.y-1)+.064*(1+Math.sin(n*42.6));
        const radius=.54+.53*(.5+.5*Math.cos(n*9.8));
        pieces.push({p,size,color,rotation,phase,radius,start});
      }
    }
  });
  if(!pieces.length)return null;
  const shards=new THREE.InstancedMesh(cube,material,pieces.length);
  shards.frustumCulled=false;
  parent.add(shards);
  const base=plinth?.clone();
  if(base){
    base.scale.copy(root.scale);
    parent.add(base);
  }
  const obj=new THREE.Object3D(),color=new THREE.Color();
  return {
    animate(age){
      if(base)base.position.y=-.52*smooth(age,.81,1.16);
      for(let i=0;i<pieces.length;i++){
        const {p,size,color:tint,rotation,phase,radius,start}=pieces[i];
        const u=smooth(age,start,start+.805);
        const arc=phase+u*4.15;
        const r=radius*Math.sin(Math.PI*u);
        obj.position.set(p.x*(1-u)+Math.cos(arc)*r,p.y+u*(1.44+.52*Math.sin(phase)),p.z*(1-u)+Math.sin(arc)*r*.78);
        obj.quaternion.copy(rotation);
        obj.rotateZ(Math.cos(phase)*6*u);
        obj.rotateX(Math.sin(phase)*5*u);
        obj.scale.copy(size).multiplyScalar((1-u)**3);
        obj.updateMatrix();
        shards.setMatrixAt(i,obj.matrix);
        const heat=smooth(u,0,.23);
        color.copy(tint).lerp(cinder,heat).multiplyScalar(1+heat*(i%5===0?3.1:-.81));
        shards.setColorAt(i,color);
      }
      shards.instanceMatrix.needsUpdate=shards.instanceColor.needsUpdate=true;
    },
    dispose(){
      if(base)parent.remove(base);
      parent.remove(shards);
      shards.dispose();
    }
  };
}
