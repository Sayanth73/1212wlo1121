// node scripts/recette/regards.js
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {salon,waitFor} from './salon.js';

const s=await salon(), errors=[], clients=[];
let browser;
async function join(name,code,flat){
  const page=await browser.newPage({viewport:{width:960,height:640}});
  const c={page,sent:[],received:[],flat};
  clients.push(c);
  page.setDefaultTimeout(12000);
  page.on('pageerror',error=>{errors.push(error.message);console.error(error);});
  page.on('websocket',socket=>{
    for(const event of ['framesent','framereceived'])socket.on(event,({payload})=>{
      if(typeof payload!=='string')return;
      const m=JSON.parse(payload);
      if(m.type==='state')c.state=m;
      if(m.type==='error')errors.push(m.message);
      if(m.type==='look')(event==='framesent'?c.sent:c.received).push(m);
    });
  });
  if(flat)await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type.startsWith('webgl')?null:get.call(this,type,...args);
    };
  });
  // Sondes uniquement dans les modules servis à ces deux pages de test.
  await page.route('**/app.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+
      '\nwindow.cameraYaw=world.gaze; window.cutLink=()=>sock.close();'});
  });
  await page.route(flat?'**/fallback.js':'**/world.js',async route=>{
    const response=await route.fetch(), body=await response.text();
    const anchor=flat?'const neck=y-s*1.54;':'poseHead(a,glance,a.pitch,dt,motion,idlePitch);';
    const read=flat?'[p.id]=[-horizontal,-vertical]':'[a.root.userData.playerId]=[-a.head.rotation.y,a.head.rotation.x]';
    await route.fulfill({response,body:body.replace(anchor,anchor+'(window.poses??={})'+read+';')});
  });
  await page.goto(s.url+'/?salon='+code);
  await page.fill('#name',name,{timeout:30000});
  await page.click('#login button');
  await page.waitForSelector('#villageBar');
  return c;
}
async function frames(page){
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))));
}
async function signal(from,to,key,axis,sign){
  const marker=to.received.length;
  await from.page.keyboard.down(key);
  try{
    await waitFor(()=>to.received.slice(marker).some(m=>m.id===from.state.me &&
      m.phaseStartedAt===from.state.game.phaseStartedAt && sign*m[axis]>.16),key+' reçu',10000);
  }finally{await from.page.keyboard.up(key);}
  await to.page.waitForFunction(({id,index,sign})=>sign*window.poses?.[id]?.[index]>.09,
    {id:from.state.me,index:axis==='pitch'?1:0,sign});
  await from.page.keyboard.press('r');
  await to.page.waitForFunction(id=>window.poses?.[id]?.every(v=>Math.abs(v)<.05),from.state.me);
}
try{
  browser=await chromium.launch(process.platform==='darwin'?{channel:'chromium',args:['--use-angle=metal','--ignore-gpu-blocklist']}:{args:['--enable-unsafe-swiftshader']});
  const host=await s.open(['Lou','Jean'],{counts:{wolf:1,guard:1,seer:1,detective:1},placement:'ordered'});
  const webgl=await join('Malo',host.session.code,false);
  const flat=await join('Lina',host.session.code,true);
  host.send({type:'start'});
  await waitFor(()=>host.state.game,'départ');
  let secret=false;
  for(let i=0;i<15;i++){
    const g=host.state.game;
    await waitFor(()=>clients.every(c=>c.state.game?.phaseStartedAt===g.phaseStartedAt),g.phase);
    await Promise.all(clients.map(c=>frames(c.page)));
    assert.deepEqual(errors,[]);
    assert.ok(clients.every(c=>!c.sent.length&&!c.received.length),'Aucun regard avant le premier geste public');
    if(g.phase==='vote')break;
    const awake=clients.find(c=>c.state.game.awake);
    if(g.night&&awake){
      const p=awake.page;
      await p.keyboard.down('ArrowRight');
      try{await p.waitForFunction(()=>window.cameraYaw()>.06);}
      finally{await p.keyboard.up('ArrowRight');}
      await frames(p);
      assert.deepEqual(awake.sent,[]);
      console.log('Caméra privée sans émission en phase',g.phase);
      secret=true;
    }
    await s.next();
  }
  assert.ok(secret,'Un joueur éveillé a tourné la tête la nuit');
  assert.equal(host.state.game.phase,'vote');
  const view=webgl.page;
  const before=await view.evaluate(()=>window.cameraYaw());
  await view.evaluate(()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',repeat:true,bubbles:true})));
  await frames(view);
  assert.equal(await view.evaluate(()=>window.cameraYaw()),before,'touche maintenue depuis la nuit');
  const connection=()=>webgl.state.players.find(p=>p.id===webgl.state.me).connection;
  const original=connection();
  await view.evaluate(()=>window.cutLink());
  await view.waitForSelector('#reconnect');
  await view.keyboard.down('ArrowRight');
  await view.waitForFunction(angle=>window.cameraYaw()!==angle,before);
  await view.keyboard.up('ArrowRight');
  await waitFor(()=>connection()!==original,'reprise dans le même vote',10000);
  await frames(view);
  assert.equal(webgl.sent.length,0,'aucune direction hors ligne rejouée à la reprise');
  await view.keyboard.press('r');
  await frames(view);
  for(const [from,to] of [[webgl,flat],[flat,webgl]]){
    await signal(from,to,'ArrowUp','pitch',1);
    await signal(from,to,'ArrowDown','pitch',-1);
    await signal(from,to,'ArrowRight','yaw',1);
    await signal(from,to,'ArrowLeft','yaw',-1);
    console.log('Quatre directions reçues et animées en',to.flat?'2D':'3D');
  }
  assert.deepEqual(errors,[]);
}finally{
  await browser?.close();
  s.close();
}
