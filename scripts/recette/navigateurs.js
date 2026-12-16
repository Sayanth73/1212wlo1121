import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {salon,waitFor} from './salon.js';
import {setTimeout as sleep} from 'node:timers/promises';

const s=await salon();
const browser=await chromium.launch(process.platform==='darwin'?{channel:'chromium',args:['--use-angle=metal','--ignore-gpu-blocklist']}:{args:['--enable-unsafe-swiftshader']});
const clients=[],errors=[];
async function navigate(index,code){
  const mobile=!!(index%2);
  const page=await browser.newPage({hasTouch:mobile,isMobile:mobile,viewport:mobile?{width:390,height:844}:{width:1450,height:900}});
  page.setDefaultTimeout(10000);
  const c={page};
  clients.push(c);
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('websocket',ws=>ws.on('framereceived',e=>{
    if(typeof e.payload!=='string')return;
    const m=JSON.parse(e.payload);
    if(m.type==='state')c.state=m;
    if(m.type==='error')errors.push(m.message);
  }));
  if(index>=2)await page.addInitScript(()=>{
    const context=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      if(type.startsWith('webgl'))return null;
      return context.call(this,type,...args);
    };
  });
  await page.goto(s.url+(code?'/?salon='+code:'/'));
  if(!code)await page.click('#create');
  else assert.equal(await page.inputValue('#roomCode'),code);
  await page.fill('#name',['Cléo','Jules','Sami','Inès'][index]);
  await page.click('#login button');
  await checkVillage(page,code);
  return c;
}
async function checkVillage(page,code){
  await page.waitForSelector('#villageBar');
  assert.equal(await page.isVisible('#lobby'),false);
  if(code)assert.equal(await page.innerText('#villageCode'),code);
}
async function screenshot(c,file){
  if(process.env.SHOTS)await c.page.screenshot({path:process.env.SHOTS+'/'+file+'.jpg',quality:91});
}
const ready=async phase=>{
  await waitFor(()=>clients.every(c=>c.state.game?.phase===phase),phase);
  await sleep(100);
  await Promise.all(clients.map(async ({page})=>{
    await page.locator('#reveal').waitFor({state:phase==='role'?'visible':'hidden'});
    assert.equal(await page.locator('.powerPanel,.powerCaption').count(),0);
    if(phase==='role')assert.equal(await page.locator('#reveal .bb-role-card').count(),1);
    if(phase==='dawn')assert.match(await page.innerText('#prompt'),/Personne n’est mort/);
  }));
};
async function advance(){
  const {game:g,now}=clients[0].state;
  await s.advance(Math.max(0,g.phaseEndsAt-now)+100);
  await waitFor(()=>clients.every(c=>c.state.game.phaseStartedAt!==g.phaseStartedAt),'après '+g.phase);
  await sleep(90);
  console.log(clients[0].state.game.phase);
}
const choose=async(c,target)=>{
  const id=target.state.me;
  const portrait=c.page.locator('#targets button[data-id="'+id+'"]');
  if(await portrait.isVisible())await portrait.click();
  else{
    const index=c.state.game.eligible?.indexOf(id)??-1;
    assert.ok(index>=0&&index<9,'Cible accessible par chiffre');
    await c.page.keyboard.press('Digit'+(index+1));
  }
  await sleep(160);
  // Check while the action is still visible, including both Cupid selections.
  assert.equal(await c.page.locator('.powerTarget,.powerBond,#powerEffects').count(),0,
    'Aucun marqueur flottant après le choix d’une cible');
  assert.deepEqual(errors,[]);
};
async function message(c,text){
  const page=c.page;
  if(!await page.isVisible('#message'))await page.click('#log');
  await page.fill('#message',text);
  await page.press('#message','Enter');
  await waitFor(()=>c.state.chat.at(-1)?.text===text,'message privé');
  if(await page.isVisible('#journal.open'))await page.click('#log');
}
try{
  const host=await navigate(0);
  const p=host.page;
  await p.click('#showLobby');
  await p.waitForSelector('#lobby');
  for(let i=0;i<2;i++)await p.click('[data-size="-1"]');
  await p.click('[data-preset="powers"]');
  await p.click('[data-map="neige"]');
  await p.click('#applyConfig');
  await waitFor(()=>host.state.config.map==='neige','carte Hiver');
  assert.deepEqual(host.state.config.counts,{wolf:1,guard:1,detective:1,cupid:1});
  for(let i=1;i<4;i++)await navigate(i,host.state.code);
  await screenshot(host,'v2-salon');
  await screenshot(clients[1],'v2-mobile');
  await p.click('#start');
  await ready('role');
  const get=id=>clients.find(c=>c.state.game.me.role===id);
  const guard=get('guard'),wolf=get('wolf'),detective=get('detective'),cupid=get('cupid');
  assert.ok(guard&&wolf&&detective&&cupid);
  await advance();await ready('cupid');
  await choose(cupid,guard);await choose(cupid,detective);
  await advance();await ready('guard');
  await guard.page.click('#whisper');
  await waitFor(()=>detective.state.partnerWaiting,'invitation au duo');
  assert.equal(await detective.page.innerText('#whisper'),'Rejoindre le duo');
  assert.equal(await wolf.page.isVisible('#whisper'),false);
  await detective.page.click('#whisper');
  await waitFor(()=>guard.state.canRelaySpeak&&detective.state.canRelaySpeak,'duo rejoint');
  assert.deepEqual(guard.state.voicePeers,[detective.state.me]);
  await guard.page.click('#voiceSettings');
  assert.equal(await guard.page.locator('#mix button').count(),1);
  await guard.page.click('#dismiss');
  await detective.page.click('#whisper');
  await waitFor(()=>!guard.state.canRelaySpeak,'fermeture du duo');
  await guard.page.click('#whisper');
  await waitFor(()=>!detective.state.partnerWaiting,'retour au jeu');
  await message(guard,'On reste ensemble');
  assert.equal(detective.state.chat.at(-1).channel,'lovers');
  assert.deepEqual(wolf.state.chat,[]);
  await choose(guard,guard);
  await advance();await ready('detective');
  await choose(detective,guard);await choose(detective,wolf);
  await advance();await ready('wolves');
  await choose(wolf,guard);
  await advance();await ready('dawn');
  assert.equal(host.state.game.lastDeaths.length,0);
  await advance();await ready('captain');
  await choose(host,cupid);
  await screenshot(host,'v2-election');
  await screenshot(clients[1],'v2-mobile-jeu');
  await advance();
  if(host.state.game.phase==='voteResult')await advance();
  await ready('vote');
  for(const c of [guard,cupid,detective])await choose(c,wolf);
  await advance();
  if(host.state.game.phase==='voteResult')await advance();
  await ready('ended');
  assert.equal(host.state.game.winner,'village');
  await p.click('#again');
  await waitFor(()=>clients.every(c=>!c.state.game),'retour au salon');
  await Promise.all(clients.map(c=>checkVillage(c.page,host.state.code)));
  assert.equal(host.state.players.length,4);
  assert.ok(clients.every(c=>!c.state.chat.length));
  assert.deepEqual(errors,[]);
  console.log('Quatre navigateurs, partie sans automate, victoire et retour au salon validés.');
}catch(e){
  console.error(errors);
  for(const [i,c] of clients.entries())await screenshot(c,'anomalie-'+i);
  throw e;
}finally{
  await browser.close();s.close();
}
