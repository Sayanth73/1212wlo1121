// Profilage local, sans micro ni identifiants de partie.
import {chromium} from 'playwright';
import {salon} from './salon.js';
import os from 'node:os';
let server;
const browser=await chromium.launch({...(process.platform==='darwin'?{channel:'chromium'}:{}),
  args:['--ignore-gpu-blocklist',process.platform==='darwin'?'--use-angle=metal':'--enable-unsafe-swiftshader']});
try{
  server=process.env.GAME_URL?null:await salon();
  const page=await browser.newPage({reducedMotion:"no-preference",viewport:{width:1280,height:720}});
  await page.route('**/app.js',route=>route.fulfill({body:'',contentType:'text/javascript'}));
  // Instrument a copy inside this test tab. No debug hooks in the game.
  await page.route('**/world.js',async route=>{
    const response=await route.fetch();
    const body=(await response.text()).replace(/renderer\.render\(scene,\s*camera\);/,`$&
      window.draws=(window.draws||0)+1;
      window.onDraw?.(renderer.info,avatars,dread);
    `);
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
    if(!gl)throw Error('WebGL 2 indisponible');
    const device=gl.getExtension('WEBGL_debug_renderer_info');
    for(const quality of ['eco','normal','high']){
      world.setQuality(quality);
      for(const count of [4,10,20]){
        const check=(ok,message)=>{if(!ok)throw Error(quality+' / '+count+' joueurs • '+message);};
        const opposite=Math.floor(count/2);
        function play(run,night=false){
          const players=Array.from({length:count},(_,seat)=>({seat,id:'p'+run+'-'+seat,alive:true}));
          world.update({players,playerCount:count,me:players[0].id,night,publicTalk:!night,
            dread:night?0:.8,skyElapsed:9000,weather:'storm',flashes:false});
          world.speakers(night?[]:[players[1].id]);
          return players[opposite].id;
        }
        // Attend un rendu après chaque remplacement, même sur un GPU logiciel.
        function sample(id){
          return new Promise((resolve,reject)=>{
            const timeout=setTimeout(()=>reject(Error(quality+' / '+count+' • aucun rendu WebGL')),30000);
            window.onDraw=(stats,avatars,dread)=>{
              clearTimeout(timeout);
              window.onDraw=null;
              const avatar=avatars.get(id);
              const {calls,triangles}=stats.render;
              const {geometries,textures}=stats.memory;
              resolve({calls,triangles,geometries,textures,dread,size:avatars.size,
                yaw:avatar?.head.rotation.y,pitch:avatar?.head.rotation.x,twist:avatar?.shoulders.rotation.y});
            };
          });
        }
        const nightId=play(0,true);
        await sleep(1400);
        const night=await sample(nightId);
        const id=play(0);
        const begin=performance.now();
        window.draws=0;
        const poses=[];
        for(const direction of [1,-1,1]){
          world.look({id,looking:true,gaze:direction*1.1,pitch:direction*.5});
          await sleep(900);
          poses.push(await sample(id));
        }
        const fps=window.draws*1000/(performance.now()-begin);
        const [left,right,last]=poses;
        check(left.yaw<right.yaw&&left.pitch>right.pitch&&left.twist<right.twist,'regard ou épaules immobiles');
        check(last.dread>night.dread&&last.dread<=1,'évolution de dread absente ou invalide');
        const samples=[last];
        for(let i=1;i<=3;i++){
          const next=play(i);
          await sleep(300);
          samples.push(await sample(next));
        }
        check(!gl.isContextLost()&&[night,...poses,...samples].every(s=>s.calls>0&&s.triangles>0&&s.size===count),
          'rendu vide ou nombre de personnages incorrect');
        for(const key of ['geometries','textures']){
          const values=samples.map(s=>s[key]);
          check(!values.slice(1).every((n,i)=>n>values[i]),key+' en croissance continue '+values.join('/'));
        }
        results.push({quality,count,fps:Math.round(fps*10)/10,calls:last.calls,triangles:last.triangles,
          dread:last.dread.toFixed(2),geometries:samples.map(s=>s.geometries).join('/'),textures:samples.map(s=>s.textures).join('/')});
      }
    }
    return {gpu:device?gl.getParameter(device.UNMASKED_RENDERER_WEBGL):'WebGL 2',results};
  });
  console.log(os.cpus()[0].model,browser.version(),result.gpu);
  console.table(result.results);
}finally{await browser.close();server?.close();}
