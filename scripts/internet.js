// A fresh, loopback-only instance per evening. No tunnel into the LAN game.
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes, createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { mkdir, readFile, mkdtemp, rename, rm } from 'node:fs/promises';
import { setTimeout as pause } from 'node:timers/promises';
import { createServer } from 'node:net';
import WebSocket from 'ws';

async function client() {
  if (process.env.CLOUDFLARED) return process.env.CLOUDFLARED;
  if (spawnSync('cloudflared',['--version'],{stdio:'ignore'}).status===0) return 'cloudflared';
  if (process.platform!=='darwin'||process.arch!=='arm64')
    throw Error('Installe cloudflared depuis Cloudflare puis relance le jeu.');
  const dir=join(homedir(),'Library','Caches','Boisbrume');
  const exe=join(dir,'cloudflared-2026.12.0');
  if(spawnSync(exe,['--version'],{stdio:'ignore'}).status===0)return exe;
  console.log('Premier lancement · téléchargement de cloudflared depuis sa publication officielle.');
  await mkdir(dir,{recursive:true,mode:0o700});
  const temp=await mkdtemp(join(dir,'install-'));
  try{
    const file=join(temp,'client.tgz');
    const url='https://github.com/cloudflare/cloudflared/releases/download/2026.12.0/cloudflared-darwin-arm64.tgz';
    if(spawnSync('/usr/bin/curl',['-fsSL','--max-time','120','--proto','=https',url,'-o',file]).status!==0)
      throw Error('Téléchargement impossible. Vérifie ta connexion ou installe cloudflared.');
    const digest=createHash('sha256').update(await readFile(file)).digest('hex');
    if(digest!=='898c3fbb9660b56c1badc03e9cb978e9c503c206dc9ce611126da681de726d60')
      throw Error('Archive de cloudflared non reconnue. Installation annulée.');
    if(spawnSync('/usr/bin/tar',['-xzf',file,'-C',temp,'cloudflared']).status!==0)
      throw Error('Impossible d’extraire cloudflared.');
    await rename(join(temp,'cloudflared'),exe);
  }finally{await rm(temp,{recursive:true,force:true});}
  return exe;
}
let tunnel, game, reserved, stopping=false;
const stopped=new AbortController();
function stop(reason){
  if(stopping)return;
  stopping=true;
  stopped.abort();
  reserved?.close();
  if(reason){console.error(reason);process.exitCode=1;}
  game?.kill();tunnel?.kill();
  setTimeout(()=>{game?.kill('SIGKILL');tunnel?.kill('SIGKILL');},3000).unref();
}
// Keep diagnostics useful without printing Cloudflare credentials, URLs or response bodies.
function diagnosis(log,exit){
  if(/\b429\b|too many requests|rate limit/i.test(log))return 'Cloudflare limite les demandes (429). Attends quelques minutes avant de réessayer.';
  if(/no such host|lookup .*:|name resolution/i.test(log))return 'Le Mac ne parvient pas à résoudre le nom de Cloudflare (DNS).';
  if(/x509|certificate verify failed/i.test(log))return 'Le Mac ne peut pas vérifier le certificat de Cloudflare.';
  if(/timeout|deadline exceeded|timed out/i.test(log))return 'Cloudflare n’a pas répondu à temps.';
  if(/connection refused|network is unreachable|no route to host/i.test(log))return 'Connexion à Cloudflare impossible depuis ce réseau.';
  const status=log.match(/(?:status(?: code)?|HTTP(?:\/\d(?:\.\d)?)?)\D{0,8}([45]\d\d)\b/i)?.[1];
  if(status)return 'Cloudflare a renvoyé une erreur HTTP '+status+'.';
  if(/failed to request quick tunnel|failed to unmarshal/i.test(log))return 'Cloudflare n’a pas fourni de lien temporaire valide.';
  return 'cloudflared s’est arrêté ('+exit+').';
}
function requestTunnel(executable,local){
  return new Promise((resolve,reject)=>{
    const child=spawn(executable,['tunnel','--no-autoupdate','--protocol','http2','--url',local],
      {stdio:['ignore','pipe','pipe']});
    tunnel=child;
    let log='',url,ready=false,expired=false;
    const timer=setTimeout(()=>{
      expired=true;
      child.kill('SIGKILL');
    },45000);
    function read(chunk){
      log=(log+chunk).slice(-8192);
      if(ready||expired||stopping)return;
      url??=log.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i)?.[0];
      // The URL can be printed before the connection to the edge fails.
      if(url&&/Registered tunnel connection/i.test(log)){
        ready=true;
        clearTimeout(timer);
        resolve(url);
      }
    }
    child.stderr.on('data',read);
    child.stdout.on('data',read);
    child.once('error',error=>{
      clearTimeout(timer);
      reject(error);
    });
    child.once('close',(code,signal)=>{
      clearTimeout(timer);
      const reason=expired?'Cloudflare n’a pas établi le tunnel en 45 secondes.':diagnosis(log,signal||'code '+code);
      if(ready)stop('Tunnel interrompu. '+reason+' Relance la soirée pour créer un nouveau lien.');
      else reject(Error(reason));
    });
  });
}
async function startTunnel(executable,local){
  for(let attempt=1;attempt<=3;attempt++){
    stopped.signal.throwIfAborted();
    console.log('Connexion à Cloudflare · tentative '+attempt+'/3');
    try{return await requestTunnel(executable,local);}
    catch(error){
      if(stopping||attempt===3||error.code==='ENOENT'||error.code==='EACCES'||error.message.includes('(429)'))throw error;
      const seconds=attempt===1?3:8;
      console.log(error.message+' Nouvel essai dans '+seconds+' s.');
      await pause(seconds*1000,undefined,{signal:stopped.signal});
    }
  }
}
async function checkWebSocket(url){
  await new Promise((resolve,reject)=>{
    const ws=new WebSocket(url.replace(/^https:/,'wss:')+'/ws',{origin:url,handshakeTimeout:5000});
    function cancel(){ws.terminate();}
    function finish(){
      stopped.signal.removeEventListener('abort',cancel);
    }
    ws.once('open',()=>{finish();resolve();ws.close();});
    ws.on('error',error=>{finish();reject(error);});
    stopped.signal.addEventListener('abort',cancel,{once:true});
  });
}
process.once('SIGINT',()=>stop());
process.once('SIGTERM',()=>stop());
process.once('SIGHUP',()=>stop());
try{
  const executable=await client();
  stopped.signal.throwIfAborted();
  reserved=createServer(socket=>socket.destroy());
  await new Promise((ok,fail)=>reserved.once('error',fail).listen(0,'127.0.0.1',ok));
  const port=reserved.address().port;
  const local='http://127.0.0.1:'+port;
  const secret=randomBytes(24).toString('hex');
  const publicURL=await startTunnel(executable,local);
  await new Promise(ok=>reserved.close(ok));
  reserved=null;
  if(stopping)throw Error('Lancement interrompu.');
  game=spawn(process.execPath,['server.js'],{cwd:new URL('../',import.meta.url),
    env:{...process.env,HOST:'127.0.0.1',PORT:String(port),HTTPS_KEY:'',HTTPS_CERT:'',PUBLIC_ORIGIN:publicURL,HOST_SECRET:secret},
    stdio:['ignore','ignore','inherit','ipc']});
  game.once('exit',()=>stop(stopping?null:'Serveur de jeu arrêté.'));
  game.once('error',e=>stop(e.message));
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Le serveur ne répond pas.')),12000);
    timer.unref();
    game.once('message',value=>{clearTimeout(timer);if(value?.ready)resolve();else reject(Error('Démarrage incomplet.'));});
    game.once('exit',()=>reject(Error('Le serveur a quitté.')));
  });
  if(stopping)throw Error('Lancement interrompu.');
  const url=local+'/#hote='+secret;
  console.log('Prépare ton salon dans le navigateur. La vérification du lien Internet prend quelques instants.');
  if(process.env.NO_OPEN || process.platform!=='darwin' || spawnSync('open',[url]).status!==0)
    console.log('Hôte privé · '+url);
  // Give the newly allocated hostname time to propagate before the first lookup.
  await pause(45000,undefined,{signal:stopped.signal});
  for(let n=0;!stopping;n++){
    try{
      const signal=AbortSignal.any([stopped.signal,AbortSignal.timeout(5000)]);
      const r=await fetch(publicURL+'/health',{signal,cache:'no-store',redirect:'error'});
      if(r.ok && (await r.text())==='Boisbrume'){
        await checkWebSocket(publicURL);
        if(game.connected)game.send({linkStatus:'verified'});
        console.log('Accès HTTPS et WebSocket vérifié. Partage le lien du salon avec tes amis.');
        break;
      }
    }catch(error){
      const code=error?.cause?.code||error?.code;
      if(n===0&&!stopping)console.log(code==='ENOTFOUND'||code==='EAI_AGAIN'
        ?'Adresse temporaire encore introuvable (DNS). Nouvelle vérification automatique en cours.'
        :'Vérification en cours · '+(code||'en attente'));
    }
    if(n===2&&!stopping){
      if(game.connected)game.send({linkStatus:'unverified'});
      console.log('Accès Internet non confirmé sur ce Mac. Attends la confirmation avant de partager le lien.');
      console.log('Le serveur reste disponible. Ctrl+C ferme le salon et le tunnel.');
    }
    if(n===12&&!stopping)console.log('Le lien reste non vérifié. Nouvel essai chaque minute. Ctrl+C permet de quitter et de relancer la soirée.');
    await pause(n<2?5000:n<12?15000:60000,undefined,{signal:stopped.signal});
  }
}catch(error){stop(error.message);}
