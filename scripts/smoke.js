// Exercise the real server and browser client with real timers. Start npm start first.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch(process.platform==='darwin'?{channel:'chromium',args:['--use-angle=metal','--ignore-gpu-blocklist']}:{args:['--enable-unsafe-swiftshader']});
const url=process.env.GAME_URL||'http://localhost:4175';
const errors=[];
const shot=async(page,name)=>{
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/bb-'+name+'.jpg',quality:88});
};
async function visit(width,height){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<600});
  page.on('pageerror',error=>{console.error(error.stack);errors.push(error.message);});
  page.setDefaultTimeout(25000);
  await page.goto(url);
  await page.waitForFunction(()=>document.querySelector('#nickname').textContent.length>0);
  return page;
}
try{
  const host=await visit(1360,825),guest=await visit(390,844);
  await shot(guest,'mobile');
  await host.click('#create');
  await host.fill('#name','Myrtille');
  await host.click('#login button');
  await host.waitForSelector('#villageBar');
  const code=await host.innerText('#villageCode');
  await guest.click('#join');await guest.fill('#name','Clément');
  await guest.fill('#roomCode',code);await guest.click('#login button');
  await guest.waitForSelector('#villageBar');
  assert.equal(await guest.innerText('#villageCode'),code);
  await guest.click('#showLobby');
  await guest.waitForSelector('#lobby');await shot(guest,'lobby');
  await guest.click('#seeVillage');
  await guest.click('#log');await guest.fill('#message','Bonsoir le village');
  await guest.press('#message','Enter');
  await host.waitForFunction(()=>document.querySelector('#feed').textContent.includes('Bonsoir le village'));
  await host.click('#showLobby');
  await host.waitForSelector('#lobby');
  assert.equal(await host.innerText('#code'),code);
  await host.check('#fill');await host.waitForSelector('#start:enabled');await host.check('#fast');await host.click('#start');
  await guest.waitForSelector('#identity');
  const role=await guest.innerText('#identity');
  await guest.reload();await guest.waitForSelector('#identity');
  assert.equal(await guest.innerText('#identity'),role);
  console.log('Salon et reconnexion OK');
  await guest.click('#exit');await guest.click('#leave');await guest.close();
  await host.click('#exit');await host.click('#leave');
  await host.locator('#home').waitFor();await host.waitForTimeout(1000);await shot(host,'menu2');
  await host.click('#solo');await host.waitForSelector('#identity');
  let phase='', end=false, counter=0, picked=false;
  for(let i=0;i<480;i++){
    if(await host.isVisible('#end')){
      await shot(host,'end');
      await host.click('#again');await host.waitForSelector('#identity');end=true;break;
    }
    const title=await host.innerText('#phaseTitle');
    if(title!==phase){
      phase=title;
      console.log('Phase',title);
      await host.waitForTimeout(520);
      if(title.includes('capitaine')||title.includes('vote')||title.includes('loups'))await shot(host,'phase'+(++counter));
      if(await host.isVisible('#labels .tag:enabled:not([hidden])')){
        const target=host.locator('#labels .tag:enabled:not([hidden])').first();
        await target.click();picked=true;
        if(title.includes('Élection')){
          await host.waitForSelector('#labels .taken');
          await target.click();await host.waitForSelector('#labels .taken',{state:'hidden'});
          await target.click();
          console.log('Sélection, annulation et nouveau vote OK');
        }
      }else if(await host.isVisible('[data-action="save"]'))await host.click('[data-action="save"]');
      else if(await host.isVisible('[data-action="pass"]'))await host.click('[data-action="pass"]');
    }
    await host.waitForTimeout(700);
  }
  assert.ok(end,'Fin de partie et revanche');
  assert.ok(picked||counter>0);
  assert.deepEqual(errors,[]);
  console.log('Partie complète et revanche OK');
}finally{await browser.close();}
