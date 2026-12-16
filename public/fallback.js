import {drawMemorial2D} from './memorial2d.js';
import {getLook} from './appearance.js';
import {drawWeather2D} from './climate.js';
import {createSpectatorControls} from './departures.js';
import { skyBodies } from './orbit.js';
import { createDaylight } from './daylight.js';

function mix(a,b,t) {
  if(t<=0)return a;
  if(t>=1)return b;
  let hex='#';
  for(let i=1;i<=5;i+=2){
    const start=parseInt(a.slice(i,i+2),16),end=parseInt(b.slice(i,i+2),16);
    hex+=Math.round(start+(end-start)*t).toString(16).padStart(2,'0');
  }
  return hex;
}

// A side projection of the same circular path for both bodies. A half turn
// separates the moon from the sun, and the horizontal motion never reverses
// while either body is above the horizon.
function skyBody(turn, phase, width, height) {
  const angle = Math.PI * 2 * (turn - phase);
  const altitude = Math.cos(angle);
  return {
    x: width * (.5 + .48 * Math.sin(angle)),
    y: height * (.46 - .27 * altitude),
    visible: Math.max(0, Math.min(1, (altitude + .075) / .20)),
  };
}

// A small canvas village for machines without WebGL2. Same game and same targets.
export function createFallback(canvas){
  const c=canvas.getContext('2d');
  const daylight=createDaylight();
  const themes={
    bois:{sky1:'#397abc',sky2:'#ffe0a1',grass:'#426648',tree:'#2e5840',
      leaf:'#5f8a47',wall:'#d6bf91',roof:'#6b4436',plank1:'#b78657',plank2:'#996c47'},
    neige:{sky1:'#749bbd',sky2:'#e5eef1',grass:'#b7d3d2',tree:'#4b7880',
      leaf:'#83abb2',wall:'#ddd9cb',roof:'#6d8192',plank1:'#a3abb0',plank2:'#858f94'},
    automne:{sky1:'#775b9d',sky2:'#ffb578',grass:'#696a44',tree:'#9e5037',
      leaf:'#e6aa54',wall:'#e3bd93',roof:'#96543c',plank1:'#ba8554',plank2:'#976c4d'}
  };
  let state={}, points=new Map(),yaw=0,pitch=0,speakerIds=new Set();
  const spectatorControls=createSpectatorControls();
  const departures=new Map();
  let spectatorOrigin=null,wasSpectator=false,lastDraw=performance.now();
  let speech=new Map();
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const seatRadius=count=>Math.min(10.1,7.35+Math.max(0,count-6)*.195);
  const seatAt=(seat,count,radius=seatRadius(count))=>{
    const a=seat/count*Math.PI*2+Math.PI/count;
    return{x:Math.sin(a)*radius,z:Math.cos(a)*radius};
  };
  function geometry(){
    const players=state.players||[];
    const count=Math.min(20,Math.max(4,state.playerCount||Math.max(6,...players.map(p=>(p.seat??-1)+1))));
    const mine=players.find(p=>p.id===state.me);
    const origin=mine?(spectatorControls.active&&spectatorOrigin?spectatorOrigin:seatAt(mine.seat,count,seatRadius(count)+1.1)):null;
    const originSeat=mine?seatAt(mine.seat,count):null;
    const focusYaw=originSeat?Math.atan2(-originSeat.x,originSeat.z):0;
    return{players,count,mine,origin,focusYaw};
  }
  function targetBearing(seat,geometry){
    const target=seatAt(seat,geometry.count);
    const dx=target.x-geometry.origin.x,dz=target.z-geometry.origin.z;
    return{bearing:Math.atan2(dx,-dz),distance:Math.hypot(dx,dz)};
  }
  const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));};
  const circle=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();};
  const line=(x,y,xx,yy,width,col)=>{c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();};
  const tint=(color,amount)=>{const v=parseInt(color.slice(1),16);return `rgb(${Math.max(0,Math.min(255,(v>>16)+amount))},${Math.max(0,Math.min(255,((v>>8)&255)+amount))},${Math.max(0,Math.min(255,(v&255)+amount))})`;};
  function cottage(x,y,size,map,night,index,t,lamps,dread){
    const wall=mix(map.wall,'#947e72',night);
    rect(x-size*1.05,y-size*1.38,size*2.10,size*1.38,wall);
    rect(x-size*1.05,y-size*.24,size*2.1,size*.24,'#655a50');
    for(const side of [-1,1]) {
      rect(x+side*size*.93-size*.06,y-size*1.41,size*.12,size*1.35,'#50382d');
      line(x+side*size*.91,y-size*.45,x+side*size*.35,y-size*1.1,size*.095,'#51382c');
      const wx=x+side*size*.64;
      rect(wx-size*.21,y-size*.99,size*.42,size*.4,'#46352d');
      rect(wx-size*.16,y-size*.95,size*.32,size*.29,mix(mix('#e6bd74','#ffd37b',lamps),'#443c42',dread*.86));
      rect(wx-size*.025,y-size*.98,size*.05,size*.36,'#583f30');
      rect(wx-size*.24,y-size*.58,size*.48,size*.08,'#594031');
      rect(wx-size*.25,y-size*.49,size*.5,size*.12,map.tree);
      for(let p=0;p<3;p++)rect(wx+size*(p-1)*.11,y-size*.54,size*.07,size*.07,p%2?'#ffe5a2':'#ca7458');
    }
    rect(x-size*.23,y-size*.74,size*.46,size*.74,'#49372d');
    rect(x-size*.17,y-size*.67,size*.34,size*.67,'#73513b');
    circle(x+size*.11,y-size*.35,size*.025,'#edba65');
    for(let j=0;j<7;j++){
      const ww=size*(1.34-j*.16);
      rect(x-ww,y-size*(1.43+j*.15),ww*2,size*.17,j%2?tint(map.roof,17):map.roof);
      for(let sh=-2;sh<=2;sh++)rect(x+size*sh*.31,y-size*(1.42+j*.15),size*.025,size*.12,'#3f302c77');
    }
    rect(x-size*.13,y-size*2.41,size*.26,size*.24,'#664c3b');
    const chimneyX=x+size*.58;
    rect(chimneyX,y-size*2.26,size*.25,size*.48,'#857a6d');
    for(let p=0;p<3;p++){
      const drift=Math.sin(t*1.3+p*2+index)*size*.09;
      circle(chimneyX+drift+size*.13,y-size*(2.35+p*.13),size*(.10+p*.04),mix('#cbd3c7','#b8cbd5',night)+'ac');
    }
  }
  function grove(x,y,size,map,night,seed,t){
    const bark=mix('#523e31','#1b3040',night);
    rect(x-size*.11,y-size*.93,size*.22,size*.93,bark);
    for(let b=0;b<3;b++){
      const spread=(b-1)*size*.52;
      line(x,y-size*.60,x+spread,y-size*(1.28+(b%2)*.16),size*.12,bark);
    }
    for(let i=0;i<8;i++){
      const ox=Math.sin(seed*3+i*2.38)*size*.57;
      const oy=Math.cos(seed+i*2.2)*size*.28;
      rect(x+ox-size*.36,y-size*1.6+oy,size*.72,size*.43,
        mix(i%3?map.tree:map.leaf,i%3?'#193b53':'#28536a',night));
      for(let n=0;n<3;n++){
        const xx=x+ox+Math.sin(seed+i+n*3)*size*.25,yy=y-size*1.6+oy+size*.04*n;
        rect(xx,yy,size*.13,size*.095,mix(map.leaf,'#3d6882',night));
      }
    }
    if(night&&seed%3===0)for(let i=0;i<3;i++){
      const blink=.5+.5*Math.sin(t*2+i+seed);
      circle(x+Math.sin(i*5+seed)*size*.65,y-size*.6-i*size*.21,size*.035,
        `rgba(255,211,128,${night*(.36+blink*.54)})`);
    }
  }
  const drawDeathAngel=drawMemorial2D(c,draw);
  function draw(){
    const now=performance.now(),dt=Math.min(.1,(now-lastDraw)/1000);lastDraw=now;
    if(spectatorControls.active&&spectatorOrigin){
      const move=spectatorControls.vector();
      const {focusYaw}=geometry(),a=focusYaw+yaw,speed=5.3*dt;
      spectatorOrigin.x+=(Math.sin(a)*move.forward+Math.cos(a)*move.side)*speed;
      spectatorOrigin.z+=(-Math.cos(a)*move.forward+Math.sin(a)*move.side)*speed;
      const radius=Math.hypot(spectatorOrigin.x,spectatorOrigin.z);
      if(radius>17.8){spectatorOrigin.x*=17.8/radius;spectatorOrigin.z*=17.8/radius;}
    }
    const {players=[],me,selected,hovered}=state;
    const {dark:night,glow,blue,dawn,stars,sun,moon,lamps,turn}=daylight.sample(performance.now(),reduced?.matches);
    const map=themes[state.map]||themes.bois;
    const geometryState=geometry();
    const {count,mine}=geometryState;
    const W=innerWidth,H=innerHeight,t=performance.now()/1000;
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
    const bg=c.createLinearGradient(0,0,0,H*.62);
    bg.addColorStop(0,mix(mix(mix(map.sky1,'#071b3e',night),mix('#432963','#666db2',dawn),glow),'#1b2450',blue));
    bg.addColorStop(.48,mix(mix(mix(map.sky2,'#273c69',night),mix('#ff7759','#ffb3a8',dawn),glow),'#824263',blue));
    bg.addColorStop(1,mix(mix(map.sky2,'#466795',night),'#ffe4a7',glow));
    rect(0,0,W,H,bg);
    const size=Math.min(W/700,H/580)*60;
    const cx=me?W*.5:W*.65,cy=H*.61;
    const sunBody=skyBody(state.fixedSky?0:turn,0,W,H);
    const moonBody=skyBody(state.fixedSky ? .5 : turn,.5,W,H);
    if(state.fixedSky){
      const {sunOpacity,moonOpacity}=skyBodies({turn,dark:night},true);
      sunBody.visible=sunOpacity;
      moonBody.visible=moonOpacity;
    }
    c.save();
    if(stars>0)for(let i=0;i<78;i++){
      const sx=(i*67.211%100)/100*W,sy=(i*37.417%41)/100*H;
      const shine=.46+.35*Math.sin(t*1.3+i*13);
      // A star behind the disk must disappear completely, even while the
      // moon is fading at the horizon.
      const moonDistance=Math.hypot(sx-moonBody.x,sy-moonBody.y);
      if(moonBody.visible && moonDistance < size*.76)continue;
      rect(sx,sy,i%13?1:2,i%13?1:2,`rgba(216,236,255,${shine*stars})`);
    }
    if(moonBody.visible>0){
      const mx=moonBody.x,my=moonBody.y;
      c.globalAlpha=moonBody.visible * (.24 + .76 * moon);
      const halo=c.createRadialGradient(mx,my,0,mx,my,size*2.25);
      halo.addColorStop(0,'#e3ebf64d');halo.addColorStop(1,'#668ccd00');rect(0,0,W,H*.54,halo);
      c.globalAlpha=moonBody.visible;
      circle(mx,my,size*.61,'#e6eff9');circle(mx-size*.12,my+size*.10,size*.12,'#bed1e9');
    }
    if(sunBody.visible>0){
      c.globalAlpha=sunBody.visible * (.23 + .77 * sun);
      const halo=c.createRadialGradient(sunBody.x,sunBody.y,0,sunBody.x,sunBody.y,size*1.65);
      halo.addColorStop(0,'#ffedb384');halo.addColorStop(1,'#ffbd5c00');
      rect(0,0,W,H*.54,halo);
      c.globalAlpha=sunBody.visible;
      circle(sunBody.x,sunBody.y,size*.54,'#fff1bd');
    }
    c.globalAlpha=1-.87*night;
    for(let i=0;i<8;i++){
      const x=(i*129.5%W),y=H*.075+(i%3)*size*.29;
      for(let n=0;n<4;n++)rect(x+n*size*.54,y+(n%2)*size*.11,size*.7,size*.14,mix('#edf4ed','#ffb888',glow)+'91');
    }
    c.restore();
    for(let n=0;n<78;n++){
      const x=n*W/77,ht=(.09+.14*Math.sin(n*.27)**2+.2*Math.sin(n*.069)**4)*H;
      rect(x,H*.55-ht,W/77+1,ht,mix(state.map==='automne'?'#8b7288':'#7791a3','#244265',night));
      if(n%3===0)rect(x,H*.55-ht,W/77+2,Math.max(2,size*.04),mix(state.map==='neige'?'#f5f9ee':'#b5c9ce','#9bb9d2',night));
    }
    rect(0,H*.54,W,H*.46,mix(map.grass,'#153143',night));
    // Clip the timber floor to a true oval so background houses stay visible.
    c.save();c.beginPath();c.ellipse(cx,cy,W*.53,H*.265,0,0,Math.PI*2);c.clip();
    rect(cx-W*.54,cy-H*.27,W*1.08,H*.54,mix(map.plank2,'#493c38',night));
    for(let i=0;i<31;i++){
      const yy=cy-H*.265+i*H*.53/31;
      rect(cx-W*.54,yy,W*1.08,H*.53/31*.86,
        mix(i%3?map.plank1:map.plank2,i%3?'#5a4842':'#4c413e',night));
      for(let j=0;j<13;j++){
        const xx=cx-W*.55+(j+(i%3)*.35)*W*1.1/13;
        rect(xx,yy,W*.003,H*.53/31,'#302a2c4d');
        if(j%3===0)rect(xx+W*.01,yy+H*.006,Math.max(1,size*.018),Math.max(1,size*.018),'#342f2a55');
      }
    }
    c.restore();
    c.strokeStyle=mix('#b3a18a','#9c8f81',night);c.lineWidth=Math.max(4,size*.16);
    c.beginPath();c.ellipse(cx,cy,W*.525,H*.263,0,0,Math.PI*2);c.stroke();
    c.strokeStyle=mix('#817060','#6d5e55',night);c.lineWidth=Math.max(2,size*.11);
    c.beginPath();c.ellipse(cx,cy,W*.17,H*.083,0,0,Math.PI*2);c.stroke();
    for(let n=0;n<24;n++)grove((n+.24)*W/23,H*.59,size*(.48+(n%4)*.07),map,night,n,t);
    const dread=Math.max(0,Math.min(1,state.dread||0));
    for(let n=0;n<5;n++)cottage((n+.48)*W/5,H*.58,size*(.70+(n%2)*.17),map,night,n,t,lamps,dread);
    if(dread){
      // Keep the fire, people and voting cues in front of the mist.
      const fog=c.createLinearGradient(0,H*.2,0,H*.75);
      const hue=mix('#c4c8cb','#71839f',night);
      fog.addColorStop(0,hue+'00');
      fog.addColorStop(.61,hue+'93');
      fog.addColorStop(1,hue+'00');
      c.save();
      c.globalAlpha=dread;
      rect(0,H*.2,W,H*.55,fog);
      c.restore();
    }
    if(state.map==='neige')for(let i=0;i<55;i++){
      const a=i*2.399963,r=.2+(i*17%47)/50;
      rect(cx+Math.sin(a)*W*.52*r,cy+Math.cos(a)*H*.27*r,size*.11,size*.04,'#ecf5f6');
    }
    if(state.map==='automne')for(let i=0;i<80;i++){
      const a=i*2.399963,r=.2+(i*17%47)/50;
      rect(cx+Math.sin(a)*W*.52*r,cy+Math.cos(a)*H*.27*r,size*.08,size*.04,i%2?'#b9633c':'#dfaf5d');
    }
    const fireGlow=c.createRadialGradient(cx,cy-10,3,cx,cy-10,size*3);
    fireGlow.addColorStop(0,'#ffc56880');fireGlow.addColorStop(1,'#f89c3000');
    rect(cx-size*3,cy-size*3,size*6,size*6,fireGlow);
    for(let i=0;i<10;i++){
      const a=i*2.399963;
      rect(cx+Math.sin(a)*size*.22-size*.085,cy+Math.cos(a)*size*.13+size*.16,
        size*.17,size*.10,i%2?'#655c52':'#a2957a');
    }
    line(cx-size*.26,cy+size*.22,cx+size*.27,cy+size*.08,size*.17,'#4d3225');
    line(cx+size*.26,cy+size*.22,cx-size*.23,cy+size*.07,size*.17,'#765039');
    for(let i=0;i<5;i++){
      const h=size*(.19+.19*Math.abs(Math.sin(t*4+i*2)));
      rect(cx+(i-2)*size*.087,cy+size*.09-h,size*.13,h,i%2?'#ffae46':'#fff0a7');
    }
    for(let i=0;i<10;i++){
      const life=(t*.55+i*.137)%1;
      rect(cx+Math.sin(i*9+t)*size*.25,cy-size*life*.9,size*.03,size*.03,
        `rgba(255,207,120,${1-life})`);
    }
    points.clear();
    const lookingAtFeet=Boolean(mine?.alive!==false&&mine)&&pitch<=-Math.PI/3;
    if(lookingAtFeet){
      rect(0,0,W,H,mix(map.plank1,'#554b49',night));
      const cell=Math.max(16,Math.round(W/30));
      for(let row=0;row<=H/cell;row++)for(let col=0;col<=W/cell+1;col++){
        if((row*7+col*13)%4===0)rect(col*cell+(row%2)*cell*.4,row*cell,
          cell*.94,cell*.92,mix(map.plank2,'#655752',night));
      }
    }
    const occupied=new Set(players.filter(p=>p.id!=null).map(p=>p.seat));
    const place=(seat)=>{
      if(!mine){
        const angle=seat/count*Math.PI*2+Math.PI/count+.28;
        return{x:cx+Math.sin(angle)*W*.39,y:cy+Math.cos(angle)*H*.25,
          s:Math.min(size*.82,Math.max(12,W/(count*.9)))};
      }
      const {bearing,distance}=targetBearing(seat,geometryState);
      const offset=wrap(bearing-geometryState.focusYaw-yaw);
      const maxAngle=1.24;
      if(Math.abs(offset)>maxAngle)return null;
      const s=Math.max(Math.max(13,W*.022),Math.min(Math.min(70,Math.max(33,W*.075)),W*.55/distance));
      return{x:W*.5+Math.tan(offset)/Math.tan(maxAngle)*W*.5,
        y:H*.5+s*1.28+pitch*H*.58,s};
    };
    for(let seat=0;seat<count;seat++){
      if(lookingAtFeet)break;
      if(occupied.has(seat))continue;
      const placeInfo=place(seat);
      if(!placeInfo)continue;
      const {x,y,s}=placeInfo;
      rect(x-s*.73,y,s*1.46,s*.19,mix('#a0a097','#7b8083',night));
      rect(x-s*.29,y-s*.27,s*.58,s*.25,mix('#7e827e','#4d5c62',night));
    }
    if(!lookingAtFeet)for(const player of players){
      if(player.alive!==false)continue;
      if(mine&&targetBearing(player.seat,geometryState).distance<1.45)continue;
      const placeInfo=place(player.seat);if(!placeInfo)continue;
      const {x,y,s}=placeInfo;
      const departedAt=departures.get(player.id);
      const deathAge=departedAt==null||reduced?.matches?99:(performance.now()-departedAt)/1000;
      drawDeathAngel(x,y,s,player.name,deathAge,night);
    }
    const people=(lookingAtFeet?[]:players.filter(p=>p.id!=null&&p.id!==me&&p.alive!==false)).map(p=>{
      const placeInfo=place(p.seat);
      return placeInfo?{p,...placeInfo}:null;
    }).filter(Boolean).sort((a,b)=>a.s-b.s);
    people.forEach(({p,x,y,s})=>{
      const seat=p.seat,{coat,hair,skin,style,accessory,scarf,build=0}=getLook(seat,p.appearance);
      const talking=speakerIds.has(String(p.id));
      rect(x-s*.8,y,s*1.6,s*.18,selected===p.id||hovered===p.id?'#ffcc60':'#938b76');
      if(state.lobby){
        rect(x+s*.41,y-s*.48,s*.31,s*.48,'#38291f');
        rect(x+s*.46,y-s*.40,s*.21,s*.32,p.ready&&p.online?'#ffe39a':'#726356');
        rect(x+s*.38,y-s*.48,s*.37,s*.07,'#65412a');
        rect(x+s*.51,y-s*.54,s*.11,s*.06,'#855331');
      }
      const shoulders=s*[1,.84,1.10,1.17][build];
      const waist=s*[1,.84,1.15,.96][build];
      const motion=!reduced?.matches;
      const beat=motion?Math.sin(t*2.3+seat*4):0;
      rect(x-waist*.37,y-s*.41,waist*.74,s*.45,'#433a34');
      for(const side of [-1,1]){
        rect(x+side*waist*.19-waist*.16,y-s*.48,waist*.32,s*.47,'#483b36');
        rect(x+side*waist*.19-waist*.17,y-s*.12,waist*.34,s*.18,'#292829');
      }
      rect(x-waist*.59,y-s*1.55,waist*1.18,s*1.02,tint(coat,-25));
      rect(x-waist*.48,y-s*1.62,waist*.96,s*.93,coat);
      rect(x-shoulders*.59,y-s*1.60,shoulders*1.18,s*.15,tint(coat,25));
      rect(x-waist*.5,y-s*.76,waist,s*.12,'#473124');
      rect(x-s*.06,y-s*.8,s*.13,s*.18,'#c9a16c');
      for(const side of [-1,1]){
        const arm=x+side*(shoulders*.56+s*.13);
        const gesture=talking&&motion&&side===(seat%2?1:-1);
        const lift=s*(.018*beat+(gesture?.10+.065*Math.sin(t*5+seat):0));
        rect(arm-s*.12,y-s*1.48,s*.23,s*.77-lift,coat);
        rect(arm-s*.12,y-s*.77-lift,s*.23,s*.17,tint(coat,26));
        rect(arm-s*.1,y-s*.61-lift,s*.2,s*.16,skin);
      }
      rect(x-s*.31,y-s*1.57,s*.62,s*.26,tint(coat,32));
      rect(x-s*.12,y-s*1.55,s*.24,s*.28,'#e4cba5');
      rect(x-s*.065,y-s*1.42,s*.13,s*.12,'#c7a06c');
      if(seat%3===0)for(const side of [-1,1])rect(x+side*s*.33-s*.08,y-s*1.38,s*.16,s*.07,'#b8935d');
      rect(x-shoulders*.5,y-s*1.57,shoulders,s*.11,scarf);
      // The characters face the viewer, so their right is screen left.
      const horizontal=p.looking?-Math.max(-1,Math.min(1,(p.gaze||0)/1.1)):0;
      const vertical=p.looking?-Math.max(-1,Math.min(1,(p.pitch||0)/.75)):0;
      c.save();
      const neck=y-s*1.54;
      c.translate(x+s*.078*horizontal,neck+s*(.035*vertical+.012*beat));
      c.scale([1,.92,1.08,.97][build],[1,1.05,.94,1][build]);
      c.translate(-x,-neck);
      rect(x-s*.49,y-s*2.5,s*.98,s*.96,skin);
      rect(x-s*.49,y-s*2.5,s*.98,s*.13,tint(skin,12));
      // Voxel hairstyles follow the same palette and seven silhouette families.
      rect(x-s*.55,y-s*2.72,s*1.1,s*.24,hair);
      if(style===0||style===6){
        for(let i=0;i<4;i++)rect(x-s*.53+i*s*.27,y-s*2.55+(i%2)*s*.04,s*.29,s*.13,hair);
      }else if(style===1||style===3){
        rect(x-s*.52,y-s*2.57,s*.58,s*.18,hair);
        rect(x+s*.26,y-s*2.66,s*.30,s*.37,hair);
      }else if(style===2){
        rect(x-s*.56,y-s*2.62,s*.31,s*.43,hair);
        rect(x+s*.35,y-s*2.56,s*.20,s*.29,hair);
      }else{
        rect(x-s*.53,y-s*2.57,s*.24,s*.20,hair);
        rect(x+s*.36,y-s*2.57,s*.18,s*.24,hair);
      }
      c.save();
      c.translate(s*.075*horizontal,s*.055*vertical);
      for(const side of [-1,1]){
        const xx=x+side*s*.23;
        const pupil=xx+s*.068*horizontal,eyeY=y+s*.035*vertical;
        rect(xx-s*.125,y-s*2.18,s*.25,s*.15,'#fff3df');
        rect(pupil-s*.045,eyeY-s*2.155,s*.09,s*.10,'#2e3030');
        rect(pupil-s*.02,eyeY-s*2.15,s*.024,s*.04,'#fff');
        rect(xx-s*.13,y-s*2.29,s*.26,s*.055,hair);
      }
      rect(x-s*.075,y-s*2.01,s*.15,s*.16,tint(skin,-26));
      const voice=talking&&!reduced?.matches?speech.get(String(p.id)):null;
      const open=voice?.level??0, spread=voice?.spread??.5;
      const width=s*(.30+open*(spread*.20-.11)), height=s*(.035+open*(.17-.07*spread));
      const top=y-s*1.79;
      rect(x-width*.35,top,width*.7,height,'#542630');
      for(const side of [-1,1])
        rect(x+side*width*.42-width*.08,top-s*.02+open*s*.047,width*.16,height*.72,'#542630');
      if(open>.38){
        rect(x-width*.29,top+s*.01,width*.58,height*.21,'#ffe8cf');
        rect(x-width*.23,top+height*.67,width*.46,height*.22,'#d36263');
      }
      for(const side of [-1,1])rect(x+side*s*.30-s*.035,y-s*1.9,s*.07,s*.045,'#ce7e6c');
      c.restore();
      if(accessory===1){
        rect(x-s*.61,y-s*2.82,s*1.22,s*.23,'#503124');
        rect(x-s*.43,y-s*2.99,s*.86,s*.19,'#644432');
        rect(x-s*.62,y-s*2.66,s*1.24,s*.08,coat);
      }else if(accessory===2){
        rect(x-s*.55,y-s*2.76,s*1.1,s*.13,'#503124');
        rect(x+s*.2,y-s*2.83,s*.19,s*.16,'#d9af5b');
      }else if(accessory===3){
        rect(x-s*.55,y-s*2.71,s*1.1,s*.14,'#b9a783');
        rect(x-s*.55,y-s*2.65,s*.12,s*.49,'#b9a783');
      }
      if(p.isCaptain){
        rect(x-s*.55,y-s*2.87,s*1.1,s*.19,'#f1c865');
        for(const dx of [-.42,-.06,.3])rect(x+s*dx,y-s*3.09,s*.18,s*.23,'#f1c865');
      }
      if(p.packVisible){
        rect(x-s*.47,y-s*2.43,s*.94,s*.43,'#28343d');
        for(const dx of [-.38,.22]){
          rect(x+s*dx,y-s*2.64,s*.18,s*.29,'#28343d');
          rect(x+s*(dx+.05+.045*horizontal),y-s*(2.25-.055*vertical),s*.09,s*.08,'#ffbd69');
        }
        rect(x-s*.11,y-s*2.06,s*.22,s*.14,'#28343d');
      }
      c.restore();
      if(p.clanVisible){
        rect(x-s*.33,y-s*1.16,s*.21,s*.11,'#9b3346');
        rect(x+s*.12,y-s*1.16,s*.21,s*.11,'#9b3346');
        rect(x-s*.09,y-s*1.23,s*.18,s*.25,'#c44758');
      }
      if(talking){
        rect(x+s*.65,y-s*2.33,s*.11,s*.24,'#8de8dc');
        rect(x+s*.81,y-s*2.51,s*.11,s*.42,'#8de8dc');
        rect(x+s*.97,y-s*2.4,s*.11,s*.31,'#8de8dc');
      }
      if(p.id===selected){
        rect(x-s*.1,y-s*3.28,s*.2,s*.26,'#ffdd81');
        rect(x-s*.19,y-s*3.19,s*.38,s*.08,'#ffdd81');
      }
      points.set(p.id,{x,y:y-s*(p.id===selected?3.56:p.isCaptain?3.26:2.75),visible:true,s});
    });
    if(mine&&mine.alive!==false){
      const down=Math.max(0,Math.min(1,(-pitch-.55)/.55));
      const footSize=Math.min(W*.11,58)*(1+down*.8);
      const feetY=H*(.91-down*.39);
      rect(W*.5-footSize*.95,feetY+footSize*.15,footSize*1.9,footSize*.22,mix('#a9a39a','#718087',night));
      for(const sign of [-1,1]){
        const x=W*.5+sign*footSize*.29;
        rect(x-footSize*.25,feetY-footSize*.43,footSize*.38,footSize*.54,
          getLook(mine.seat,mine.appearance).coat);
        rect(x-footSize*.31,feetY,footSize*.49,footSize*.2,'#28313a');
      }
    }
    drawWeather2D(c,{...state,width:W,height:H,t,dark:night,motion:reduced?.matches?0:1,now:Date.now()+(state.offset||0)});

  }
  window.addEventListener('resize',draw);
  setInterval(()=>{if(!document.hidden&&(!reduced?.matches||spectatorControls.active))draw();},100);
  return {
    update(next){
      const old=new Map((state.players||[]).map(p=>[p.id,p.alive!==false]));
      const dead=new Set((next.players||[]).filter(p=>p.alive===false).map(p=>p.id));
      for(const id of departures.keys())if(!dead.has(id))departures.delete(id);
      for(const p of next.players||[]){
        if(p.alive===false&&old.get(p.id)===true)departures.set(p.id,performance.now());
      }
      spectatorControls.active=!!next.spectator&&!next.ended;
      if(spectatorControls.active&&!wasSpectator){
        const mine=(next.players||[]).find(p=>p.id===next.me);
        const count=Math.max(4,next.playerCount||next.players?.length||6);
        spectatorOrigin=mine?seatAt(mine.seat,count,seatRadius(count)+1.1):null;
      }
      if(!spectatorControls.active)spectatorOrigin=null;
      wasSpectator=spectatorControls.active;
      daylight.set(next.eveningSky??next.night,performance.now(),{
        instant:!!next.title!==!!state.title,elapsed:next.skyElapsed
      });
      state=next;
      draw();
    },
    project:id=>points.get(id)||{visible:false},
    hit(x,y){
      if(Math.abs(x-innerWidth/2)<12&&Math.abs(y-innerHeight/2)<12)return aimTarget();
      for(const [id,p] of points)if(Math.abs(x-p.x)<p.s&&y>p.y&&y<p.y+p.s*3)return id;
      return null;
    },
    strike(){draw();},
    reset(){yaw=0;pitch=0;spectatorControls.active=false;spectatorOrigin=null;wasSpectator=false;departures.clear();draw();},
    focus(id){
      const g=geometry(),p=g.players.find(person=>person.id===id);
      if(!p)return;
      if(id===state.me){pitch=-1.25;draw();return;}
      if(!g.origin)return;
      yaw=targetBearing(p.seat,g).bearing-g.focusYaw;
      pitch=0;
      draw();
    },
    turn(deltaYaw,deltaPitch=0){
      yaw+=deltaYaw;pitch=Math.max(-1.43,Math.min(1.14,pitch-deltaPitch));draw();
    },
    speakers(ids=[]){speakerIds=new Set((Array.isArray(ids)?ids:[]).map(String));draw();},
    setSpeech(shapes){speech=shapes;},
    aimTarget,
    look(){if(reduced?.matches)draw();},
    pitch:()=>pitch,
    gaze:()=>wrap(yaw)
  };
  function aimTarget(){
    const g=geometry();
    if(!g.mine)return null;
    if(pitch<=-Math.PI/3)return g.mine.id;
    let best=1,id=null;
    for(const p of g.players){
      if(p.id==null||p.id===g.mine.id||p.awaiting||p.alive===false)continue;
      const {bearing,distance}=targetBearing(p.seat,g);
      const score=(wrap(bearing-g.focusYaw-yaw)/Math.max(.09,Math.min(.27,.66/distance)))**2+
        (pitch/Math.max(.14,Math.min(.42,1.45/distance)))**2;
      if(score<best){best=score;id=p.id;}
    }
    return id;
  }
}
