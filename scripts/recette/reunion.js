import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {salon,waitFor} from './salon.js';

const s=await salon();
const errors=[];
let browser;

async function rejoindre(name,code){
  const mobile=!!code;
  const page=await browser.newPage({
    isMobile:mobile,hasTouch:mobile,
    viewport:mobile?{width:390,height:844}:{width:1440,height:900}
  });
  const client={page};
  page.setDefaultTimeout(12000);
  page.on('pageerror',error=>errors.push(name+' • '+error.message));
  page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
    if(typeof payload!=='string')return;
    const message=JSON.parse(payload);
    if(message.type==='state')client.state=message;
    if(message.type==='error')errors.push(name+' • '+message.message);
  }));
  await page.goto(s.url+(code?'/?salon='+code:'/'));
  if(code)assert.equal(await page.inputValue('#roomCode'),code);
  else await page.click('#create');
  await page.fill('#name',name);
  await page.click('#login button');
  await page.waitForSelector('#villageBar');
  assert.equal(await page.isVisible('#lobby'),false);
  assert.equal(await page.innerText('#villageCode'),code??client.state.code);
  return client;
}

try{
  browser=await chromium.launch(process.platform==='darwin'
    ?{channel:'chromium',args:['--use-angle=metal','--ignore-gpu-blocklist']}
    :{args:['--enable-unsafe-swiftshader']});
  const host=await rejoindre('Jade');
  const code=host.state.code;
  const guest=await rejoindre('Léo',code);
  const p=host.page,m=guest.page;
  const id=guest.state.me;
  const participant=()=>host.state.players.find(player=>player.id===id);
  await waitFor(participant,'arrivée de Léo');
  const coat=participant().appearance.coat==='#4e8785'?'#a85643':'#4e8785';
  await m.tap('#dress');
  await m.tap('[data-key="coat"][data-value="'+coat+'"]');
  await m.tap('[data-action="save"]');
  await waitFor(()=>participant().appearance.coat===coat,'manteau vu par Jade');

  await m.tap('#ready');
  await m.waitForSelector('#ready[aria-pressed="true"]');
  await waitFor(()=>participant().ready,'Léo prêt chez Jade');
  await p.click('#showLobby');
  await p.waitForSelector('#lobby');
  assert.match(await p.innerText('#readySummary'),/1 prêt/);
  assert.match(await p.locator('#seats .row').filter({hasText:'Léo'}).innerText(),/✓ Prêt/);

  const initial=host.state.config.counts;
  const expected={...initial,guard:(initial.guard??0)+1,villager:(initial.villager??0)+1};
  await p.click('#roleSettings [data-role="guard"] [data-adjust="1"]');
  await p.click('[data-size="1"]');
  assert.equal(Number(await p.innerText('#size')),Object.values(expected).reduce((a,b)=>a+b,0));
  await p.click('#applyConfig');
  await p.waitForSelector('#applyConfig:disabled');
  await waitFor(()=>guest.state.config.counts.guard===expected.guard,'composition reçue sur mobile');
  assert.deepEqual(guest.state.config.counts,expected);

  const previous=participant().connection;
  await m.reload();
  await waitFor(()=>guest.state.players.some(player=>player.id===id&&player.connection!==previous),
    'nouvelle connexion de Léo',12000);
  await m.waitForSelector('#villageBar');
  assert.equal(await m.innerText('#villageCode'),code);
  assert.equal(guest.state.me,id);
  assert.equal(guest.state.host,host.state.me);
  assert.deepEqual(guest.state.config.counts,expected);
  assert.equal(guest.state.players.length,2);
  assert.equal(guest.state.players.find(player=>player.id===id).appearance.coat,coat);
  await waitFor(()=>participant()?.online&&participant().connection!==previous&&host.state.players.length===2,'retour de Léo sans doublon');
  await p.close();
  await waitFor(()=>guest.state.host===id,'transmission du livre à Léo');
  await m.tap('#showLobby');
  await m.tap('[data-size="1"]');
  await m.tap('#applyConfig');
  await waitFor(()=>guest.state.config.counts.villager===expected.villager+1,'ajout après migration');
  assert.deepEqual(guest.state.config.counts,{...expected,villager:expected.villager+1});
  assert.deepEqual(errors,[]);
  console.log('Réunion bureau et mobile, apparence, état prêt, composition, reconnexion et migration vérifiés.');
}catch(error){
  console.error(errors);
  throw error;
}finally{
  s.close();
  await browser?.close();
}
