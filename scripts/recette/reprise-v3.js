import assert from 'node:assert/strict';
import {salon,waitFor} from './salon.js';
import {getLook} from '../../public/appearance.js';

// Simulated sockets and a clock controlled by the parent process. This is a
// local protocol recipe. It never records names, speech or resume tokens.
const checks=[];
async function exercise(size){
  const room=await salon();
  try{
    const looks=Array.from({length:size},(_,seat)=>getLook(seat,null));
    const host=await room.client({type:'create',name:'Joueur0',appearance:looks[0]});
    const code=host.session.code;
    const clients=[host];
    const config={counts:{wolf:2,villager:size-2},map:'bois',weather:'storm',freeSpectate:true,
      placement:'random',fill:false,fast:false,autoStart:false,relay:false,maskedVoices:false};
    host.send({type:'configure',config});
    await waitFor(()=>host.state?.config.weather==='storm','météo de salon');
    for(let i=1;i<size;i++)clients.push(await room.client({type:'join',code,name:'Joueur'+i,appearance:looks[i]}));
    await waitFor(()=>clients.every(c=>c.state?.players.length===size),'salon complet',10000);
    const original=new Map(host.state.players.map(p=>[p.id,{name:p.name,appearance:p.appearance}]));
    assert.equal(host.state.config.freeSpectate,true);
    assert.equal(new Set(host.state.players.map(p=>p.id)).size,size);
    for(const p of host.state.players)assert.deepEqual(p.appearance,looks[Number(p.name.slice(6))]);

    host.send({type:'start'});
    await waitFor(()=>clients.every(c=>c.state?.game?.phase==='role'),'partie démarrée',10000);
    const firstMatch=host.state.matchId;
    assert.ok(firstMatch);
    assert.equal(new Set(clients.map(c=>c.state.game.me.id)).size,size);
    for(const c of clients){
      const view=c.state;
      assert.equal(view.matchId,firstMatch);
      assert.equal(view.game.players.length,size);
      assert.equal(view.game.me.id,view.me);
      for(const p of view.game.players){
        assert.equal(p.appearance,undefined,'la fiche publique reste dans le paquet membre');
        if(p.id!==view.me)assert.equal(p.role,undefined,'aucun rôle adverse avant révélation');
        assert.deepEqual(view.players.find(m=>m.id===p.id)?.appearance,original.get(p.id)?.appearance);
      }
    }
    checks.push(`${size} joueurs et apparences synchronisés`);

    // A disconnected host yields control immediately while retaining a seat.
    host.ws.terminate();
    await waitFor(()=>clients[1].state?.host===clients[1].id &&
      clients[1].state.players.find(p=>p.id===host.id)?.online===false,'migration de l’hôte');
    assert.equal(clients[1].state.players.length,size);
    await room.advance(5000);
    const hostBack=await room.client({type:'resume',code,token:host.session.token});
    await waitFor(()=>clients[1].state.players.find(p=>p.id===host.id)?.online===true,'retour après cinq secondes');
    assert.equal(hostBack.id,host.id);
    assert.equal(hostBack.state.host,clients[1].id,'l’hôte de remplacement garde le contrôle');
    assert.equal(hostBack.state.players.length,size);
    hostBack.send({type:'stop'});
    await waitFor(()=>hostBack.errors.length===1,'ancien hôte sans commande');
    assert.ok(hostBack.state.game,'une commande non autorisée ne termine pas la partie');
    checks.push(`${size} joueurs, migration et reprise à cinq secondes`);

    // A competing tab replaces the socket, without creating another player.
    const secondTab=await room.client({type:'resume',code,token:host.session.token});
    await waitFor(()=>hostBack.ws.readyState===3,'ancien onglet fermé');
    assert.equal(secondTab.id,host.id);
    assert.equal(secondTab.state.players.length,size);
    assert.equal(new Set(secondTab.state.players.map(p=>p.id)).size,size);
    checks.push(`${size} joueurs, deux onglets sans siège doublé`);

    secondTab.ws.terminate();
    await waitFor(()=>clients[1].state.players.find(p=>p.id===host.id)?.online===false,'deuxième coupure');
    await room.advance(30000);
    const afterThirty=await room.client({type:'resume',code,token:host.session.token});
    assert.equal(afterThirty.id,host.id);
    assert.equal(afterThirty.state.players.length,size);
    assert.equal(afterThirty.state.players.find(p=>p.id===host.id)?.online,true);
    for(const member of afterThirty.state.players)
      assert.deepEqual(member.appearance,original.get(member.id)?.appearance);
    checks.push(`${size} joueurs, reprise à trente secondes`);

    clients[1].send({type:'stop'});
    await waitFor(()=>clients[1].state?.game===null,'retour au salon');
    assert.equal(clients[1].state.config.weather,'storm');
    assert.equal(clients[1].state.config.freeSpectate,true);
    assert.equal(clients[1].state.players.length,size);
    assert.equal(clients[1].state.host,clients[1].id);
    assert.equal(clients[1].errors.length,0);
    checks.push(`${size} joueurs, retour au salon avec règles conservées`);
  }finally{room.close();}
}

for(const size of [10,20])await exercise(size);
for(const check of checks)console.log('✓ '+check);
console.log('Recette V3 locale passée. Les essais humains sur plusieurs réseaux restent à faire.');
