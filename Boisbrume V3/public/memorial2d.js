import {Group,Vector3,MathUtils} from 'three';
import {pedestal} from './capture.js';
import {createRemains} from './remains.js';

// These two orthographic layers are rendered from the game model. A canvas
// client can unfold the wings without requiring a WebGL context.
export function drawMemorial2D(c,redraw){
  const [stone,wings]=['stone','wings'].map(id=>{
    const img=new Image();
    img.onload=redraw;
    img.src='./angel-'+id+'.webp';
    return img;
  });
  const smooth=MathUtils.smoothstep,axis=new Vector3();
  const body=new Group(),group=new Group();
  body.position.y=.705;
  body.scale.set(1.18,.9,.94);
  let skeleton;
  // Reuse one pose sampler for all seats. It is evaluated at absolute time.
  function bones(t){
    skeleton??=createRemains(body)(group,{});
    skeleton.animate(t);
    c.save();
    c.translate(0,.705);
    for(const part of skeleton.parts){
      if(!part.visible)continue;
      const {x,y}=part.position;
      c.save();
      c.translate(-x,-y);
      axis.set(0,1,0).applyQuaternion(part.quaternion);
      c.rotate(Math.atan2(-axis.x,axis.y));
      c.scale(part.scale.x,part.scale.y);
      c.fillStyle=c.strokeStyle='#e4d4af';
      c.lineWidth=.047;
      c.beginPath();
      if(part.name==='cranium'){
        c.arc(0,-.022,.268,0,2*Math.PI);c.fill();
        c.fillRect(-.147,.115,.294,.138);
        c.fillStyle='#17141c';
        for(const s of [-1,1]){
          c.beginPath();c.arc(s*.103,.006,.071,0,2*Math.PI);c.fill();
        }
        c.fillRect(-.02,.084,.04,.046);
      }else if(part.name==='thorax'){
        c.moveTo(0,-.54);c.lineTo(0,.30);
        c.moveTo(-.42,-.22);c.lineTo(.42,-.22);
        for(let i=0;i<5;i++){
          c.moveTo(-.257,i*.083-.166);
          c.quadraticCurveTo(0,i*.083-.08,.257,i*.083-.166);
        }
        c.stroke();
      }else if(part.name==='pelvis'){
        c.ellipse(0,0,.219,.095,0,0,2*Math.PI);c.stroke();
      }else{
        c.moveTo(0,-.18);c.lineTo(0,.18);c.stroke();
        for(const sy of [-1,1])c.fillRect(-.053,sy*.18-.032,.106,.064);
      }
      c.restore();
    }
    c.restore();
  }
  return (x,y,s,name,age,night)=>{
    c.save();c.translate(x,y);c.scale(s*.9,s*.9);
    const lift=smooth(age,1.64,3.11);
    if(age>1.34&&age<4.58){
      const opacity=smooth(age,1.34,2.23)*(1-smooth(age,3.48,4.58));
      c.save();c.globalAlpha=opacity;
      for(let i=0;i<12;i++){
        const a=age*2+i*2.4;
        const px=Math.sin(a)*(.94-lift*.49),py=-(i%6)*(.079+.4*lift);
        const smoke=c.createRadialGradient(px,py,0,px,py,1);
        smoke.addColorStop(0,'#080614dc');smoke.addColorStop(.55,'#24103790');smoke.addColorStop(1,'#59208600');
        c.fillStyle=smoke;c.fillRect(px-1,py-1,2,2);
      }
      c.restore();
    }
    if(age<4.24){
      c.save();
      c.globalAlpha=1-smooth(age,3.55,4.24);
      bones(age);
      c.restore();
    }
    if(age<1.52){
      c.globalAlpha=1-smooth(age,.6,1.52);
      for(let i=0;i<70;i++){
        const a=i*2.4+age*4,r=.11+(i%7)*.067+age*.54;
        c.fillStyle=i%3?'#e2a05b':'#ffe6b8';
        c.fillRect(Math.cos(a)*r,-.32-(i%15)*.15-age,.043,.043);
      }
      c.globalAlpha=1;
    }
    if(age>3.03){
      const rise=smooth(age,3.03,5.04);
      const open=smooth(age,3.61,5.04);
      const bottom=3.90*(1-rise);
      c.beginPath();c.rect(-1.8,-4.3,3.6,4.3);c.clip();
      c.translate(0,bottom);
      c.globalAlpha=1-.13*night;
      if(wings.naturalWidth&&open>0)c.drawImage(wings,-1.8*open,-4.3,3.6*open,4.3);
      if(stone.naturalWidth)c.drawImage(stone,-1.8,-4.3,3.6,4.3);
      if(age>=5.04){
        c.globalAlpha*=smooth(age,5.04,5.25);
        c.textAlign='center';c.textBaseline='middle';
        c.font='bold .244px Georgia,serif';c.fillStyle='#27201c';
        c.fillText(name||'',0,-1.325*pedestal.heightScale*.90,1.33);
      }
      if(age>5.20)for(const side of [-1,1]){
        const x=side*1.066*pedestal.footprint*1.18;
        const y=-(.20*pedestal.heightScale+(side<0?.37:.28)+.09)*.90;
        c.fillStyle='#ffcf6e';
        c.beginPath();c.ellipse(x,y,.045,.09,0,0,Math.PI*2);c.fill();
      }
    }
    c.restore();
  };
}
