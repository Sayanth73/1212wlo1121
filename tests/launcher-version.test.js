import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { appendFile, cp, mkdtemp, readdir, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';

test('La version de /health reste celle du démarrage après remplacement des sources', {timeout:10000}, async t=>{
  const root=join(import.meta.dirname,'..');
  const cwd=await mkdtemp(join(tmpdir(),'boisbrume-'));
  t.after(()=>rm(cwd,{recursive:true,force:true}));
  for(const name of await readdir(root)){
    if(name==='public'||name.endsWith('.js')||/^package(-lock)?\.json$/.test(name))
      await cp(join(root,name),join(cwd,name),{recursive:true});
  }
  await symlink(join(root,'node_modules'),join(cwd,'node_modules'),'dir');
  const fingerprint=()=>execFileSync(process.execPath,['server.js','--fingerprint'],{cwd,encoding:'utf8'}).trim();
  const initial=fingerprint();
  assert.match(initial,/^[a-f0-9]{64}$/);
  const child=spawn(process.execPath,['server.js'],{cwd,env:{HOST:'127.0.0.1',PORT:'0'},stdio:['ignore','pipe','inherit']});
  t.after(async ()=>{
    if(child.exitCode===null && !child.signalCode){
      const exited=once(child,'exit');
      child.kill();
      await exited;
    }
  });
  const [message]=await once(child.stdout,'data',{signal:AbortSignal.timeout(5000)});
  const port=String(message).match(/localhost:(\d+)/)[1];
  const url='http://127.0.0.1:'+port+'/health';
  const response=await fetch(url);
  assert.equal(await response.text(),'Boisbrume');
  assert.equal(response.headers.get('X-Boisbrume-Version'),initial);
  await appendFile(join(cwd,'public/app.js'),'\n// nouvelle interface');
  const next=fingerprint();
  assert.notEqual(next,initial);
  await appendFile(join(cwd,'engine.js'),'\n// nouvelles règles');
  assert.notEqual(fingerprint(),next);
  const old=await fetch(url,{method:'HEAD'});
  assert.equal(old.headers.get('X-Boisbrume-Version'),initial);
});
