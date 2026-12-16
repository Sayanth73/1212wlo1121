import {randomBytes,randomInt} from 'node:crypto';

const labels={lobby:'Salon',day:'Village',wolves:'Meute',vampires:'Vampires',dead:'Défunts',lovers:'Amoureux'};
const isWolf=p=>p.team==='wolves'||p.wolfPack===true||p.role==='white';

// The only input from a client is which of its permitted audiences to address.
// Never post a message to a room-wide log and hide it later in the browser.
export function access(room,id,view) {
  const g=room.game;
  const player=g?.players.find(p=>p.id===id);
  const writing=[], reading=[];
  let voice=null, listening='';
  if(!g||g.phase==='ended') {
    writing.push('lobby');
    if(!g)voice='lobby';
  } else if(player) {
    const night=(view??g.view(id)).night;
    if(!player.alive&&g.phase==='hunter'&&g.pendingHunters?.includes(id)){
      // Until the decision is settled, the dead cannot pass clues to a Hunter.
      reading.push('day');
    }else if(!player.alive){
      writing.push('dead');reading.push('day');voice='dead';
    }else{
      if(g.phase==='role'){
        listening='Distribution en cours';
      }else if(!night){
        writing.push('day');voice='day';
      }else if(g.phase==='wolves'&&isWolf(player)){
        writing.push('wolves');voice='wolves';
      }else if(g.phase==='vampires'&&(player.team==='vampires'||player.role==='vampire')){
        writing.push('vampires');voice='vampires';
      }else if(player.role==='medium'){
        writing.push('dead');
      }else if(g.phase==='wolves'&&player.role==='girl'){
        reading.push('wolves');listening='Meute · écoute anonyme';
      }
      if(player.lover&&g.players.some(p=>p.id===player.lover&&p.alive&&p.lover===id))writing.push('lovers');
    }
  }
  return {writing,reading:[...reading,...writing],voice,listening,player};
}

export function communicationState(room,member,view,grants) {
  const a=grants?.get(member.id)??access(room,member.id,view);
  const voice=room.solo?null:a.voice;
  return {
    channels:a.writing.map(id=>({id,label:labels[id]})),listening:a.listening,chat:member.messages??[],
    voiceLabel:labels[voice]??null,voiceChannel:voice,
    voicePeers:voice?room.members.filter(m=>m!==member&&m.ws&&(grants?.get(m.id)??access(room,m.id)).voice===voice).map(m=>m.id):[]
  };
}

export function resetMessages(room){
  for(const member of room.members)member.messages=[];
  room.aliases=new Map();
}

function wolfAlias(room,id){
  if(!room.aliases.has(id)){
    let alias;
    do {alias='Loup '+randomInt(10,100);}while([...room.aliases.values()].includes(alias));
    room.aliases.set(id,alias);
  }
  return room.aliases.get(id);
}

export function post(room,member,message,at=Date.now()){
  let text=typeof message.text==='string'?message.text.trim().replace(/\s+/g,' ').slice(0,220):'';
  if(!text)return;
  const sender=access(room,member.id);
  const love=text.startsWith('!');
  const channel=love?'lovers':message.channel??sender.writing[0];
  if(!sender.writing.includes(channel))return 'Ce canal n’est pas disponible actuellement.';
  if(love)text=text.slice(1).trim();
  if(!text)return;
  if(at-member.lastChat<450)return 'Patiente un instant.';
  member.lastChat=at;
  const base={id:randomBytes(8).toString('hex'),at,channel,label:labels[channel],text};
  for(const m of room.members){
    const recipient=access(room,m.id);
    if(!recipient.reading.includes(channel))continue;
    if(channel==='lovers'&&m!==member&&m.id!==sender.player?.lover)continue;
    let name=member.name,speaker=member.id;
    if(channel==='wolves'&&!recipient.writing.includes('wolves')){
      name=wolfAlias(room,member.id);speaker='anonymous';
    }
    if(channel==='dead'&&sender.player.alive&&m!==member){
      name='Médium';speaker='anonymous';
    }
    m.messages=[...(m.messages??[]).slice(-59),{...base,name,speaker}];
  }
  return null;
}
