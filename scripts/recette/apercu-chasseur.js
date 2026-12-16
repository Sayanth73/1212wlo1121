// node scripts/recette/apercu-chasseur.js
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {salon,waitFor} from './salon.js';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

// Only the isolated salon clock advances with the captured frames.
process.execArgv.push('--import','data:text/javascript,'+encodeURIComponent('const start=Date.now();Date.now=()=>start;'));
const room=await salon();
process.execArgv.splice(-2);
const output='/tmp/bois-chasseur-apercu.mp4';
let browser,encoder;
try {
  browser=await chromium.launch(process.platform==='darwin'
    ?{channel:'chromium',args:['--use-angle=metal','--ignore-gpu-blocklist']}
    :{args:['--enable-unsafe-swiftshader']});
  async function resume(client){
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.setDefaultTimeout(8000);
    page.on('pageerror',console.error);
    const {code,token}=client.session;
    await page.addInitScript(s=>{
      sessionStorage.session=JSON.stringify(s);
      localStorage.setItem('bb-quality','high');
    },{code,token});
    await page.route('**/app.js',async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:await response.text()+'\nwindow.view=world;'});
    });
    await page.goto(room.url);
    await page.waitForSelector('body[data-screen="game"]',{state:'attached'});
    return page;
  }
  const host=await room.open(['Lina','Jules','Lou','Malo','Iris','Sami','Jade','Hugo'],{
    counts:{wolf:1,hunter:1,villager:6},placement:'ordered',freeSpectate:true,fill:false
  });
  host.send({type:'start'});
  await waitFor(()=>room.clients.every(c=>c.state.game),'distribution');
  const role=c=>c.state.game.me.role;
  const hunter=room.clients.find(c=>role(c)==='hunter'),wolf=room.clients.find(c=>role(c)==='wolf');
  const distance=c=>Math.abs(c.state.game.me.seat-hunter.state.game.me.seat);
  const observer=room.clients.find(c=>role(c)==='villager'&&[1,7].includes(distance(c)));
  const [witness,page]=await Promise.all([resume(observer),resume(hunter)]);
  await page.bringToFront();
  if(wolf.state.game.phase==='role')await room.next(wolf);
  const night=wolf.state.game;
  assert.equal(night.phase,'wolves');
  wolf.send({type:'act',phase:night.phase,turn:night.turn,action:{type:'vote',target:hunter.id}});
  await waitFor(()=>wolf.state.game.players.some(p=>p.id===hunter.id&&p.selectedByMe),'choix du loup');
  await page.waitForTimeout(2200);
  await Promise.all([witness,page].map(p=>p.evaluate(id=>{
    if(id)window.view.focus(id);
    const start=performance.now(),date=Date.now();
    let elapsed=0;
    performance.now=()=>start+elapsed;
    Date.now=()=>date+elapsed;
    window.advance=i=>new Promise(resolve=>{
      elapsed=i*1000/30;
      requestAnimationFrame(()=>resolve());
    });
  },p===witness?hunter.id:null)));
  encoder=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','30',
    '-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',output],
    {stdio:['pipe','ignore','inherit']});
  const done=once(encoder,'close');
  let point;
  for(let i=0;i<405;i++){
    if(i===30){
      assert.equal((await room.next(wolf)).phase,'hunter');
      await page.waitForSelector('body.hunterTurn #day');
    }else if(i>30)await room.advance(i%3===0?34:33);
    if(i===112){
      const ids=room.clients.filter(c=>role(c)==='villager'&&c!==observer).map(c=>c.id);
      point=await page.evaluate(ids=>{
        const view=window.view;
        return ids.map(id=>({...view.project(id),id})).filter(p=>p.visible)
          .sort((a,b)=>Math.abs(b.x-640)-Math.abs(a.x-640))
          .map(({x,y,id})=>({x:Math.round(x),y:Math.round(y)+72,id}))
          .find(({x,y,id})=>document.elementFromPoint(x,y)?.id==='world'&&view.hit(x,y)===id);
      },ids);
      assert.ok(point);
      await page.mouse.move(point.x,point.y);
    }
    if(i===182)await witness.evaluate(()=>window.advance(153));
    if(i===183){
      assert.equal(wolf.state.game.phase,'hunter');
      await page.mouse.click(point.x,point.y);
      await waitFor(()=>wolf.state.game.phase==='captain','résolution');
      assert.equal(wolf.state.game.players.find(p=>p.id===point.id).alive,false);
      await witness.bringToFront();
      await witness.waitForFunction(id=>!window.view.project(id).visible,hunter.id);
    }
    const current=i<183?page:witness;
    await current.evaluate(i=>window.advance(i),i<183?i:i-29);
    const frame=await current.screenshot({type:'jpeg',quality:96});
    if(!encoder.stdin.write(frame))await once(encoder.stdin,'drain');
    if(i%30===0)console.log(i/30,await current.innerText('#day'));
  }
  encoder.stdin.end();
  if((await done)[0]!==0)throw Error('Échec FFmpeg');
} finally {
  encoder?.kill();
  await browser?.close();
  room.close();
}
