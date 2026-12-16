import * as THREE from 'three';
import {createAngelStone} from './angel.js';
import {createCapture,pedestal} from './capture.js';
import {createRemains,fitRemains} from './remains.js';
import {revealStone,kindle,pinions,veilOfAsh} from './emergence.js';
import {scatterAvatar} from './ashes.js';
import {createVotives,engrave} from './votives.js';

const floor=.705, height=.90*(pedestal.top+3.37);
const smooth=THREE.MathUtils.smoothstep;

// Only public life state, seat, nickname and the visible character drive this effect.
export function createDepartures(scene,vapor=null,style) {
  const graves=new Map();
  let stone,votives;
  const contact=new THREE.Mesh(new THREE.PlaneGeometry(4.3*pedestal.footprint,3.8*pedestal.footprint),
    new THREE.MeshBasicMaterial({map:vapor,color:0x140c0c,transparent:true,opacity:.86,depthWrite:false}));
  contact.position.y=.723;
  contact.rotation.x=-Math.PI/2;

  function place(group,position){
    group.position.copy(position);
    group.rotation.y=Math.atan2(position.x,position.z);
  }
  function rename(grave,name){
    if(grave.name===name)return;
    if(grave.label){
      grave.body.remove(grave.label);
      grave.label.material.map.dispose();
      grave.label.material.dispose();
    }
    grave.name=name;
    grave.label=engrave(name);
    if(grave.label)grave.body.add(grave.label);
  }
  function createGrave(id,avatar,animate) {
    stone??=createAngelStone();
    votives??=createVotives();
    const group=new THREE.Group(),body=new THREE.Group(),fire=votives.fire.clone();
    place(group,avatar.root.position);
    group.add(body);
    body.scale.set(1.23,.90,.94);
    body.position.y=floor;
    const statue=stone.clone(),wax=votives.wax.clone();
    body.add(statue,wax,fire);
    if(vapor)group.add(contact.clone());
    const scatterBones=createRemains(body);
    const grave={group,body,fire,wax};
    if(animate){
      body.visible=false;
      const mist=new THREE.Group();
      const dust=new THREE.SpriteMaterial({map:vapor,color:0xb9c6cb,transparent:true,depthWrite:false});
      if(vapor)for(let n=0;n<10;n++)mist.add(new THREE.Sprite(dust));
      group.add(mist);
      const capture=createCapture(style);
      grave.effect={started:performance.now(),bones:scatterBones(group,avatar,capture),
        veil:veilOfAsh(group,avatar.seat),plumes:pinions(group),ashes:scatterAvatar(avatar,group),
        reveal:revealStone(statue,capture),sparks:kindle(group),mist,dust};
    }
    graves.set(id,grave);
    scene.add(group);
    return grave;
  }
  function settle(grave){
    const {body,effect,group}=grave;
    if(!effect)return;
    effect.ashes?.dispose();
    effect.reveal.dispose();
    effect.bones.dispose();
    effect.veil.dispose();
    effect.sparks.dispose();
    effect.plumes.dispose();
    group.remove(effect.mist);
    if(grave.label)grave.label.material.opacity=1;
    grave.wax.scale.y=grave.fire.scale.y=1;
    grave.wax.visible=grave.fire.visible=true;
    effect.dust.dispose();
    grave.effect=null;
    body.visible=true;
    body.position.y=floor;
  }
  function reconcile(players,avatars,seatCount=players.length) {
    const dead=new Set();
    for(const person of players){
      if(person.alive!==false)continue;
      const obj=avatars.get(person.id);
      if(!obj)continue;
      dead.add(person.id);
      const grave=graves.get(person.id)??createGrave(person.id,obj,false);
      place(grave.group,obj.root.position);
      // Leave room for adjacent names and wings in a full circle.
      const width=1.23-.27*smooth(seatCount,13,20);
      if(width!==grave.body.scale.x){
        // Narrow the monument for large circles without compressing the
        // person inside. This also applies when reconnecting after a death.
        grave.body.scale.x=width;
        for(const part of grave.body.children){
          if(part.name==='cranium'||part.name==='thorax')fitRemains(grave.body,part);
        }
      }
      rename(grave,person.name);
    }
    for(const [id,grave] of graves)if(!dead.has(id)){
      settle(grave);
      rename(grave,null);
      scene.remove(grave.group);
      graves.delete(id);
    }
  }
  function strike(id,avatars,reduced=false) {
    const obj=avatars.get(id);
    if(obj&&!graves.has(id))createGrave(id,obj,!reduced);
  }
  function update(now,disabled=false,camera){
    let refreshShadows=false;
    for(const grave of graves.values()){
      const {group,body,effect,fire}=grave;
      const {x,z}=group.position;
      // A seated viewer is only 1.1 units behind the seat. Free spectators
      // can also walk through it. Always leave their own line of sight clear.
      const visible=!camera||camera.y>floor+height+.2||(camera.x-x)**2+(camera.z-z)**2>1.45**2;
      if(group.visible!==visible)refreshShadows=true;
      group.visible=visible;
      const phase=now*.009+x+z;
      fire.scale.y=disabled?1:1+.038*Math.sin(phase)+.022*Math.sin(phase*2.7);
      if(!effect)continue;
      const age=Math.max(0,(now-effect.started)/1000);
      if(disabled||age>=5.52){
        settle(grave);
        refreshShadows=true;
        continue;
      }
      if(effect.ashes){
        if(age<1.68)effect.ashes.animate(age);
        else {effect.ashes.dispose();effect.ashes=null;}
      }
      const casting=age-2.56;
      effect.bones.animate(age);
      effect.veil.animate(age);
      effect.reveal.animate(age);
      effect.sparks.animate(age);
      effect.plumes.animate(casting);
      body.visible=age>1.55;
      grave.wax.visible=age>5.04;
      grave.wax.scale.y=smooth(age,5.04,5.22);
      // Candle flames and engraving appear only once their support is solid.
      fire.visible=age>5.2;
      fire.scale.y*=smooth(age,5.20,5.40);
      if(grave.label)grave.label.material.opacity=smooth(age,5.04,5.25);
      const spread=smooth(casting,.25,2.93);
      effect.dust.opacity=(.22+.19*Math.sin(casting*3.14)**2)*Math.sin(Math.PI*spread);
      effect.mist.children.forEach((p,i)=>{
        const a=i*2.4+spread*1.65,r=.26+spread*(1.55+.43*Math.cos(i*7));
        p.position.set(Math.sin(a)*r,floor+.12+spread*(.34+.18*Math.sin(i)),Math.cos(a)*r);
        p.scale.set(1.17+spread*1.2,.52+spread*.6,1);
      });
    }
    return refreshShadows;
  }
  return {reconcile,strike,update};
}

