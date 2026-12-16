// Bake the fallback layers directly from the same geometry as the WebGL game.
import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
import {salon} from './salon.js';

const game=await salon();
let browser;
try{
  browser=await chromium.launch(process.platform==='darwin'
    ?{channel:'chromium',args:['--use-angle=metal','--ignore-gpu-blocklist']}
    :{args:['--enable-unsafe-swiftshader']});
  const page=await browser.newPage();
  await page.route('**/app.js',route=>route.fulfill({contentType:'text/javascript',body:''}));
  await page.goto(game.url);
  const layers=await page.evaluate(async()=>{
    const T=await import('three');
    const {createAngelStone}=await import('/angel.js');
    const {createRemains}=await import('/remains.js');
    const {createVotives}=await import('/votives.js');
    const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
    renderer.setSize(720,860);
    const scene=new T.Scene(),body=new T.Group();
    const view=new T.OrthographicCamera(-1.8,1.8,4.3,0,.1,40);
    view.position.set(0,0,-10);view.lookAt(0,0,0);
    const key=new T.DirectionalLight(0xffecd5,2.25);
    key.position.set(3,6,-4);
    const rim=new T.DirectionalLight(0xb9dbff,2.3);
    rim.position.set(-4,4,2);
    scene.add(key,rim,new T.HemisphereLight(0xf3f6ff,0xc7b29e,1.55),body);
    body.scale.set(1.18,.90,.94);
    const model=createAngelStone(),{geometry}=model;
    const firstWing=geometry.attributes.wing.array.findIndex(w=>w!==0);
    if(firstWing<1)throw Error('Ailes introuvables');
    body.add(model);
    function render(start,count){
      geometry.setDrawRange(start,count);
      renderer.render(scene,view);
      return renderer.domElement.toDataURL('image/webp',.95).split(',')[1];
    }
    const wings=render(firstWing,Infinity);
    body.add(createVotives().wax);
    createRemains(body);
    return {wings,stone:render(0,firstWing)};
  });
  for(const [part,data] of Object.entries(layers)){
    await writeFile(new URL('../../public/angel-'+part+'.webp',import.meta.url),Buffer.from(data,'base64'));
  }
}finally{await browser?.close();game.close();}
