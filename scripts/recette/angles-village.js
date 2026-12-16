// node scripts/recette/angles-village.js
import { chromium } from 'playwright';
import { salon } from './salon.js';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

const output = fileURLToPath(new URL('../../Boisbrume V3 - Les regards.mp4', import.meta.url));
const fps = 24;
const server = await salon();
let browser, encoder;
try {
  browser = await chromium.launch(process.platform === 'darwin'
    ? {channel:'chromium', args:['--use-angle=metal','--ignore-gpu-blocklist']}
    : {args:['--enable-unsafe-swiftshader']});
  const page = await browser.newPage({viewport:{width:1280,height:720}, reducedMotion:'no-preference'});
  await page.route('**/app.js', route => route.fulfill({body:'',contentType:'text/javascript'}));
  await page.route('**/world.js', async route => {
    const response = await route.fetch();
    const body = (await response.text())
      .replace(/renderer[.]setPixelRatio.*;/,'renderer.setPixelRatio(1);')
      .replace('requestAnimationFrame(frame);','window.draw = frame;')
      .replace('const weather=weatherLayer.update', 'window.compose(camera, avatars); const weather=weatherLayer.update');
    await route.fulfill({response,body});
  });
  await page.goto(server.url);
  await page.evaluate(async fps => {
    const {createWorld} = await import('/world.js');
    const canvas = document.querySelector('#world');
    document.body.replaceChildren(canvas);
    let time = 0;
    performance.now = () => 1000 + time*1000;
    const world = createWorld(canvas);
    world.setQuality('high');
    const players = Array.from({length:16}, (_,seat)=>({id:String(seat),seat,alive:true}));
    world.update({players,me:'0',publicTalk:true,skyElapsed:9000,flashes:false});
    window.compose = (camera, avatars) => {
      const a = avatars.get('7').root;
      const target = a.position.clone();
      const pair = time >= 6;
      if(pair) target.lerp(avatars.get('8').root.position,.5);
      target.y = pair ? 2.66 : 3.05;
      const angle = pair ? 0 : Math.atan2(-target.x,-target.z) + (time >= 3 ? .84 : 0);
      const distance = pair ? 5.55 : 4.2;
      camera.position.set(target.x+distance*Math.sin(angle),target.y+.21,target.z+distance*Math.cos(angle));
      camera.fov = 32;
      camera.updateProjectionMatrix();
      camera.lookAt(target);
    };
    const ramp = t => .5-.5*Math.cos(Math.PI*Math.max(0,Math.min(1,t)));
    const nod = t => -.4*(ramp(t/.29)-ramp((t-.33)/.34));
    const look = (id,gaze,pitch=0) => world.look({id,looking:true,gaze,pitch});
    window.capture = frame => {
      time = (frame+1)/fps;
      const t = time;
      const shake = .61*Math.sin((t-3.3)*7.5)*ramp((t-3.3)/.34)*(1-ramp((t-4.8)/.6));
      look('7', shake + 1.3*ramp((t-5.98)/.72), nod(t-.47)+nod(t-1.29)+nod(t-8.47));
      look('8', -1.3*ramp((t-6.74)/.62),nod(t-7.57));
      window.draw();
      if(canvas.width!==1280 || canvas.height!==720) throw Error('Format inattendu '+canvas.width);
      return canvas.toDataURL('image/jpeg',.98).split(',')[1];
    };
  },fps);
  encoder = spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),
    '-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',output],
    {stdio:['pipe','ignore','inherit']});
  const done = once(encoder,'close');
  for(let i=0;i<10*fps;i++){
    const jpeg = await page.evaluate(i => window.capture(i),i);
    if(!encoder.stdin.write(Buffer.from(jpeg,'base64'))) await once(encoder.stdin,'drain');
    if(i%fps===0) console.log(i/fps,'s');
  }
  encoder.stdin.end();
  if((await done)[0]!==0) throw Error('Échec FFmpeg');
} finally {
  encoder?.kill();
  await browser?.close();
  server.close();
}
