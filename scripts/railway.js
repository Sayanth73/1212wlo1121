// Mac launcher. Keep the project link outside the repo and the host key in Railway.
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync} from 'node:fs';
import {homedir, tmpdir} from 'node:os';
import {join} from 'node:path';
import {createInterface} from 'node:readline/promises';
import {setTimeout as delay} from 'node:timers/promises';

const root=join(import.meta.dirname,'..');
const home=join(homedir(),'Library','Application Support','Boisbrume','Railway');
const file=join(home,'project.json');
const service='boisbrume';
process.umask(0o077);
mkdirSync(home,{recursive:true});
const state=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{};
const save=()=>writeFileSync(file,JSON.stringify(state),{mode:0o600});

function run(cmd,args,{cwd=home,input,privateOutput=false}={}){
  const result=spawnSync(cmd,args,{cwd,encoding:'utf8',input,stdio:['pipe','pipe','pipe']});
  if(result.status!==0){
    if(!privateOutput&&result.stderr)console.error(result.stderr.trim());
    throw Error('Échec de '+cmd+' '+args[0]+'. Vérifie la connexion et le projet Railway.');
  }
  return result.stdout.trim();
}
function rail(args,opts){return run('railway',args,opts)}
function json(args,opts){return JSON.parse(rail([...args,'--json'],opts))}

async function chooseWorkspace(){
  const {workspaces}=json(['whoami']);
  if(!workspaces?.length)throw Error('Aucun espace Railway trouvé.');
  console.log('Choisis uniquement un espace Free ou Trial avec du crédit disponible.');
  console.log('Vérifie ton offre sur https://railway.com/dashboard avant de continuer.');
  workspaces.forEach((w,i)=>console.log('  '+(i+1)+' · '+w.name));
  const rl=createInterface({input:process.stdin,output:process.stdout});
  try{
    const n=await rl.question('Numéro de ton espace gratuit (Entrée pour quitter) › ');
    return workspaces[Number(n)-1];
  }finally{rl.close()}
}

function upload(target){
  const dir=mkdtempSync(join(tmpdir(),'boisbrume-publish-'));
  try{
    const archive=join(dir,'game.tar');
    run('git',['archive','-o',archive,'HEAD','--','Dockerfile','.dockerignore','railway.json','package.json',
      'package-lock.json','server.js','engine.js','engine-v2.js','communications.js','config.js','voice-router.js','public'],{cwd:root});
    const snapshot=join(dir,'live');
    mkdirSync(snapshot);
    // Preserve tracked read permissions for the unprivileged Docker user.
    run('tar',['-xpf',archive,'-C',snapshot]);
    rail(['up',snapshot,'--path-as-root',...target,'--detach','--message','Boisbrume V3']);
  }finally{rmSync(dir,{recursive:true,force:true})}
}

async function start(){
  if(!state.id){
    const workspace=await chooseWorkspace();
    if(!workspace){console.log('Aucun projet créé.');return}
    const project=json(['init','--name','Boisbrume V3','--workspace',workspace.id]);
    if(!project.id)throw Error('Railway n’a pas renvoyé le projet.');
    state.id=project.id;
    save();
  }
  if(json(['status']).id!==state.id)throw Error('Le projet Railway lié a changé. Vérifie le lien avant de continuer.');
  const target=['--service',service,'--project',state.id,'--environment','production'];
  if(!state.created){
    rail(['add','--service',service,'--json']);
    state.created=true;
    save();
  }
  if(!state.origin){
    rail(['variable','set','PORT=4174','--skip-deploys',...target]);
    const result=json(['domain','--port','4174',...target]);
    const name=result.domain?.domain??result.domain;
    if(typeof name!=='string')throw Error('Railway n’a pas fourni de domaine.');
    const url=new URL(name.startsWith('https://')?name:'https://'+name);
    if(url.protocol!=='https:'||!url.hostname.endsWith('.railway.app'))throw Error('Domaine Railway inattendu.');
    state.origin=url.origin;
    save();
  }
  let {HOST_SECRET:key}=json(['variable','list',...target],{privateOutput:true});
  if(!key&&!state.sent){
    key=randomBytes(32).toString('hex');
    rail(['variable','set','HOST_SECRET','--stdin','--skip-deploys',...target],{input:key,privateOutput:true});
  }
  if(!key||key.length<24)throw Error('Clé hôte indisponible. Vérifie HOST_SECRET dans le service.');
  if(!state.sent||process.argv.includes('--deploy')){
    console.log('Publication de Boisbrume V3…');
    upload(target);
    state.sent=true;
    save();
  }
  console.log('Vérification du serveur '+state.origin+'…');
  for(let i=0;i<60;i++){
    const response=await fetch(state.origin+'/health',{signal:AbortSignal.timeout(4500),redirect:'error'}).catch(()=>null);
    if(response?.ok && await response.text()==='Boisbrume'){
      const vars=json(['variable','list',...target],{privateOutput:true});
      if('https://'+vars.RAILWAY_PUBLIC_DOMAIN!==state.origin || vars.HOST_SECRET!==key)
        throw Error('Le domaine ou la clé a changé. Vérifie le service avant d’ouvrir le salon.');
      console.log('Boisbrume est en ligne. Utilise « Inviter » depuis le village pour partager le salon.');
      const input='open location "'+state.origin+'/#hote='+encodeURIComponent(key)+'"';
      run('/usr/bin/osascript',['-'],{input,privateOutput:true});
      return;
    }
    await delay(3000);
  }
  throw Error('Le service ne répond pas encore. Consulte le déploiement Railway, puis relance ce fichier.');
}
start().catch(error=>{
  console.error(error instanceof SyntaxError?'Réponse inattendue de Railway.':error.message);
  process.exitCode=1;
});
