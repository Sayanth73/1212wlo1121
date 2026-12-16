// Captures genuine individual views delivered by the server to scripted clients.
// Run with node scripts/recette/sequence.js /tmp/sequence.json
import {salon,waitFor} from './salon.js';
import {writeFile} from 'node:fs/promises';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';

const names=['Camille','Yanis','Lou','Lina','Malo','Sofia','Théo','Iris','Ana','Jules','Eli','Inès','Jade','Léon','Rose','Mila','Ava','Luc','Tom','Lise'];
const frames={};
async function match(map,counts,scenario){
  const s=await salon();
  try{
    const n=Object.values(counts).reduce((a,b)=>a+b,0);
    const host=await s.open(names.slice(0,n),{counts,map,placement:'ordered'});
    const role=id=>s.clients.find(c=>c.state.game.me.role===id);
    const take=(name,c=host)=>{frames[name]=c.state;};
    const act=async(c,target,type='vote')=>{
      const prior=c.states;
      c.send({type:'act',phase:c.state.game.phase,turn:c.state.game.turn,action:{type,target:target?.id}});
      await waitFor(()=>c.errors.length||c.states>prior,'action '+type);
      await sleep(45);
      assert.deepEqual(c.errors,[]);
    };
    const chat=async(c,channel,text)=>{
      c.send({type:'chat',channel,text});
      await waitFor(()=>c.errors.length||c.state.chat.at(-1)?.text===text,'message '+channel);
      assert.deepEqual(c.errors,[]);
      await sleep(40);
    };
    const go=async phase=>{
      for(let i=0;i<25;i++){
        if(host.state.game.phase===phase)return;
        if(host.state.game.phase==='ended')break;
        await s.next();
      }
      throw Error(phase+' introuvable après '+host.state.game.phase);
    };
    if(map==='neige')take('salon');
    host.send({type:'start'});
    await waitFor(()=>s.clients.every(c=>c.state.game),'lancement');
    await scenario({s,host,role,take,act,chat,go});
    assert.deepEqual(s.clients.flatMap(c=>c.errors),[]);
  }finally{s.close();}
}

await match('neige',{wolf:1,black:1,girl:1,medium:1,cupid:1,guard:1,detective:1,priest:1,raven:1,angel:1,villager:1,vampire:1},
async({s,role,take,act,chat,go})=>{
  const wolf=role('wolf'),black=role('black'),girl=role('girl'),guard=role('guard'),cupid=role('cupid'),victim=role('villager'),
    detective=role('detective'),priest=role('priest'),medium=role('medium'),vampire=role('vampire'),raven=role('raven');
  take('role',cupid);
  await go('cupid');take('cupid',cupid);
  await act(cupid,guard);take('pair',cupid);
  await act(cupid,detective);
  await go('guard');
  await chat(guard,'lovers','On se protège cette nuit ?');
  await chat(detective,'lovers','Oui. Je vais comparer deux suspects.');
  assert.equal(wolf.state.chat.length,0);
  take('lovers',guard);await act(guard,detective);
  await go('detective');await act(detective,wolf);take('detective',detective);
  await act(detective,raven);take('comparison',detective);
  await go('wolves');
  await chat(wolf,'wolves','On vise '+victim.state.game.me.name+' ?');
  await chat(black,'wolves','D’accord. Je garde mon pouvoir.');
  await act(wolf,victim);await act(black,victim);take('wolves',wolf);take('girl',girl);
  assert.equal(girl.state.chat.at(-1).speaker,'anonymous');
  await go('black');take('black',black);await act(black,null,'pass');
  await go('vampires');await act(vampire,guard);take('vampires',vampire);
  await go('raven');take('converted',guard);take('raven',raven);await act(raven,wolf);
  await go('dawn');take('dawn',detective);
  assert.equal(victim.state.game.me.alive,false);
  await go('captain');
  for(const c of [wolf,detective,girl,medium,raven])await act(c,detective);
  take('captain',girl);
  await go('vote');take('marked',wolf);
  for(const c of [medium,guard,raven])await act(c,wolf);
  take('vote',detective);take('danger',wolf);
  await go('voteResult');take('result',detective);
  await go('detective');
  await chat(medium,'dead','Vous m’entendez ?');
  await chat(victim,'dead','Oui. Je suis tombé la première nuit.');
  take('medium',medium);take('dead',victim);
  await go('priest');take('priest',priest);await act(priest,victim);
  await go('wolves');await act(black,girl);await go('black');await act(black,null,'infect');
  await go('dawn');take('revived',victim);take('infected',girl);
  assert.equal(victim.state.game.me.alive,true);
});
await match('automne',{wolf:1,angel:1,seer:1,witch:1,guard:1,villager:2,hunter:1},
async({s,role,take,act,go})=>{
  const angel=role('angel'),guard=role('guard');
  await go('captain');take('autumn',angel);
  await act(guard,guard);await act(angel,guard);
  await go('vote');
  const others=s.clients.filter(c=>c!==guard&&c!==angel);
  await act(others[0],angel);await act(others[1],others[2]);take('tie',guard);
  await go('tiebreak');take('tiebreak',guard);
  await act(guard,angel);await go('ended');take('end',angel);
  assert.ok(angel.state.game.winners.includes(angel.id));
});
await match('bois',{wolf:4,villager:16},async({go,act,take,s})=>{
  await go('captain');
  for(const c of s.clients.slice(1,5))await act(c,s.clients[10]);
  take('twenty');
});
await writeFile(process.argv[2],JSON.stringify(frames));
console.log('Séquences disponibles',Object.keys(frames).join(' '));
