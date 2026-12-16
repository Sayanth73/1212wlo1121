import {fork} from 'node:child_process';
import {once} from 'node:events';
import WebSocket from 'ws';
import {setTimeout as sleep} from 'node:timers/promises';

export async function waitFor(check,description='état attendu',ms=5000){
  const until=Date.now()+ms;
  while(Date.now()<until){
    const found=check();if(found)return found;
    await sleep(12);
  }
  throw Error('Délai dépassé • '+description);
}

export async function salon(){
  const child=fork(new URL('./horloge.js',import.meta.url),[],{
    silent:true,env:{...process.env,HOST:'127.0.0.1',PORT:'0',HTTPS_KEY:'',HTTPS_CERT:''}
  });
  let url,err='';
  child.stderr.on('data',b=>{err+=b;process.stderr.write(b);});
  child.stdout.on('data',b=>{const port=String(b).match(/localhost:(\d+)/)?.[1];if(port)url='http://127.0.0.1:'+port;});
  const clients=[];
  function close(){
    for(const c of clients)c.ws.terminate();
    child.kill();
  }
  try{await waitFor(()=>{if(child.exitCode!=null)throw Error(err);return url;},'démarrage');}
  catch(e){close();throw e;}
  async function advance(n){
    const done=once(child,'message');
    child.send({advance:n});
    await done;
  }
  async function client(message){
    const ws=new WebSocket(url.replace('http:','ws:')+'/ws',{origin:url});
    const c={ws,audio:[],errors:[],signals:[],states:0,send:obj=>ws.send(JSON.stringify(obj))};
    clients.push(c);
    ws.on('message',(b,binary)=>{
      if(binary){c.audio.push(b);return;}
      const msg=JSON.parse(b);
      if(msg.type==='error')c.errors.push(msg.message);
      if(msg.type==='session'){c.id=msg.id;c.session=msg;}
      if(msg.type==='state'){c.state=msg;c.states++;}
      if(msg.type==='voice')c.signals.push(msg);
      if(msg.type==='left')c.left=true;
    });
    await once(ws,'open');
    c.send(message);
    await waitFor(()=>c.state||c.errors.length,'connexion');
    return c;
  }
  async function open(names,config){
    const host=await client({type:'create',name:names[0]});
    const code=host.session.code;
    host.send({type:'configure',config});
    await waitFor(()=>host.states>=2||host.errors.length,'configuration');
    if(host.errors.length)throw Error(host.errors.join());
    for(const name of names.slice(1))await client({type:'join',code,name});
    await waitFor(()=>host.state.players.length===names.length,'participants');
    return host;
  }
  async function next(c=clients[0]){
    const g=c.state.game;
    await advance(Math.max(0,g.phaseEndsAt-c.state.now)+100);
    await waitFor(()=>c.state.game?.phaseStartedAt!==g.phaseStartedAt,'fin de '+g.phase);
    await sleep(20);
    return c.state.game;
  }
  return {clients,client,open,advance,next,close,url};
}
