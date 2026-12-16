// Profilage local, sans micro ni identifiants de partie.
import {chromium} from 'playwright';
import {salon} from './salon.js';
import os from 'node:os';
const server=process.env.GAME_URL?null:await salon();
const browser=await chromium.launch({...(process.platform==='darwin'?{channel:'chromium'}:{}),
  args:['--ignore-gpu-blocklist',process.platform==='darwin'?'--use-angle=metal':'--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  await page.route('**/app.js',route=>route.fulfill({body:'',contentType:'text/javascript'}));
  // Instrument a copy inside this test tab. No debug hooks in the game.
  await page.route('**/world.js',async route=>{
    const response=await route.fetch();
    const body=(await response.text()).replace(/renderer\.render\(scene,\s*camera\);/,'$& window.frameInfo=renderer.info; window.draws=(window.draws||0)+1;');
    await route.fulfill({response,body});
  });
  await page.goto(server?.url??process.env.GAME_URL);
  const result=await page.evaluate(async()=>{
    const {createWorld}=await import('/world.js');
    const canvas=document.querySelector('#world');
    document.body.replaceChildren(canvas);
    const world=createWorld(canvas);
    const results=[];
    const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    const gl=canvas.getContext('webgl2');
    const device=gl.getExtension('WEBGL_debug_renderer_info');
    for(const quality of ['eco','normal']){
      world.setQuality(quality);
      for(const count of [4,10,20]){
        const make=run=>Array.from({length:count},(_,seat)=>({seat,id:'p'+run+'-'+seat,alive:true}));
        const play=run=>{
          const players=make(run);
          world.update({players,playerCount:count,me:players[0].id,night:true,skyElapsed:9000,weather:'storm',flashes:false});
        };
        play(0);
        await sleep(1400);
        const begin=performance.now();
        window.draws=0;
        await sleep(2700);
        const fps=window.draws*1000/(performance.now()-begin);
        const stats=window.frameInfo;
        const memory=[stats.memory.geometries];
        for(let i=1;i<=3;i++){play(i);await sleep(300);memory.push(stats.memory.geometries);}
        results.push({quality,count,fps:Math.round(fps*10)/10,calls:stats.render.calls,geometries:memory.join('/'),textures:stats.memory.textures});
      }
    }
    return {gpu:device?gl.getParameter(device.UNMASKED_RENDERER_WEBGL):'WebGL 2',results};
  });
  console.log(os.cpus()[0].model,browser.version(),result.gpu);
  console.table(result.results);
}finally{await browser.close();server?.close();}