export function createSpectatorControls(){
  let enabled=false;
  const held=new Set();
  const panel=document.createElement('div');
  panel.className='spectatorControls';panel.hidden=true;
  panel.setAttribute('aria-label','Déplacement du spectateur');
  panel.innerHTML='<span class="spectatorHelp">Observer le village · ZQSD ou WASD</span><div class="spectatorPad"><button data-dir="forward" aria-label="Avancer">↑</button><button data-dir="left" aria-label="Aller à gauche">←</button><button data-dir="back" aria-label="Reculer">↓</button><button data-dir="right" aria-label="Aller à droite">→</button></div>';
  document.body.append(panel);
  const names={w:'forward',z:'forward',ArrowUp:'forward',s:'back',ArrowDown:'back',a:'left',q:'left',ArrowLeft:'left',d:'right',ArrowRight:'right'};
  const keydown=event=>{
    if(!enabled||event.target?.closest?.('input,textarea,select,[contenteditable]'))return;
    const dir=names[event.key];if(!dir)return;
    if(event.key.startsWith('Arrow'))return;
    held.add(dir);event.preventDefault();
  };
  const keyup=event=>{const dir=names[event.key];if(dir)held.delete(dir);};
  window.addEventListener('keydown',keydown);
  window.addEventListener('keyup',keyup);
  window.addEventListener('blur',()=>held.clear());
  for(const button of panel.querySelectorAll('button')){
    button.onpointerdown=event=>{button.setPointerCapture(event.pointerId);held.add(button.dataset.dir);event.preventDefault();};
    button.onpointerup=button.onpointercancel=()=>held.delete(button.dataset.dir);
  }
  return {
    set active(value){enabled=!!value;panel.hidden=!enabled;if(!enabled)held.clear();},
    get active(){return enabled;},
    vector(){return {forward:Number(held.has('forward'))-Number(held.has('back')),side:Number(held.has('right'))-Number(held.has('left'))};}
  };
}
