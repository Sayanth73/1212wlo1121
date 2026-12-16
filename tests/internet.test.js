import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {spawn,spawnSync} from 'node:child_process';
import WebSocket from 'ws';
import {waitFor} from '../scripts/recette/salon.js';

test('Railway refuse de démarrer en mode local ou sans clé privée',()=>{
  const env={HOST:'127.0.0.1',PORT:'0',RAILWAY_ENVIRONMENT_ID:'test'};
  for(const [vars,error] of [
    [{},/domaine public/],
    [{RAILWAY_PUBLIC_DOMAIN:'partie.example.org'},/HOST_SECRET/],
    [{PUBLIC_ORIGIN:'https://partie.example.org',HOST_SECRET:'trop-court'},/HOST_SECRET/]
  ]){
    const result=spawnSync(process.execPath,['server.js'],{env:{...env,...vars},timeout:5000,encoding:'utf8'});
    assert.equal(result.status,1);
    assert.match(result.stderr,error);
  }
});

for(const railway of [false,true])
test((railway?'Railway':'Internet privé')+', invitation renouvelable et accès au salon', {timeout:16000},async t=>{
  const origin='https://partie.example.org';
  const hostSecret=randomBytes(24).toString('hex');
  const service=spawn(process.execPath,['server.js'],{env:{...process.env,
    PORT:'0',HOST:'127.0.0.1',HTTPS_KEY:'',HTTPS_CERT:'',HOST_SECRET:hostSecret,
    PUBLIC_ORIGIN:railway?'':origin,RAILWAY_PUBLIC_DOMAIN:railway?new URL(origin).host:'',
    RAILWAY_ENVIRONMENT_ID:railway?'test':''}});
  const sockets=[];
  t.after(()=>{for(const ws of sockets)ws.terminate();service.kill();});
  let port;
  service.stdout.on('data',data=>{port=String(data).match(/localhost:(\d+)/)?.[1]??port;});
  await waitFor(()=>port,'serveur');
  const url='http://127.0.0.1:'+port;
  const connect=async origin=>{
    const ws=new WebSocket('ws://127.0.0.1:'+port+'/ws',{origin});
    const c={states:[],errors:[],send:m=>ws.send(JSON.stringify(m))};
    ws.on('message',bytes=>{
      const m=JSON.parse(bytes);
      if(m.type==='error')c.errors.push(m.message);
      if(m.type==='state')c.states.push(m);
      if(m.type==='session')c.session=m;
    });
    sockets.push(ws);
    await once(ws,'open');
    return c;
  };
  const host=await connect(railway?origin:url),guest=await connect(origin);
  guest.send({type:'create',name:'Visiteur'});
  await waitFor(()=>guest.errors.length===1,'création réservée');
  host.send({type:'create',name:'Lise',hostSecret});
  await waitFor(()=>host.states.length,'salon');
  const current=()=>new URL(host.states.at(-1).inviteUrl);
  const first=current(),code=host.session.code;
  assert.equal(first.origin,origin);assert.equal(first.searchParams.get('salon'),code);
  assert.equal(first.hash.length>40,true);
  assert.ok(!host.states[0].inviteUrl.includes(hostSecret));
  const join=link=>guest.send({type:'join',name:'Noé',code,
    invitation:link&&new URLSearchParams(link.hash.slice(1)).get('invitation')});
  join();await waitFor(()=>guest.errors.length===2,'code seul refusé');
  host.send({type:'renewInvite'});
  await waitFor(()=>current().hash!==first.hash,'clé changée');
  join(first);await waitFor(()=>guest.errors.length===3,'ancien lien refusé');
  join(current());await waitFor(()=>guest.states.length,'nouveau lien reçu');
  assert.equal(guest.states[0].players.length,2);
  assert.equal(guest.states[0].internet,true);
  assert.equal(guest.states[0].linkStatus,'joined');
  assert.equal(guest.states[0].voiceRelay,true);
  assert.ok(!JSON.stringify(guest.states).includes(hostSecret));
  assert.ok(!JSON.stringify(guest.states).includes(host.session.token));
  const outsider=new WebSocket('ws://127.0.0.1:'+port+'/ws',{origin:'https://other.example.org'});
  sockets.push(outsider);
  await assert.rejects(once(outsider,'open'),/401/);
});
