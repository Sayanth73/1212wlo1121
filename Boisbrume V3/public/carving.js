import * as THREE from 'three';

// Sculpture coordinates face the viewer. Convert to the seat's -Z front.
export function carving(){
  const positions=[],colors=[],joints=[],skin=[];
  const {sin,cos,PI}=Math,tau=2*PI;
  const palette=new Map();
  let joint=0;
  function vertex([x,y,z,c,ao=1,u=0,v=0,dir=0]){
    positions.push(-x,y,-z);
    if(!palette.has(c))palette.set(c,new THREE.Color(c));
    const color=palette.get(c);
    colors.push(color.r*ao,color.g*ao,color.b*ao);
    joints.push(joint);
    skin.push(u,v,dir);
  }
  function tri(a,b,c){vertex(a);vertex(b);vertex(c);}
  function quad(a,b,c,d){tri(a,b,c);tri(a,c,d);}
  function surface(cols,rows,get){
    let prev;
    for(let j=0;j<=rows;j++){
      const row=[];
      for(let i=0;i<=cols;i++){
        row.push(get(i/cols,j/rows,i,j));
        if(i&&j)quad(prev[i-1],prev[i],row[i],row[i-1]);
      }
      prev=row;
    }
  }
  function tube(path,r,color,sides=7,bind=false){
    const points=path.map(p=>new THREE.Vector3(...p));
    const tangent=new THREE.Vector3(),side=new THREE.Vector3(0,0,1),up=new THREE.Vector3();
    let prev;
    for(let j=0;j<points.length;j++){
      tangent.subVectors(points[Math.min(j+1,points.length-1)],points[Math.max(0,j-1)]).normalize();
      if(Math.abs(side.dot(tangent))>.96)side.set(1,0,0);
      up.crossVectors(tangent,side).normalize();
      side.crossVectors(up,tangent).normalize();
      const radius=Array.isArray(r)?r[j]:r,ring=[];
      for(let i=0;i<sides;i++){
        const a=tau*i/sides;
        ring.push([...points[j].clone().addScaledVector(up,sin(a)*radius)
          .addScaledVector(side,cos(a)*radius).toArray(),color,.87+.13*cos(a),bind?j/(points.length-1):0,bind?a:0,bind?2:0]);
      }
      for(let i=0;i<sides;i++){
        const k=(i+1)%sides;
        if(prev)quad(prev[i],prev[k],ring[k],ring[i]);
        if(!j||j===points.length-1)tri([...path[j],color,1,bind?j/(points.length-1):0,0,bind?3:0],ring[i],ring[k]);
      }
      prev=ring;
    }
  }
  function oval(x,y,z,rx,ry,rz,tint,n=10){
    surface(n,n<=6?3:6,(u,v)=>[x+rx*cos(u*tau)*sin(v*PI),y+ry*cos(v*PI),z+rz*sin(u*tau)*sin(v*PI),tint,1.1-.45*v]);
  }
  function finish(){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    if(joints.some(Boolean))geometry.setAttribute('wing',new THREE.Float32BufferAttribute(joints,1));
    if(skin.some(Boolean))geometry.setAttribute('seam',new THREE.Float32BufferAttribute(skin,3));
    geometry.computeVertexNormals();
    return geometry;
  }
  return {tri,quad,tube,oval,surface,finish,vertexCount:()=>positions.length/3,wing:s=>{joint=s;}};
}
