// node scripts/recette/apercu-village.js
import {chromium} from 'playwright';
import {salon} from './salon.js';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

const server=await salon(), fps=30;
const output='/tmp/bois-village-apercu.mp4';
let browser, encoder;
try {
  browser=await chromium.launch(process.platform==='darwin'
    ?{channel:'chromium',args:['--use-angle=metal','--ignore-gpu-blocklist']}
    :{args:['--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'no-preference'});
  page.setDefaultTimeout(7000);
  page.on('pageerror',console.error);
  await page.addInitScript(()=>localStorage.setItem('bb-quality','high'));
  await page.goto(server.url);
  await page.click('#create');
  await page.fill('#name','Jade');
  await page.click('#login button');
  await page.waitForSelector('#villageBar');
  const code=await page.innerText('#villageCode');
  for(const name of ['Léo','Louise','Hugo','Zoé','Jules']){
    const friend=await server.client({type:'join',code,name});
    if(friend.errors.length)throw Error(friend.errors.join());
    if(['Louise','Zoé','Jules'].includes(name))friend.send({type:'ready',ready:true});
  }
  await page.waitForSelector('.villageName:visible');
  await page.waitForTimeout(2500);
  await page.evaluate(fps=>{
    if(!document.querySelector('#world').getContext('webgl2'))throw Error('WebGL 2 requis');
    const start=performance.now();
    performance.now=()=>start;
    window.advance=i=>new Promise(resolve=>{
      performance.now=()=>start+(i+1)*1000/fps;
      requestAnimationFrame(()=>resolve());
    });
  },fps);
  encoder=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),
    '-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',output],
    {stdio:['pipe','ignore','inherit']});
  const done=once(encoder,'close');
  async function drag(i,start,end,x,y,dx,dy){
    if(i<start||i>end)return;
    const t=.5-.5*Math.cos(Math.PI*(i-start)/(end-start));
    await page.mouse.move(x+dx*t,y+dy*t);
    if(i===start)await page.mouse.down();
    if(i===end)await page.mouse.up();
  }
  for(let i=0;i<12*fps;i++){
    if(i===28)await page.click('#ready');
    await drag(i,54,155,955,342,-530,27);
    if(i===170)await page.locator('.villageName').filter({hasText:'Louise'}).click();
    await drag(i,192,269,823,380,-246,-45);
    if(i===286)await page.click('#villageOverview');
    if(i===313)server.clients[0].send({type:'ready',ready:true});
    await page.evaluate(i=>window.advance(i),i);
    const frame=await page.screenshot({type:'jpeg',quality:96});
    if(!encoder.stdin.write(frame))await once(encoder.stdin,'drain');
    if(i%fps===0)console.log(i/fps,await page.innerText('#villageCount'));
  }
  encoder.stdin.end();
  if((await done)[0]!==0)throw Error('Échec FFmpeg');
} finally {
  encoder?.kill();
  await browser?.close();
  server.close();
}
