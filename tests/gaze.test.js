import test from 'node:test';
import assert from 'node:assert/strict';
import {salon,waitFor} from '../scripts/recette/salon.js';

test('Regards publics synchronisés, bornés et effacés à la phase suivante', {timeout:20000}, async()=>{
  const s=await salon();
  try{
    const host=await s.open(['Aline','Basile','Clara','David'],{
      counts:{wolf:1,villager:3},map:'bois',placement:'ordered',fill:false,
      autoStart:false,fast:true,relay:false,maskedVoices:false,weather:'clear',freeSpectate:false,
    });
    const guests=s.clients.slice(1);
    for(const c of s.clients){
      c.looks=[];
      c.ws.on('message',data=>{
        const message=JSON.parse(String(data));
        if(message.type==='look')c.looks.push(message);
      });
    }
    host.send({type:'start',fast:true});
    await waitFor(()=>host.state.game,'partie démarrée');
    const roleAt=host.state.game.phaseStartedAt;
    host.send({type:'look',yaw:1,pitch:.2,phaseStartedAt:roleAt});
    await new Promise(resolve=>setTimeout(resolve,120));
    assert.equal(guests[0].looks.length,0,'aucun regard pendant la distribution');
    for(let n=0;n<20&&!['vote','captain','tiebreak'].includes(host.state.game.phase);n++)await s.next(host);
    assert.ok(['vote','captain','tiebreak'].includes(host.state.game.phase));
    const at=host.state.game.phaseStartedAt;
    host.send({type:'look',yaw:1,pitch:.2,phaseStartedAt:roleAt});
    await new Promise(resolve=>setTimeout(resolve,120));
    assert.equal(guests[0].looks.length,0,'ancien tour ignoré');
    host.send({type:'look',yaw:12,pitch:5,phaseStartedAt:at});
    await waitFor(()=>guests.every(c=>c.looks.length===1),'regard transmis');
    assert.equal(guests[0].looks[0].yaw,Math.PI);
    assert.equal(guests[0].looks[0].pitch,.75);
    assert.equal(guests[0].looks[0].phaseStartedAt,at);
    assert.equal(guests[0].looks[0].id,host.id);
    host.send({type:'look',yaw:0,pitch:0,phaseStartedAt:at});
    await new Promise(resolve=>setTimeout(resolve,60));
    assert.equal(guests[0].looks.length,1,'débit limité');
    await waitFor(()=>guests[0].state.players.find(p=>p.id===host.id)?.looking,'instantané sauvegardé');
    const current=guests[0].state.players.find(p=>p.id===host.id);
    assert.equal(current.gaze,Math.PI);
    assert.equal(current.pitch,.75);
    const resumed=await s.client({type:'resume',code:host.session.code,token:host.session.token});
    assert.equal(resumed.id,host.id);
    assert.equal(resumed.state.players.find(p=>p.id===host.id).looking,false,'reconnexion sans ancien regard');
    host.send({type:'look',yaw:1,pitch:0,phaseStartedAt:at});
    await new Promise(resolve=>setTimeout(resolve,120));
    assert.equal(guests[0].looks.length,1,'ancienne connexion exclue');
    await s.next(resumed);
    await waitFor(()=>!guests[0].state.players.find(p=>p.id===host.id)?.looking,'regard effacé');
    assert.equal(guests[0].state.players.find(p=>p.id===host.id).gaze,0);
  }finally{s.close();}
});
