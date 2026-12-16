const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const homeAngle=-2*Math.PI/3;
const separation=points=>{
  const [a,b]=points.values();
  return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
};

export function createVillageCamera({canvas,camera,cameraTarget,cameraLook,avatars,hit}){
  const doc=canvas.ownerDocument, win=doc.defaultView;
  const bar=doc.getElementById('villageBar');
  const restore=doc.createElement('button');
  restore.id='villageOverview';
  restore.type='button';
  restore.textContent='Vue d’ensemble';
  restore.title='Revenir autour du feu (R)';
  const hint=doc.createElement('span');
  hint.id='villageCameraHint';
  hint.textContent='Glisse pour tourner · Touche un joueur pour le voir de près';
  hint.title='Flèches pour tourner, + et − pour zoomer, P pour changer de joueur';
  bar?.append(restore,hint);

  const pointers=new Map();
  let radius,focused,yaw,tilt,zoom,first=true;

  function overview(){
    yaw=tilt=0;
    zoom=1;
    focused=null;
    restore.hidden=true;
    hint.hidden=false;
  }
  function reset(){
    first=true;
    pointers.clear();
    overview();
  }
  function changed(){
    restore.hidden=false;
    hint.hidden=true;
  }
  function focus(id){
    if(!avatars.has(id)||id===focused){
      if(focused!==null)overview();
      return;
    }
    focused=id;
    yaw=tilt=0;
    zoom=1;
    changed();
  }
  function rotate(dx,dy){
    yaw+=dx;
    if(focused!==null)yaw=clamp(yaw,-1,1);
    tilt=clamp(tilt+dy,-.24,.65);
    changed();
  }
  function scale(factor){
    zoom=clamp(zoom*factor,.88,focused!==null?1.65:2.8);
    changed();
  }
  function active(){
    return !first && bar && !bar.hidden && doc.body.matches('[data-screen=lobby].inVillage') &&
      !doc.querySelector('dialog[open], #journal.open');
  }
  reset();
  restore.addEventListener('click',overview);
  win.addEventListener('blur',()=>pointers.clear());
  function down(e){
    if(!active()||e.button!==0||pointers.size>=2)return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,id:e.target.closest('.villageName')?.dataset.id});
    if(pointers.size===2)for(const p of pointers.values())p.drag=true;
  }
  function wheel(e){
    if(!active()||e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    scale(Math.exp(-e.deltaY*(e.deltaMode===0 ? .0015 : .045)));
  }
  for(const surface of [canvas,doc.getElementById('labels')].filter(Boolean)){
    surface.addEventListener('pointerdown',down);
    surface.addEventListener('wheel',wheel,{passive:false});
  }
  canvas.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId);
    if(!p||!active())return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(!p.drag&&Math.hypot(dx,dy)<6)return;
    const pinch=pointers.size===2?separation(pointers):0;
    p.drag=true;
    p.x=e.clientX;
    p.y=e.clientY;
    if(pinch)scale(separation(pointers)/pinch);
    else rotate(-dx*4/canvas.clientWidth,dy*2/canvas.clientHeight);
  });
  canvas.addEventListener('pointerup',e=>{
    const p=pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if(p&&!p.drag&&active()&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<6)
      focus(p.id??hit(e.clientX,e.clientY));
  });
  for(const type of ['pointercancel','lostpointercapture']){
    canvas.addEventListener(type,e=>pointers.delete(e.pointerId));
  }
  win.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||
      !active()||e.target.isContentEditable||e.target.closest?.('input,textarea,select,[role=slider]'))return;
    switch(e.key.toLowerCase()){
      case 'arrowleft':rotate(-.12,0);break;
      case 'arrowright':rotate(.12,0);break;
      case 'arrowup':rotate(0,.06);break;
      case 'arrowdown':rotate(0,-.06);break;
      case '+':case '=':scale(1.12);break;
      case '-':scale(1/1.12);break;
      case 'p':{
        const ids=[...avatars.keys()];
        if(!e.repeat&&ids.length>0)focus(ids[(ids.indexOf(focused)+1)%ids.length]);
        break;
      }
      case 'r':case 'home':overview();break;
      default:return;
    }
    e.preventDefault();
  });

  const look=cameraLook.clone();
  function frameVillage(seatRadius){
    radius=seatRadius;
    if(focused!==null&&!avatars.has(focused))overview();
  }
  function update(dt,motion){
    // Zoom optique pour rester à l'intérieur des maisons et au-dessus des sièges.
    const narrow=clamp((1.2-camera.aspect)/.75,0,1);
    const crowd=clamp((radius-7.35)/2.75,0,1);
    const avatar=avatars.get(focused);
    let fov;
    if(avatar){
      const {x,z}=avatar.root.position;
      look.set(x,2.27,z);
      const angle=Math.atan2(-x,-z)+yaw;
      const elevation=.18+tilt;
      const d=4.45*Math.cos(elevation);
      cameraTarget.set(x+d*Math.sin(angle),look.y+4.45*Math.sin(elevation),z+d*Math.cos(angle));
      fov=57+narrow*10;
    }else{
      const angle=homeAngle+yaw;
      const height=radius*(1.01+narrow*.74)+crowd*2.34;
      const distance=Math.min(12.8,radius*1.73);
      look.set(0,1.35-crowd*2.5,0);
      const elevation=Math.atan2(height-look.y,distance);
      const pitch=clamp(elevation+tilt,.31,1.35);
      const d=Math.min(Math.hypot(distance,height-look.y),13.15/Math.cos(pitch));
      cameraTarget.set(Math.sin(angle)*Math.cos(pitch)*d,look.y+Math.sin(pitch)*d,
        Math.cos(angle)*Math.cos(pitch)*d);
      fov=Math.max(67+crowd*10,2*Math.atan((.625+.08*crowd)/camera.aspect)*180/Math.PI);
    }
    const blend=motion&&!first?1-Math.exp(-dt*12):1;
    first=false;
    // Interpoler l’angle autour du point visé évite de traverser le feu
    // lors du passage à un visage situé du côté de la caméra.
    const eye=camera.position;
    const x=eye.x-cameraLook.x,z=eye.z-cameraLook.z;
    const dx=cameraTarget.x-look.x,dz=cameraTarget.z-look.z;
    const angle=Math.atan2(x,z),delta=Math.atan2(dx,dz)-angle;
    const azimuth=angle+Math.atan2(Math.sin(delta),Math.cos(delta))*blend;
    const distance=Math.hypot(x,z)*(1-blend)+Math.hypot(dx,dz)*blend;
    cameraLook.lerp(look,blend);
    eye.set(cameraLook.x+Math.sin(azimuth)*distance,eye.y+(cameraTarget.y-eye.y)*blend,
      cameraLook.z+Math.cos(azimuth)*distance);
    const next=2*Math.atan(Math.tan(fov*Math.PI/360)/zoom)*180/Math.PI;
    const near=Math.max(.08,Math.min(eye.length()-radius-3.5,eye.distanceTo(cameraLook)-3));
    if(Math.abs(camera.fov-next)>.001||Math.abs(camera.near-near)>.001){
      camera.fov+=(next-camera.fov)*blend;
      camera.near=near;
      camera.updateProjectionMatrix();
    }
  }
  return {frameVillage,update,reset};
}
