// Voice permissions are computed from authoritative state. The browser can only
// request a private conversation with its own living, reciprocal partner.
import {randomBytes} from 'node:crypto';

const labels={lovers:'Amoureux',dead:'Défunts',day:'Village',lobby:'Salon',wolves:'Meute',vampires:'Vampires'};
const key=()=>randomBytes(4).readUInt32BE()||1;

export function routeVoices(room, grants) {
  const options=new Map(),game=room.game;
  const relay=!!(room.remote||room.config.relay||room.config.maskedVoices||room.members.length>8||
    (game&&room.config.counts.cupid));
  for(const m of room.members){
    const a=grants.get(m.id);
    if(!a||room.solo){m.audio=null;continue;}
    const masked=!!room.config.maskedVoices;
    const medium=masked&&a.player?.alive&&a.player.role==='medium'&&a.writing.includes('dead');
    const spy=masked&&a.listening==='Meute · écoute anonyme';
    const base=medium?'dead':a.voice;
    const pair=game?.phase!=='role'&&a.writing.includes('lovers') ? a.player.lover : null;
    if(!pair || game?.phase==='role')m.coupleVoice=false;
    const group=m.coupleVoice?'lovers':base;
    const listening=spy&&!m.coupleVoice;
    const partner=m.coupleVoice&&pair ? room.members.find(other=>other.id===pair&&other.ws&&other.coupleVoice) : null;
    const stamp=JSON.stringify([group,listening,medium,relay,masked,m.coupleVoice?pair:null,partner?.connection,m.connection]);
    const previous=m.audio;
    const route={group,base,medium,spy:listening,pair,relay,stamp,
      key:previous?.stamp===stamp?previous.key:key(),recipients:[]};
    if(previous?.stamp===stamp){route.ring=previous.ring;route.cursor=previous.cursor;}
    m.audio=route;
    options.set(m.id,route);
  }
  for(const [id,r] of options){
    const partner=options.get(r.pair);
    r.partnerWaiting=!!(r.group!=='lovers'&&partner?.pair===id&&partner.group==='lovers');
    r.peers=[];
    for(const [other,q] of options){
      if(id===other)continue;
      // The public roster must not disclose which pair is talking privately.
      if(r.group==='lovers'){
        if(r.pair!==other||q.pair!==id||q.group!=='lovers')continue;
      }else if(!r.group||q.base!==r.group||q.medium)continue;
      r.peers.push(other);
    }
  }
  for(const [id,r] of options){
    if(!r.relay||!r.group)continue;
    for(const m of room.members){
      const q=options.get(m.id);
      if(!q||m.id===id)continue;
      const masked=(q.spy&&r.group==='wolves')||(r.group==='dead'&&r.medium&&q.group==='dead');
      if(!masked&&!(r.group===q.group&&q.peers.includes(id)))continue;
      r.recipients.push({member:m,masked});
    }
  }
}
export function voiceState(m){
  const r=m.audio;
  if(!r)return {};
  return {canRelaySpeak:!!r.group&&(r.group!=='lovers'||r.peers.length===1),voiceRelay:r.relay,voiceKey:r.key,voiceChannel:r.group,voicePeers:r.peers,
    voiceLabel:labels[r.group]??null,voiceBase:r.base,canWhisper:!!r.pair,partnerWaiting:r.partnerWaiting,
    maskedListen:r.spy||r.group==='dead'&&!!m.ws?.room?.config.maskedVoices,
    maskedSpeaker:r.medium&&r.group==='dead'};
}
export function resetAudio(room){
  for(const m of room.members){m.audio=null;m.coupleVoice=false;m.maskId=null;}
}

function expand(byte){
  const n=~byte&255;
  const value=(((n&15)*8+132)<<((n>>4)&7))-132;
  return n&128?-value:value;
}
function compress(value){
  const v=Math.min(32635,Math.abs(Math.round(value)))+132;
  const exponent=Math.max(0,31-Math.clz32(v)-7);
  return ~( (value<0?128:0) | exponent<<4 | ((v>>(exponent+3))&15) )&255;
}
// A short overlapping pitch shifter runs on the server so the spy never
// receives the original samples. A familiar speaking style can still be recognised.
function disguise(m,input){
  const out=Buffer.allocUnsafe(640);
  const audio=m.audio;
  const ring=audio.ring??=new Float32Array(1024);
  let cursor=audio.cursor??0;
  for(let i=0;i<640;i++,cursor++){
    ring[cursor&1023]=expand(input[i]);
    const phase=(cursor%800)/800;
    const other=(phase+.5)%1;
    const blend=.5-.5*Math.cos(2*Math.PI*phase);
    const at=p=>{
      const shift=p*224;
      const step=Math.floor(shift);
      const t=shift-step;
      return ring[(cursor-step)&1023]*(1-t)+ring[(cursor-step-1)&1023]*t;
    };
    out[i]=compress(at(phase)*blend+at(other)*(1-blend));
  }
  audio.cursor=cursor;
  return out;
}
export function relayAudio(ws,frame){
  const m=ws.member, r=m?.audio;
  if(!r?.relay||!r.group||m.ws!==ws||frame.length!==644||frame.readUInt32BE()!==r.key)return;
  const samples=frame.subarray(4);
  let maskedSamples;
  for(const {member,masked} of r.recipients){
    const peer=member.ws;
    if(!peer||peer.room!==ws.room||peer.readyState!==1||peer.bufferedAmount>64000)continue;
    const packet=Buffer.allocUnsafe(660);
    packet.writeUInt32BE(member.audio.key);
    const id=masked?(m.maskId??='mask-'+randomBytes(6).toString('hex').slice(0,11)):m.id;
    packet.write(id,4,16,'ascii');
    (masked?(maskedSamples??=disguise(m,samples)):samples).copy(packet,20);
    peer.send(packet);
  }
}
