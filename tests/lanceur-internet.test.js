import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {waitFor} from '../scripts/recette/salon.js';

async function launch(t,source){
  const dir=await mkdtemp(join(tmpdir(),'boisbrume-tunnel-'));
  const executable=join(dir,'cloudflared');
  await writeFile(executable,'#!/bin/sh\n'+source,{mode:0o700});
  const child=spawn(process.execPath,[fileURLToPath(new URL('../scripts/internet.js',import.meta.url))],
    {env:{...process.env,CLOUDFLARED:executable,NO_OPEN:'1'}});
  let out='';
  const read=data=>{out+=String(data);};
  child.stderr.on('data',read);child.stdout.on('data',read);
  const closed=once(child,'close');
  t.after(async()=>{
    if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');
    await rm(dir,{recursive:true,force:true});
  });
  return {child,closed,output:()=>out};
}

test('Un refus de Cloudflare libère le port et termine le lanceur sans divulguer les journaux', {timeout:5000},async t=>{
  const run=await launch(t,'echo "HTTP 429 Too Many Requests token=private-test" >&2\nexit 1');
  assert.deepEqual(await run.closed,[1,null]);
  assert.match(run.output(),/429/);
  assert.doesNotMatch(run.output(),/private-test|tentative 2|Hôte privé/);
});

test('Une adresse annoncée avant un échec est abandonnée et le second tunnel démarre', {timeout:12000},async t=>{
  const run=await launch(t,`
    if [ ! -e "$0.done" ]; then
      touch "$0.done"
      echo "https://obsolete.trycloudflare.com" >&2
      echo "ERR connection refused" >&2
      exit 1
    fi
    echo "https://nouveau.trycloudflare.com" >&2
    echo "Registered tunnel connection" >&2
    exec sleep 12
  `);
  await waitFor(()=>run.output().includes('Hôte privé'),'deuxième tentative',9000);
  assert.match(run.output(),/tentative 2\/3/);
  assert.equal(run.output().split('Hôte privé').length,2);
  run.child.kill('SIGINT');
  assert.deepEqual(await run.closed,[0,null]);
});

test('Ctrl+C pendant une attente de reconnexion ne laisse pas le lanceur bloqué', {timeout:5000},async t=>{
  const run=await launch(t,'echo "lookup api.trycloudflare.com: no such host" >&2\nexit 1');
  await waitFor(()=>run.output().includes('Nouvel essai'),'attente de reprise');
  run.child.kill('SIGINT');
  assert.deepEqual(await run.closed,[0,null]);
  assert.match(run.output(),/DNS/);
  assert.doesNotMatch(run.output(),/tentative 2/);
});
