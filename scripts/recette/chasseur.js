import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {salon,waitFor} from './salon.js';

const browser=await chromium.launch(process.platform==='darwin'
  ? {channel:'chromium',args:['--use-angle=metal','--ignore-gpu-blocklist']}
  : {args:['--enable-unsafe-swiftshader']});

async function scenario(expire){
  const room=await salon(),pages=[],errors=[];
  async function resume(client){
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    pages.push(page);
    page.setDefaultTimeout(6000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
      if(typeof payload!=='string')return;
      const m=JSON.parse(payload);
      if(m.type==='error')errors.push(m.message);
    }));
    const {code,token}=client.session;
    await page.addInitScript(session=>sessionStorage.session=JSON.stringify(session),{code,token});
    // Lecture seule dans cette page de test. Le clic passe par le vrai canevas.
    await page.route('**/app.js',async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:await response.text()+`
        window.sceneTest={project:world.project,hit:world.hit,webgl:!!world.setQuality};
      `});
    });
    await page.goto(room.url);
    await page.waitForSelector('body[data-screen="game"]',{state:'attached'});
    assert.ok(await page.evaluate(()=>window.sceneTest.webgl),'WebGL requis');
    return page;
  }
  async function shot(page,name){
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/chasseur-'+name+'.jpg',quality:91});
  }
  try{
    const host=await room.open(['Lina','Jules','Lou','Malo','Iris','Sami'],{
      counts:{wolf:1,hunter:1,villager:4},placement:'ordered',freeSpectate:true,fill:false
    });
    host.send({type:'start'});
    await waitFor(()=>room.clients.every(c=>c.state.game),'distribution');
    const role=c=>c.state.game.me.role;
    const hunter=room.clients.find(c=>role(c)==='hunter'),wolf=room.clients.find(c=>role(c)==='wolf');
    const distance=c=>Math.abs(c.state.game.me.seat-hunter.state.game.me.seat);
    const observer=room.clients.find(c=>role(c)==='villager'&&distance(c)===3)
      ??room.clients.find(c=>role(c)==='villager'&&[2,4].includes(distance(c)));
    const [witness,page]=await Promise.all([resume(observer),resume(hunter)]);
    await page.bringToFront();
    if(wolf.state.game.phase==='role')await room.next(wolf);
    const night=wolf.state.game;
    assert.equal(night.phase,'wolves');
    wolf.send({type:'act',phase:night.phase,turn:night.turn,action:{type:'vote',target:hunter.id}});
    await waitFor(()=>wolf.state.game.players.some(p=>p.id===hunter.id&&p.selectedByMe),'choix du loup');
    const dawn=await room.next(wolf);
    assert.equal(dawn.phase,'hunter');
    assert.ok(dawn.events.some(e=>e.kind==="death"&&e.at===dawn.phaseStartedAt));
    assert.equal(dawn.phaseEndsAt-dawn.phaseStartedAt,15000);
    assert.deepEqual(dawn.pendingHunters,[hunter.id]);
    assert.equal(dawn.players.find(p=>p.id===hunter.id).alive,false);
    await page.waitForSelector('body.hunterTurn #day');
    assert.match(await page.innerText('#day'),/\b15 s$/);
    assert.match(await page.innerText('#identity'),/À toi de jouer/i);
    assert.equal(await page.locator('body.departed, #sleep:visible, [data-action="pass"]:visible').count(),0);
    assert.equal(await page.getByRole('button',{name:/passer/i}).count(),0);
    await witness.waitForFunction(id=>window.sceneTest.project(id).visible,hunter.id);
    if(expire){
      await room.advance(10000);
      await page.waitForFunction(()=>/\b[1-5] s$/.test(document.querySelector('#day').textContent));
      assert.ok(await witness.evaluate(id=>window.sceneTest.project(id).visible,hunter.id));
      await room.next(wolf);
      assert.equal(wolf.state.game.players.filter(p=>!p.alive).length,1);
      assert.ok(wolf.state.game.events.some(e=>e.text.includes('pas tiré')));
    }else{
      await shot(witness,'temoin');
      const targets=room.clients.filter(c=>role(c)==='villager').map(c=>c.id);
      const point=await page.waitForFunction(ids=>{
        for(const id of ids){
          const p=window.sceneTest.project(id);
          if(!p.visible)continue;
          const x=Math.round(p.x),y=Math.round(p.y)+80;
          if(document.elementFromPoint(x,y)?.id==='world'&&window.sceneTest.hit(x,y)===id)return {x,y,id};
        }
      },targets);
      const {x,y,id}=await point.jsonValue();
      await page.mouse.move(x,y);
      await page.waitForFunction(()=>document.querySelector('#world').style.cursor==='pointer');
      assert.ok(await page.evaluate(()=>!document.pointerLockElement));
      await shot(page,'visee');
      await page.mouse.click(x,y);
      await waitFor(()=>wolf.state.game.phase!=='hunter','résolution du clic');
      assert.equal(wolf.state.game.players.find(p=>p.id===id).alive,false);
      assert.ok(await page.evaluate(()=>!document.pointerLockElement));
    }
    assert.equal(wolf.state.game.phase,'captain');
    await page.waitForSelector('body.departed',{state:'attached'});
    await witness.waitForFunction(id=>!window.sceneTest.project(id).visible,hunter.id);
    assert.deepEqual([...errors,...room.clients.flatMap(c=>c.errors)],[]);
    console.log('✓ Chasseur WebGL • '+(expire?'expiration sans cible':'clic direct sans verrouillage'));
  }finally{
    await Promise.all(pages.map(p=>p.close()));
    room.close();
  }
}

try{await scenario(false);await scenario(true);}
finally{await browser.close();}
