// Browser game's expanded, original implementation of the public LoupGarou rules.
// No Minecraft code or assets are reused here.
export const ROLE_NAMES = Object.freeze({
  villager:'Villageois', wolf:'Loup-garou', seer:'Voyante', witch:'Sorcière',
  hunter:'Chasseur', dog:'Chien-loup', wild:'Enfant sauvage', cupid:'Cupidon',
  guard:'Garde', medium:'Médium', dictator:'Dictateur', girl:'Petite fille',
  red:'Chaperon rouge', detective:'Détective', raven:'Corbeau', pirate:'Pirate',
  priest:'Prêtre', reaper:'Faucheur', bear:'Montreur d’ours',
  black:'Loup-garou noir', big:'Grand méchant loup', white:'Loup-garou blanc',
  jester:'Bouffon', angel:'Ange', survivor:'Survivant', assassin:'Assassin',
  pyro:'Pyromane', vampire:'Vampire', slayer:'Chasseur de vampires',
});
const PACK = new Set(['wolf','black','big','white']);
const SOLO = new Set(['white','assassin','pyro']);
const PASSIVE = new Set(['villager','hunter','medium','girl','red','reaper','bear','angel']);
const ORDER = ['dog','wild','cupid','guard','survivor','seer','detective','dictator','priest',
  'wolves','black','big','white','assassin','pyro','slayer','vampires','pirate','jester','witch','raven'];
const LABELS = {
  role:'Ton rôle secret', dog:'Le Chien-loup choisit son camp', wild:'L’Enfant sauvage choisit un modèle',
  cupid:'Cupidon unit deux joueurs', guard:'Le Garde protège', survivor:'Le Survivant se protège',
  seer:'La Voyante sonde', detective:'Le Détective enquête', dictator:'Le Dictateur réfléchit',
  priest:'Le Prêtre étudie les défunts', wolves:'La meute vote', black:'Le Loup noir décide',
  big:'Le Grand méchant loup chasse', white:'Le Loup blanc chasse', assassin:'L’Assassin agit',
  pyro:'Le Pyromane agit', slayer:'Le Chasseur de vampires traque', vampires:'Les Vampires votent',
  pirate:'Le Pirate choisit un otage', jester:'Le Bouffon se venge', witch:'La Sorcière agit',
  raven:'Le Corbeau désigne un joueur', dawn:'Le village se réveille',
  captain:'Élection du capitaine', vote:'Le village vote', tiebreak:'Le capitaine départage',
  voteResult:'Résultat du vote', hunter:'Le Chasseur riposte', succession:'Succession du capitaine',
  dictatorChoice:'Coup d’état', ended:'Fin de la partie',
};
const TIMINGS = {
  role:7000, dawn:7000, captain:22000, vote:23000, tiebreak:12000,
  voteResult:6500, hunter:15000, succession:12000, dictatorChoice:16000,
  dog:14000, wild:14000, cupid:18000, guard:14000, survivor:13000,
  seer:15000, detective:17000, dictator:13000, priest:19000,
  wolves:19000, black:13000, big:14000, white:14000, assassin:14000,
  pyro:19000, slayer:14000, vampires:19000, pirate:13000,
  jester:13000, witch:17000, raven:14000,
};
const STANDARD = { ...TIMINGS, captain:180000, vote:180000, tiebreak:30000,
  succession:30000, dictatorChoice:60000, dog:15000,
  wild:15000, cupid:15000, guard:15000, survivor:15000,
  seer:15000, detective:15000, dictator:15000, priest:30000,
  wolves:30000, black:15000, big:15000, white:15000,
  assassin:15000, pyro:30000, slayer:15000, vampires:30000,
  pirate:15000, jester:15000, witch:30000, raven:15000 };
const ROLE_DETAILS = {
  villager:['Débattez et votez pour éliminer les menaces.'],
  wolf:['Votez chaque nuit avec la meute pour choisir une victime.'],
  seer:['Chaque nuit, découvrez le rôle d’un joueur.'],
  witch:['Une potion de vie et une potion de mort, chacune utilisable une fois.'],
  hunter:['À ta mort, tu as 15 secondes pour désigner un joueur à éliminer.'],
  dog:['La première nuit, choisissez le village ou la meute.'],
  wild:['Choisis un modèle. S’il meurt, tu rejoins la meute.'],
  cupid:['La première nuit, liez deux joueurs. Le survivant meurt avec son amour.'],
  guard:['Protégez une personne chaque nuit, sans répéter la cible précédente.'],
  medium:['La nuit, écris aux défunts sous le nom de Médium. Si les voix masquées sont activées, tu peux aussi leur parler.'],
  dictator:['Une fois, remplace le vote du village par ta propre décision.'],
  girl:['Écoutez anonymement la discussion des loups pendant leur tour.'],
  red:['Le Chasseur vivant te protège des attaques de la meute.'],
  detective:['Comparez les camps de deux joueurs chaque nuit.'],
  raven:['Ajoutez deux voix contre un joueur au prochain vote.'],
  pirate:['Choisis un otage. S’il est vivant, il mourra à ta place lors du vote.'],
  priest:['Une fois, ressuscitez un membre mort du village. Il reviendra villageois.'],
  reaper:['Si la meute te tue, un loup meurt aussi. Si le village t’élimine, tes voisins meurent.'],
  bear:['Au réveil, ton ours grogne si un voisin vivant appartient à un camp menaçant.'],
  black:['Une fois, transformez en loup la victime de la meute à sa place.'],
  big:['Tant qu’aucun loup ne meurt, dévorez une seconde victime chaque nuit.'],
  white:['Participe à la meute. Une nuit sur deux, tu peux éliminer un autre loup. Gagne seul.'],
  jester:['Si le village t’élimine, tu gagnes au début de ta revanche la nuit suivante.'],
  angel:['Si le premier vote de jour t’élimine, tu gagnes immédiatement. Sinon, deviens villageois.'],
  survivor:['Tu disposes de deux protections nocturnes contre certaines attaques. Survis pour gagner, sauf si l’Ange l’emporte.'],
  assassin:['Tuez une personne chaque nuit. Immunisé contre la meute. Gagnez seul.'],
  pyro:['Enduisez deux joueurs de carburant par nuit, ou brûlez tous ceux déjà enduits. Gagnez seul.'],
  vampire:['Votez chaque nuit pour convertir un joueur. Repos après une conversion.'],
  slayer:['Traquez un joueur chaque nuit. Si c’est un vampire, il meurt.'],
};
const V1_DEFAULT = ['wolf','wolf','seer','witch','hunter','villager'];

export class ExpandedGame {
  constructor(players, {fast=false, now=Date.now(), rng=Math.random, deck, roles, timings={}}={}) {
    if (!Array.isArray(players) || players.length < 4 || players.length > 20)
      throw new Error('Il faut entre 4 et 20 joueurs.');
    if (new Set(players.map(p=>p.id)).size !== players.length ||
        new Set(players.map(p=>p.seat)).size !== players.length ||
        players.some(p=>typeof p.id !== 'string' || !p.id || !Number.isInteger(p.seat) || p.seat < 0 || p.seat >= players.length))
      throw new Error('Identifiants et places uniques requis.');
    this.rng = rng;
    this.fast = fast;
    this.timings = {...(fast?TIMINGS:STANDARD),...timings};
    const assigned = roles ? players.map(p=>roles[p.id]) :
      this._shuffle(deck || this._defaultDeck(players.length));
    if (assigned.length !== players.length || assigned.some(r=>!Object.hasOwn(ROLE_NAMES,r)))
      throw new Error('La composition des rôles ne correspond pas aux joueurs.');
    this.players = players.map((p,i)=>({
      id:p.id, name:String(p.name||'Joueur').slice(0,28), seat:p.seat, bot:!!p.bot,
      role:assigned[i], originalRole:assigned[i], team:this._initialTeam(assigned[i]),
      wolfPack:PACK.has(assigned[i]), alive:true, publicRole:null,
      lover:null, model:null, hostage:null, doused:false, infected:false,
      loverKnownRole:null, publicCountRole:assigned[i],
      used:{}, visions:[], lastProtected:null, shields:2, conversionOrder:0,
    })).sort((a,b)=>a.seat-b.seat);
    this.roleCounts = Object.fromEntries(Object.keys(ROLE_NAMES).map(r=>[r,assigned.filter(x=>x===r).length]));
    this.day=1; this.turn=1; this.phase='role'; this.phaseActor=null;
    this.phaseStartedAt=now; this.phaseEndsAt=now+this.timings.role;
    this.startedAt=now; this.chronicle=[]; this.ballots=0;
    this.now=now; this.events=[]; this.privateEvents=new Map();
    this.nextEventId=1; this.votes=new Map(); this.selected=new Map();
    this.nightQueue=[]; this.nightIndex=0; this.nightDeaths=new Map();
    this.deferredDeaths=[];this.blockedAttacks=new Map();this.packLostMember=false;this.redSaved=new Set();
    this.captain=null; this.captainElectionPending=true; this.tied=[];
    this.pendingHunters=[]; this.winningAngel=null; this.interruptedPhase=null; this.pendingSuccession=false; this.revenge=[];
    this.resumePhase=null; this.winner=null; this.winnerLabel=null; this.winners=[];
    this.specialWinners=new Set(); this.publicClues=[]; this.firstDayVote=true;
    this.conversionSeq=0;
    this.wolfTarget=null; this.vampireTarget=null; this.vampireRestUntil=0;
    this.blackInfection=null; this.witchDecision=null; this.ravenTargets=[]; this.guardTargets=new Set();
    this.dictatorPending=null; this.lastDeaths=[]; this.lastVote=null;
    this.phaseDone=false; this.phasePicks=[]; this.resultByPlayer=new Map();
    this.botDelay=new Map(); this._insideBot=false;
    this.botSpeechStep=0;
    this._emit('system','La partie commence. Découvre ton rôle.',now);
  }
  _defaultDeck(n) {
    if(n===6)return [...V1_DEFAULT];
    const out=['wolf','seer','witch','hunter'];
    while(out.length < n) out.push(out.length % 5 === 0 && out.filter(r=>r==='wolf').length < Math.floor(n/4) ? 'wolf' : 'villager');
    return out;
  }
  _initialTeam(role) {
    return role==='white'||role==='assassin'||role==='pyro'?'solo':
      PACK.has(role)?'wolves':role==='vampire'?'vampires':
      role==='jester'||role==='survivor'?'none':'village';
  }
  _roleType(player){
    if(player.wolfPack)return 'wolves';
    if(player.role==='vampire')return 'vampires';
    if(['jester','angel','survivor','assassin','pyro'].includes(player.role))return 'neutral';
    return 'village';
  }
  _random() { const n=Number(this.rng()); return Number.isFinite(n)?Math.min(.999999999,Math.max(0,n)):0; }
  _pick(a) { return a.length?a[Math.floor(this._random()*a.length)]:null; }
  _shuffle(a) { const x=[...a]; for(let i=x.length-1;i>0;i--){const j=Math.floor(this._random()*(i+1));[x[i],x[j]]=[x[j],x[i]];} return x; }
  _p(id){return this.players.find(p=>p.id===id)||null;}
  _alive(){return this.players.filter(p=>p.alive);}
  _emit(kind,text,at=this.now,speaker){
    const e={id:this.nextEventId++,at,kind,text};
    if(speaker)e.speaker=speaker;
    if(['death','reveal','revival','conversion','end'].includes(kind)){
      this.chronicle.push({day:this.day,kind,text});
      if(this.chronicle.length>300)this.chronicle.shift();
    }
    this.events.push(e); if(this.events.length>100)this.events.shift();
    return e;
  }
  _private(id,kind,text,at=this.now,extra={}){
    const e={id:this.nextEventId++,at,kind,text,...extra};
    if(!this.privateEvents.has(id))this.privateEvents.set(id,[]);
    const list=this.privateEvents.get(id);list.push(e);if(list.length>60)list.shift();
    return e;
  }
  _timeout(phase){return this.timings[phase]||12000;}
  _enter(phase,now,actor=null){
    this.phase=phase;this.phaseActor=actor;this.phaseStartedAt=now;
    this.phaseEndsAt=phase==='ended'?now:now+this._timeout(phase);
    this.now=now;this.phaseDone=false;this.phasePicks=[];this.selected.clear();
    this.botSpeechStep=0;
    this.botDelay=new Map(this.players.filter(p=>p.bot).map(p=>[p.id,
      Math.min(this._timeout(phase)*(.16+p.seat*.026+this._random()*.07),8500)]));
    if(['captain','vote','wolves','vampires'].includes(phase))this.votes.clear();
    if (phase==='seer' && actor) this.resultByPlayer.delete(actor);
    if (phase==='detective' && actor) this.resultByPlayer.delete(actor);
    if (phase==='slayer' && actor) this.resultByPlayer.delete(actor);
    if (phase==='witch') this.witchDecision=null;
    const label=LABELS[phase]||phase;
    if(phase!=='ended')this._emit('phase',label+'.',now);
    if(phase==='vote')for(const id of this.ravenTargets)if(this._p(id)?.alive)
      this._emit('reveal',this._p(id).name+' reçoit deux voix du Corbeau.',now);
    if(phase==='vote'){
      this._botTalk(now,0);
      this.botSpeechStep=1;
    }
  }
  _activeRole(role) {
    return this._alive().filter(p=>p.role===role);
  }
  _night(now){
    this.nightDeaths.clear();this.blockedAttacks.clear();this.redSaved.clear();this.guardTargets.clear();this.wolfTarget=null;this.vampireTarget=null;
    this.blackInfection=null;this.vampireRecruit=null;this.ravenTargets=[];
    if(!this.firstDayVote)for(const p of this._activeRole('angel')){
      p.role='villager';p.publicCountRole='villager';
      this._private(p.id,'conversion','Ton objectif d’Ange a échoué. Tu deviens Villageois.',now);
    }
    for(const entry of this.deferredDeaths)this._queueAttack(entry.id,entry.reason,now);
    this.deferredDeaths=[];
    this._emit('phase','La nuit '+this.day+' tombe sur le village.',now);
    this.nightQueue=[];
    for(const role of ORDER){
      if(role==='wolves'){
        if(this._alive().some(p=>p.wolfPack||p.role==='dog'&&this.day===1))this.nightQueue.push({phase:'wolves',actor:null});
      }else if(role==='vampires'){
        if(this._activeRole('vampire').length && this.day>this.vampireRestUntil)
          this.nightQueue.push({phase:'vampires',actor:null});
      }else if(role==='jester'){
        for(const id of this.revenge) this.nightQueue.push({phase:'jester',actor:id});
      }else if(!PASSIVE.has(role)){
        for(const p of this._activeRole(role)){
          if(this.day>1 && ['dog','wild','cupid'].includes(role))continue;
          if(role==='black' && p.used.black)continue;
          if(role==='big' && this.packLostMember)continue;
          if(role==='white' && this.day%2!==0)continue;
          if(role==='pirate' && p.used.pirate)continue;
          if(role==='priest' && p.used.priest)continue;
          if(role==='dictator' && p.used.dictator)continue;
          if(role==='witch' && p.used.life&&p.used.death)continue;
          if(role==='survivor' && p.shields<=0)continue;
          this.nightQueue.push({phase:role,actor:p.id});
        }
      }
    }
    this.nightIndex=0;this._nextNightPhase(now);
  }
  _nextNightPhase(now){
    while(this.nightIndex<this.nightQueue.length){
      const item=this.nightQueue[this.nightIndex++];
      if(item.phase==='wolves'&&!this._alive().some(p=>p.wolfPack))continue;
      if(item.phase==='vampires'&&!this._activeRole('vampire').length)continue;
      if(item.actor && item.phase!=='jester' && (!this._p(item.actor)?.alive||this._p(item.actor)?.role!==item.phase))continue;
      if(item.phase==='jester' && !this.revenge.includes(item.actor))continue;
      if(item.phase==='cupid'&&this._alive().filter(p=>!p.lover).length<2)continue;
      if(item.phase==='priest'&&!this.players.some(p=>this._canRevive(this._p(item.actor),p)))continue;
      if(item.phase==='black'&&(!this.wolfTarget||!this._hasNightReason(this.wolfTarget,'wolves')))continue;
      if(item.phase==='white'&&!this._alive().some(p=>p.wolfPack&&p.id!==item.actor))continue;
      if(item.phase==='jester'){
        this.specialWinners.add(item.actor);
        this._emit('reveal',this._p(item.actor).name+' gagne en tant que Bouffon.',now);
      }
      if(item.phase==='jester'&&!
          (this._p(item.actor)?.used.jesterVoters||[]).some(id=>this._p(id)?.alive)){
        this.revenge=this.revenge.filter(id=>id!==item.actor);continue;
      }
      if(item.phase==='slayer'&&!this._activeRole('vampire').length)continue;
      if(item.phase==='big'&&this.packLostMember)continue;
      if(item.phase==='witch'){
        const witch=this._p(item.actor);
        if(witch?.used.death&&!this._witchTarget())continue;
      }
      this._enter(item.phase,now,item.actor);return;
    }
    this._dawn(now);
  }
  _canRevive(priest,p){
    if(!priest||p.alive||p.forfeited||p.used.revivePending)return false;
    const kind=this._roleType(p);
    return kind==='village'||(priest.wolfPack&&kind==='wolves');
  }
  _targetIds(player,phase=this.phase){
    if(!player)return [];
    const alive=this._alive();
    const others=alive.filter(p=>p.id!==player.id);
    if(phase==='wolves')return player.wolfPack&&player.alive?
      alive.map(p=>p.id):[];
    if(phase==='vampires')return player.role==='vampire'&&player.alive?
      others.filter(p=>p.role!=='vampire').map(p=>p.id):[];
    if(phase==='captain'||phase==='vote')return player.alive?alive.map(p=>p.id):[];
    if(phase==='tiebreak')return player.id===this.captain?[...this.tied]:[];
    if(phase==='hunter')return player.id===this.pendingHunters[0]?alive.map(p=>p.id):[];
    if(phase==='succession')return player.id===this.captain?alive.map(p=>p.id):[];
    if(phase==='dictatorChoice')return player.id===this.dictatorPending?alive.map(p=>p.id):[];
    if(this.phaseActor!==player.id||this.phaseDone)return [];
    switch(phase){
      case 'guard':return alive.filter(p=>p.id!==player.lastProtected).map(p=>p.id);
      case 'priest':return this.players.filter(p=>this._canRevive(player,p)).map(p=>p.id);
      case 'white':return others.filter(p=>p.wolfPack).map(p=>p.id);
      case 'jester':return (player.used.jesterVoters||[]).filter(id=>this._p(id)?.alive);
      case 'pyro':return alive.filter(p=>!p.doused&&!this.phasePicks.includes(p.id)).map(p=>p.id);
      case 'cupid':return alive.filter(p=>!p.lover).map(p=>p.id);
      case 'detective':return others.map(p=>p.id);
      case 'wild':case 'seer':case 'big':case 'assassin':case 'slayer':
      case 'pirate':case 'raven':return others.map(p=>p.id);
      case 'witch':return !player.used.death?alive.map(p=>p.id):[];
      default:return [];
    }
  }
  _choices(player){
    if(!player||this.phase==='ended')return [];
    const phase=this.phase;
    const actor=player.id===this.phaseActor;
    const group=(phase==='wolves'&&player.wolfPack&&player.alive)||
      (phase==='vampires'&&player.role==='vampire'&&player.alive)||
      ((phase==='captain'||phase==='vote')&&player.alive);
    if(phase==='hunter'&&player.id===this.pendingHunters[0])
      return [{type:'vote',label:'Tirer',needsTarget:true,eligible:this._targetIds(player)}];
    if(phase==='succession'&&player.id===this.captain)
      return [{type:'vote',label:'Nommer un successeur',needsTarget:true,eligible:this._targetIds(player)},
        {type:'pass',label:'Choix aléatoire',needsTarget:false,eligible:[]}];
    if(phase==='dictatorChoice'&&player.id===this.dictatorPending)
      return [{type:'vote',label:'Exécuter',needsTarget:true,eligible:this._targetIds(player)},
        {type:'pass',label:'Ne tuer personne',needsTarget:false,eligible:[]}];
    if(phase==='tiebreak'&&player.id===this.captain)
      return [{type:'vote',label:'Départager',needsTarget:true,eligible:this._targetIds(player)}];
    if(group)return [{type:'vote',label:phase==='wolves'?'Dévorer':phase==='vampires'?'Mordre':phase==='captain'?'Élire':'Voter',
      needsTarget:true,eligible:this._targetIds(player)}];
    if(!actor||this.phaseDone||(!player.alive&&phase!=='jester'))return [];
    if(phase==='dog')return [
      {type:'join',label:'Rejoindre les loups',needsTarget:false,eligible:[]},
      {type:'stay',label:'Rester villageois',needsTarget:false,eligible:[]}];
    if(phase==='dictator')return [
      {type:'coup',label:'Préparer un coup d’État',needsTarget:false,eligible:[]},
      {type:'pass',label:'Attendre une autre nuit',needsTarget:false,eligible:[]}];
    if(phase==='survivor')return [
      {type:'shield',label:'Utiliser une protection ('+player.shields+')',needsTarget:false,eligible:[]},
      {type:'pass',label:'Garder mes protections',needsTarget:false,eligible:[]}];
    if(phase==='black')return [
      ...(this.wolfTarget&&this._hasNightReason(this.wolfTarget,'wolves')&&
        !this._p(this.wolfTarget)?.wolfPack?
        [{type:'infect',label:'Infecter la victime',needsTarget:false,eligible:[]}]:[]),
      {type:'pass',label:'Ne pas infecter',needsTarget:false,eligible:[]}];
    if(phase==='witch')return [
      ...(!player.used.life&&this._witchTarget()?
        [{type:'save',label:'Potion de vie',needsTarget:false,eligible:[]}]:[]),
      ...(!player.used.death?[{type:'poison',label:'Potion de mort',needsTarget:true,eligible:this._targetIds(player)}]:[]),
      {type:'pass',label:'Ne rien faire',needsTarget:false,eligible:[]}];
    if(phase==='pyro')return [
      ...(this.phasePicks.length?[{type:'cancel',label:'Annuler le premier choix',needsTarget:false,eligible:[]}]:[]),
      {type:'douse',label:this.phasePicks.length?'Enduire un second joueur':'Enduire deux joueurs',
        needsTarget:true,eligible:this._targetIds(player)},
      ...(this.players.some(p=>p.doused&&p.alive)?
        [{type:'ignite',label:'Embraser les victimes',needsTarget:false,eligible:[]}]:[]),
      {type:'pass',label:'Ne rien faire',needsTarget:false,eligible:[]}];
    const names={
      wild:'Choisir un modèle',cupid:this.phasePicks.length?'Choisir le second amoureux':'Choisir le premier amoureux',
      guard:'Protéger',seer:'Sonder',detective:this.phasePicks.length?'Comparer avec':'Étudier',
      priest:'Ressusciter',big:'Dévorer une seconde victime',white:'Éliminer un loup',
      assassin:'Assassiner',slayer:'Pister',pirate:'Prendre en otage',
      jester:'Se venger',raven:'Accuser',
    };
    const eligible=this._targetIds(player);
    return [{type:'vote',label:names[phase]||'Choisir',needsTarget:true,eligible},
      {type:'pass',label:'Passer',needsTarget:false,eligible:[]}];
  }
  _finishActor(now,delay=2300){
    this.phaseDone=true;
    this.phaseEndsAt=Math.min(this.phaseEndsAt,now+delay);
  }
  _tally(){
    const map=new Map();
    for(const id of this.votes.values()) if(id)map.set(id,(map.get(id)||0)+1);
    if(['vote','tiebreak'].includes(this.phase))for(const id of this.ravenTargets)if(this._p(id)?.alive)
      map.set(id,(map.get(id)||0)+2);
    return [...map].map(([id,count])=>({id,count}))
      .sort((a,b)=>b.count-a.count||this._p(a.id).seat-this._p(b.id).seat);
  }
  _voteParticipants(){
    if(this.phase==='wolves')return this._alive().filter(p=>p.wolfPack);
    if(this.phase==='vampires')return this._activeRole('vampire');
    return this._alive();
  }
  _shorten(now){
    const voters=this._voteParticipants();
    if(voters.length&&voters.every(p=>this.votes.has(p.id)))
      this.phaseEndsAt=Math.min(this.phaseEndsAt,now+(this.fast?3200:['wolves','vampires'].includes(this.phase)?10000:20000));
  }
  // The first resolved attack owns this slot, even when a protection
  // neutralizes it. A successful cure frees it for later actions.
  _witchTarget(){
    for(const [id,causes] of this.nightDeaths)
      if(this._p(id)?.alive&&(causes.has('wolves')||causes.has('big')))return id;
    for(const [id,reason] of this.blockedAttacks)
      if(this._p(id)?.alive&&['wolves','big'].includes(reason))return id;
    return null;
  }
  _wolfTargetFor(player){
    if(!player?.alive||this.phaseDone||this.phaseActor!==player.id)return null;
    if(this.phase==='witch')return this._witchTarget();
    return this.phase==='black'&&this._hasNightReason(this.wolfTarget,'wolves')?this.wolfTarget:null;
  }
  _queueAttack(id,reason,now){
    const target=this._p(id);
    if(!target?.alive || this.nightDeaths.has(id) || this.blockedAttacks.has(id))return false;
    const blocked=(immune=false)=>{
      this.blockedAttacks.set(id,reason);
      if(immune){
        const recipients=reason==='big'?[this._p(this.phaseActor)]:this._alive().filter(p=>p.wolfPack);
        for(const mate of recipients)if(mate)this._private(mate.id,'result',target.name+' résiste à cette attaque.',now);
      }
      return false;
    };
    const claw=['wolves','big','white','assassin'].includes(reason);
    // Le Chaperon est immunisé avant que le Garde ne consomme sa protection.
    if(['wolves','big'].includes(reason)&&target.role==='red'&&this._activeRole('hunter').length){
      this.redSaved.add(id);
      return blocked(true);
    }
    if(claw&&this.guardTargets.has(target.id)){
      this.guardTargets.delete(target.id);
      this._private(target.id,'protection','Le Garde t’a protégé cette nuit.',now);
      return blocked();
    }
    if(claw&&target.role==='survivor'&&target.used.shieldTonight){
      this._private(target.id,'protection','Ta protection t’a sauvé.',now);
      return blocked();
    }
    if(['wolves','big'].includes(reason)&&target.role==='assassin'){
      return blocked(true);
    }
    if(!this.nightDeaths.has(id))this.nightDeaths.set(id,new Set());
    this.nightDeaths.get(id).add(reason);
    return true;
  }
  _hasNightReason(id,reason){return !!this.nightDeaths.get(id)?.has(reason);}
  _clearNightReason(id,reason){
    const causes=this.nightDeaths.get(id);
    if(!causes)return;
    causes.delete(reason);
    if(!causes.size)this.nightDeaths.delete(id);
  }
  _resolvePack(now){
    const tally=this._tally(), max=tally[0]?.count||0;
    const leaders=tally.filter(v=>v.count===max);
    // LGVote leaves a tie undecided. RLoupGarou then draws only from tied
    // candidates whose RoleType is not LOUP_GAROU. A unique top wolf remains valid.
    const eligible=leaders.length>1?leaders.filter(v=>{
      const candidate=this._p(v.id);
      return candidate?.role==='vampire'||!candidate?.wolfPack;
    }):leaders;
    this.wolfTarget=max?this._pick(eligible)?.id||null:null;
    const victim=this._p(this.wolfTarget);
    for(const mate of this._voteParticipants())
      this._private(mate.id,'verdict',victim?'La meute a désigné '+victim.name+'.':'La meute n’a désigné personne.',now);
    if(victim)this._queueAttack(victim.id,'wolves',now);
  }
  _resolveVampires(now){
    const tally=this._tally(),max=tally[0]?.count||0;
    const leaders=tally.filter(v=>v.count===max);
    const id=max?this._pick(leaders)?.id:null;
    this.vampireTarget=id;
    const target=this._p(id);
    const notify=message=>{
      for(const vampire of this._activeRole('vampire'))
        this._private(vampire.id,'result',message,now);
    };
    if(!target){notify('Personne n’a été infecté.');return;}
    if(target.wolfPack||target.id===this.blackInfection||target.role==='vampire'){
      notify('Votre cible est immunisée.');return;
    }
    if(target.role==='slayer'){
      notify('Votre cible est immunisée.');
      const youngest=this._activeRole('vampire').sort((a,b)=>
        a.conversionOrder-b.conversionOrder||a.seat-b.seat).at(-1);
      if(youngest)this._queueAttack(youngest.id,'slayer',now);
      this._private(target.id,'result','Des Vampires t’ont attaqué. Tu as riposté.',now);
      return;
    }
    if(target.role==='assassin'){
      notify('Votre cible est immunisée.');return;
    }
    if(this.guardTargets.has(target.id)){
      notify('Votre cible est protégée.');
      return;
    }
    if(target.role==='survivor'&&target.used.shieldTonight){
      notify('Votre cible est protégée.');
      return;
    }
    target.roleBeforeBite=target.role;
    target.role='vampire';target.team='vampires';target.wolfPack=false;
    target.infected=false;target.used={};target.publicRole=null;
    target.conversionOrder=++this.conversionSeq;
    this.vampireRestUntil=this.day+1;
    this._private(target.id,'conversion','Tu deviens Vampire et perds tes anciens pouvoirs.',now);
    for(const v of this._activeRole('vampire'))if(v.id!==target.id)
      this._private(v.id,'conversion',target.name+' rejoint les Vampires.',now);
    this.vampireRecruit=target.id;
  }
  _actorAction(player,type,target,now){
    const phase=this.phase,chosen=this._p(target);
    if(phase==='pyro'&&type==='cancel'){
      this.phasePicks=[];
      return null;
    }
    if(type==='pass'||type==='stay'){
      if(phase==='guard')player.lastProtected=null;
      if(phase==='dog'&&type==='stay')
        this._private(player.id,'choice','Tu restes fidèle au village.',now);
      if(phase==='pyro')this.phasePicks=[];
      if(phase==='jester')this.revenge=this.revenge.filter(id=>id!==player.id);
      this._finishActor(now);return null;
    }
    if(phase==='dog'){
      if(type!=='join')return 'Choisis ton camp.';
      player.team='wolves';player.wolfPack=true;
      this._private(player.id,'conversion','Tu as rejoint la meute.',now);
      for(const mate of this._alive().filter(p=>p.wolfPack&&p.id!==player.id))
        this._private(mate.id,'conversion',player.name+' rejoint la meute.',now);
      this._finishActor(now);return null;
    }
    if(phase==='survivor'){
      if(type!=='shield'||player.shields<=0)return 'Protection indisponible.';
      player.shields--;player.used.shieldTonight=true;
      this._private(player.id,'protection','Tu es protégé cette nuit.',now);
      this._finishActor(now);return null;
    }
    if(phase==='dictator'){
      if(type!=='coup')return 'Action indisponible.';
      player.used.dictator=true;this.dictatorPending=player.id;
      this._private(player.id,'choice','Tu conduiras le prochain coup d’État.',now);
      this._finishActor(now);return null;
    }
    if(phase==='black'){
      if(type!=='infect'||!this.wolfTarget||player.used.black||
          !this._hasNightReason(this.wolfTarget,'wolves'))return 'Infection indisponible.';
      player.used.black=true;
      const victim=this._p(this.wolfTarget);
      this._clearNightReason(victim.id,'wolves');
      this.blackInfection=victim.id;
      this._private(player.id,'conversion','Tu as infecté '+victim.name+'.',now,{effect:{role:'black',kind:'infect',targets:[victim.id]}});
      this.wolfTarget=null;
      this._finishActor(now);return null;
    }
    if(phase==='witch'){
      if(type==='save'){
        const id=this._witchTarget();
        if(player.used.life||!id)return 'Potion de vie indisponible.';
        this._clearNightReason(id,'wolves');this._clearNightReason(id,'big');
        player.used.life=true;
        this._private(player.id,'protection','Tu as utilisé la potion de vie sur '+this._p(id).name+'.',now,{effect:{role:'witch',kind:'save',targets:[id]}});
      }else if(type==='poison'){
        if(player.used.death||!this._targetIds(player).includes(target))
          return 'Potion de mort indisponible.';
        this._queueAttack(target,'witch',now);player.used.death=true;
        this._private(player.id,'choice','Ta potion de mort vise '+chosen.name+'.',now,{effect:{role:'witch',kind:'poison',targets:[target]}});
      }else return 'Choisis une potion ou passe.';
      this._finishActor(now);return null;
    }
    if(phase==='pyro'&&type==='ignite'){
      if(!this.players.some(p=>p.alive&&p.doused))return 'Personne n’est enduit.';
      this.phasePicks=[];
      for(const p of this._alive().filter(p=>p.doused)){
        p.doused=false;this._queueAttack(p.id,'pyro',now);
      }
      this._private(player.id,'choice','Tu embrases toutes les personnes enduites.',now,{effect:{role:'pyro',kind:'ignite',targets:[]}});
      this._finishActor(now);return null;
    }
    if(!['vote','douse','revive','protect','abduct'].includes(type)||
        !this._targetIds(player).includes(target))return 'Cette cible est indisponible.';
    if((phase==='cupid'||phase==='detective')&&this.phasePicks[0]===target){
      this.phasePicks=[];
      this._private(player.id,'choice','Premier choix annulé.',now);
      return null;
    }
    if(phase==='wild'){
      player.model=target;
      this._private(player.id,'choice',chosen.name+' est ton modèle.',now);
    }else if(phase==='cupid'){
      this.phasePicks.push(target);
      if(this.phasePicks.length===1){
        this._private(player.id,'choice','Choisis un second amoureux.',now,{effect:{role:'cupid',kind:'first',targets:[target]}});return null;
      }
      const first=this._p(this.phasePicks[0]);
      first.lover=chosen.id;chosen.lover=first.id;
      first.loverKnownRole=chosen.role;chosen.loverKnownRole=first.role;
      this._private(first.id,'love','Tu aimes '+chosen.name+'. Son rôle est '+ROLE_NAMES[chosen.role]+'.',now);
      this._private(chosen.id,'love','Tu aimes '+first.name+'. Son rôle est '+ROLE_NAMES[first.role]+'.',now);
      this._private(player.id,'choice',first.name+' et '+chosen.name+' sont liés.',now,{effect:{role:'cupid',kind:'bond',targets:[first.id,chosen.id]}});
    }else if(phase==='guard'){
      this.guardTargets.add(target);player.lastProtected=target;
      this._private(player.id,'protection',chosen.name+' est protégé cette nuit.',now,{effect:{role:'guard',kind:'protect',targets:[target]}});
    }else if(phase==='seer'){
      const role=chosen.roleBeforeBite??chosen.role;
      const result={target,role,roleName:ROLE_NAMES[role]};
      this.resultByPlayer.set(player.id,result);
      player.visions.push({...result,day:this.day});
      this._private(player.id,'result',chosen.name+' est '+result.roleName+'.',now,{effect:{role:'seer',kind:'vision',targets:[target],reveal:result.roleName}});
    }else if(phase==='detective'){
      this.phasePicks.push(target);
      if(this.phasePicks.length===1){
        this._private(player.id,'choice','Choisis une seconde personne à comparer.',now);return null;
      }
      const first=this._p(this.phasePicks[0]);
      const firstType=this._roleType(first),secondType=this._roleType(chosen);
      const same=firstType==='neutral'||secondType==='neutral'?
        first.role===chosen.role:firstType===secondType;
      this.resultByPlayer.set(player.id,{target:first.id,other:chosen.id,same});
      this._private(player.id,'result',first.name+' et '+chosen.name+
        (same?' appartiennent au même camp.':' appartiennent à des camps différents.'),now);
    }else if(phase==='priest'){
      player.used.priest=true;
      chosen.used.revivePending=true;
      this._private(chosen.id,'revival','Le Prêtre te ramènera au village à l’aube.',now);
      this._private(player.id,'choice',chosen.name+' reviendra au lever du jour.',now,{effect:{role:'priest',kind:'revive',targets:[target]}});
    }else if(phase==='big'){
      this._queueAttack(target,'big',now);
      this._private(player.id,'choice','Tu dévores '+chosen.name+'.',now,{effect:{role:'big',kind:'mark',targets:[target]}});
    }else if(phase==='white'){
      this._queueAttack(target,'white',now);
      this._private(player.id,'choice',chosen.name+' est ta cible.',now);
    }else if(phase==='assassin'){
      this._queueAttack(target,'assassin',now);
      this._private(player.id,'choice','Tu assassines '+chosen.name+'.',now,{effect:{role:'assassin',kind:'mark',targets:[target]}});
    }else if(phase==='pyro'){
      this.phasePicks.push(target);
      if(this.phasePicks.length<2&&this._targetIds(player).length){
        this._private(player.id,'choice',chosen.name+' est sélectionné. Choisis une seconde cible.',now);
        return null;
      }
      for(const id of this.phasePicks)this._douse(id,now,player.id);
      this.phasePicks=[];
    }else if(phase==='slayer'){
      const vampire=chosen.role==='vampire';
      this.resultByPlayer.set(player.id,{target,vampire});
      if(vampire)this._queueAttack(target,'slayer',now);
      this._private(player.id,'result',chosen.name+(vampire?' est Vampire et va mourir.':' n’est pas Vampire.'),now);
    }else if(phase==='pirate'){
      player.hostage=target;chosen.captor=player.id;player.used.pirate=true;
      this._private(player.id,'choice',chosen.name+' est ton otage.',now);
      this._private(target,'hostage',player.name+' t’a pris en otage.',now);
    }else if(phase==='jester'){
      this._queueAttack(target,'jester',now);
      this.revenge=this.revenge.filter(id=>id!==player.id);
      this._private(player.id,'choice','Tu hantes '+chosen.name+'.',now,{effect:{role:'jester',kind:'haunt',targets:[target]}});
    }else if(phase==='raven'){
      if(!this.ravenTargets.includes(target))this.ravenTargets.push(target);
      this._private(player.id,'choice',chosen.name+' recevra deux voix supplémentaires.',now);
    }else return 'Action indisponible.';
    this._finishActor(now);return null;
  }
  _douse(id,now,actor=this.phaseActor){
    const target=this._p(id);
    if(!target?.alive||target.doused)return;
    if(target.role==='assassin'){
      this._private(actor,'result',target.name+' résiste au carburant.',now);
      return;
    }
    target.doused=true;
    this._private(id,'danger','Tu es recouvert de carburant.',now);
  }
  act(id,action,now=Date.now()){
    this.tick(now);
    const player=this._p(id);
    if(!player)return 'Joueur introuvable.';
    if(!action||typeof action!=='object')return 'Action invalide.';
    const type=action.type,target=action.target;
    const options=this._choices(player);
    const allowed=options.find(c=>c.type===type);
    if(!allowed)return 'Aucune action disponible pour toi actuellement.';
    if(allowed.needsTarget&&!allowed.eligible.includes(target))return 'Cette cible est indisponible.';
    if(type==='pass'&&!allowed.needsTarget){
      if(this.phase==='succession'){
        this._setCaptain(this._pick(this._alive())?.id||null,now);
        this._afterEffects(now);return null;
      }
      if(this.phase==='dictatorChoice'){
        this._resolveDictator(null,now);return null;
      }
    }
    if(['captain','vote','wolves','vampires'].includes(this.phase)){
      if(this.votes.get(id)===target){
        this.votes.delete(id);
        if(['captain','vote'].includes(this.phase))
          this._emit('vote',player.name+' annule son vote.',now);
        else for(const mate of this._voteParticipants())
          this._private(mate.id,'vote',player.name+' annule son vote.',now);
      }else{
        const changed=this.votes.has(id);
        this.votes.set(id,target);
        const message=player.name+(changed?' change son vote pour ':' vote pour ')+this._p(target).name+'.';
        if(['captain','vote'].includes(this.phase))
          this._emit('vote',message,now);
        else for(const mate of this._voteParticipants())
          this._private(mate.id,'vote',message,now);
      }
      this._shorten(now);return null;
    }
    if(this.phase==='tiebreak'){
      this._resolveVote(target,now,true);return null;
    }
    if(this.phase==='hunter'){
      this.pendingHunters.shift();
      this._emit('reveal',player.name+' tire sur '+this._p(target).name+' !',now);
      this._kill([{id:target,reason:'hunter'}],now);
      this._afterEffects(now);return null;
    }
    if(this.phase==='succession'){
      this._setCaptain(target,now);this._afterEffects(now);return null;
    }
    if(this.phase==='dictatorChoice'){
      this._resolveDictator(target,now);return null;
    }
    return this._actorAction(player,type,target,now);
  }
  _setCaptain(id,now){
    if(!id)return;
    this.captain=id;this.pendingSuccession=false;
    this._emit('reveal',this._p(id).name+' devient capitaine du village.',now);
  }
  _neighbors(id){
    const ordered=[...this.players].sort((a,b)=>a.seat-b.seat);
    const from=this._p(id)?.seat??0,n=ordered.length,out=[];
    for(const direction of [-1,1]){
      for(let d=1;d<n;d++){
        const p=ordered[(from+direction*d+n*2)%n];
        if(p.alive&&p.id!==id){out.push(p.id);break;}
      }
    }
    return [...new Set(out)];
  }
  _kill(entries,now){
    const queue=[...entries],killed=[];
    let safety=0;
    while(queue.length&&safety++<this.players.length*5){
      const entry=queue.shift();
      let victim=this._p(entry.id);
      if(!victim?.alive)continue;
      let reason=entry.reason;
      if(reason==='vote'&&victim.role==='pirate'&&victim.hostage&&
          this._p(victim.hostage)?.alive&&this._p(victim.hostage).captor===victim.id){
        this._emit('reveal',victim.name+' est Pirate. Son otage meurt à sa place.',now);
        victim.publicRole='pirate';
        victim=this._p(victim.hostage);reason='pirate';
      }
      if(!victim?.alive)continue;
      victim.alive=false;victim.publicRole=victim.role;
      victim.captor=null;
      if(victim.wolfPack)this.packLostMember=true;
      const death={id:victim.id,name:victim.name,role:victim.role,
        roleName:ROLE_NAMES[victim.role],reason};
      killed.push(death);
      this._emit('death',victim.name+' est mort. Son rôle était '+ROLE_NAMES[victim.role]+'.',now);
      if(victim.role==='hunter'&&reason!=='forfeit')this.pendingHunters.push(victim.id);
      if(victim.id===this.captain)this.pendingSuccession=true;
      if(victim.role==='jester'&&reason==='vote'){
        victim.used.jesterVoters=[...this.votes].filter(([,v])=>v===victim.id).map(([id])=>id);
        this.revenge.push(victim.id);
      }
      if(victim.role==='angel'&&reason==='vote'&&this.firstDayVote){
        this.winningAngel=victim.id;
      }
      if(victim.role==='reaper'&&reason!=='forfeit'){
        if(['wolves','big'].includes(reason)){
          const wolves=this._alive().filter(p=>p.wolfPack);
          const chosen=this._pick(wolves);
          if(chosen)queue.push({id:chosen.id,reason:'reaper'});
        }else if(reason==='vote')for(const id of this._neighbors(victim.id))
          queue.push({id,reason:'reaper'});
      }
      if(victim.lover&&this._p(victim.lover)?.alive)
        queue.push({id:victim.lover,reason:'love'});
      for(const wild of this._activeRole('wild').filter(p=>p.model===victim.id)){
        wild.team='wolves';wild.wolfPack=true;wild.model=null;
        this._private(wild.id,'conversion',victim.name+' est mort. Tu rejoins la meute.',now);
        for(const mate of this._alive().filter(p=>p.wolfPack&&p.id!==wild.id))
          this._private(mate.id,'conversion',wild.name+' rejoint la meute.',now);
      }
      if(victim.doused)victim.doused=false;
    }
    this.lastDeaths=killed;
    return killed;
  }
  _finalize(winner,now,explicit=null){
    if(this.phase==='ended')return;
    const LABEL={
      village:'Victoire du village !',wolves:'Victoire des loups-garous !',
      vampires:'Victoire des Vampires !',couple:'Victoire des amoureux !',
      angel:'Victoire de l’Ange !',assassin:'Victoire de l’Assassin !',
      pyro:'Victoire du Pyromane !',white:'Victoire du Loup blanc !',
      draw:'Égalité. Personne ne gagne.',
    };
    this.winner=winner;this.winnerLabel=LABEL[winner]||'Partie terminée.';
    const main=explicit||this.players.filter(p=>
      winner==='village'?p.team==='village':
      winner==='wolves'?p.team==='wolves':
      winner==='vampires'?p.team==='vampires':
      winner===p.role&&p.team==='solo').map(p=>p.id);
    const winners=new Set(main);
    for(const id of this.specialWinners)winners.add(id);
    if(winner!=='angel')for(const p of this._alive())if(p.role==='survivor')winners.add(p.id);
    // Mixed-team lovers cannot share an ordinary faction victory.
    if(!['couple','angel'].includes(winner))
      for(const id of [...winners]){
        const p=this._p(id),other=this._p(p?.lover);
        if(other&&(p.wolfPack!==other.wolfPack||p.team==='solo'||other.team==='solo'))
          winners.delete(id);
      }
    this.winners=[...winners];
    this.phase='ended';this.phaseActor=null;this.phaseStartedAt=now;this.phaseEndsAt=now;
    this._emit('end',this.winnerLabel,now);
  }
  _checkWinner(now){
    if(this.phase==='ended')return true;
    if(this.winningAngel){this._finalize('angel',now,[this.winningAngel]);return true;}
    const contenders=this._alive().filter(p=>p.team!=='none');
    if(contenders.length===2&&contenders[0].lover===contenders[1].id&&
        contenders[1].lover===contenders[0].id&&contenders[0].wolfPack!==contenders[1].wolfPack){
      this._finalize('couple',now,contenders.map(p=>p.id));return true;
    }
    const teams=[...new Set(contenders.map(p=>p.team))];
    if(!teams.length){this._finalize('draw',now,[]);return true;}
    if(teams.length!==1)return false;
    const team=teams[0];
    if(team==='solo'){
      if(contenders.length!==1)return false;
      const last=contenders[0];
      if(last.role==='white'&&this._alive().some(p=>p.wolfPack&&p.id!==last.id))return false;
      this._finalize(last.role,now,[last.id]);return true;
    }
    this._finalize(team,now);return true;
  }
  _bearClue(now){
    for(const bear of this._activeRole('bear')){
      const near=this._neighbors(bear.id).map(id=>this._p(id));
      if(near.some(p=>p&&p.team!=='village'&&p.team!=='none'))
        return this._emit('clue','L’ours du Montreur grogne au lever du jour.',now);
    }
  }
  _dawn(now){
    const entries=[...this.nightDeaths].map(([id,reasons])=>({id,reason:[...reasons][0]}));
    this._kill(entries,now);this.nightDeaths.clear();
    if(this.dictatorPending&&this._p(this.dictatorPending)?.role!=='dictator')this.dictatorPending=null;
    for(const p of this.players.filter(p=>p.used.revivePending)){
      p.used.revivePending=false;
      if(p.alive)continue;
      p.alive=true;p.role='villager';p.team='village';p.wolfPack=false;
      p.publicRole='villager';p.publicCountRole='villager';p.used={};p.doused=false;
      p.infected=false;p.roleBeforeBite=null;p.captor=null;p.lover=null;p.loverKnownRole=null;p.hostage=null;p.model=null;
      p.visions=[];this.resultByPlayer.delete(p.id);
      this._emit('revival',p.name+' revient à la vie comme Villageois.',now);
    }
    const recruit=this._p(this.blackInfection);
    if(recruit?.alive){
      recruit.team='wolves';recruit.wolfPack=true;recruit.infected=true;
      this._private(recruit.id,'conversion','Tu as rejoint les loups-garous. Tu gardes ton pouvoir.',now);
      for(const mate of this._alive().filter(p=>p.wolfPack&&p.id!==recruit.id))
        this._private(mate.id,'conversion',recruit.name+' rejoint la meute.',now);
      this._emit('conversion','Un joueur a rejoint la meute cette nuit.',now);
    }
    if(this._p(this.vampireRecruit)?.alive)
      this._emit('conversion','Quelqu’un a été transformé en Vampire cette nuit.',now);
    for(const id of this.redSaved)
      if(this._p(id)?.role==='red')
        this._private(id,'protection','Le Chasseur t’a protégé.',now);
    this._bearClue(now);
    this.resumePhase=this.captainElectionPending?'captain':'vote';
    for(const p of this.players)p.used.shieldTonight=false;
    this._announceResult('dawn',now);
    if(!this.lastDeaths.length)this._emit('reveal','Personne n’est mort cette nuit.',now);
  }
  _announceResult(phase,now){
    if(!this.pendingHunters.length){
      if(this.winningAngel)this._checkWinner(now);
      else this._enter(phase,now);
      return;
    }
    this._emit('phase',LABELS[phase]+'.',now);
    this._afterEffects(now);
  }
  _afterEffects(now){
    if(this.phase==='ended')return;
    if(this.pendingHunters.length){this._enter('hunter',now,this.pendingHunters[0]);return;}
    // A pause must not decide the winning side before the night's pending
    // infections, revivals and attacks have been resolved.
    if(!ORDER.includes(this.interruptedPhase?.phase)&&this._checkWinner(now))return;
    if(this.interruptedPhase){
      const {pausedAt,...state}=this.interruptedPhase;
      this.interruptedPhase=null;
      Object.assign(this,state);
      this.phaseStartedAt+=now-pausedAt;
      this.phaseEndsAt+=now-pausedAt;
      this._pruneChoices();
      if(this.phaseActor&&!this._p(this.phaseActor)?.alive&& !['jester','succession'].includes(this.phase))
        this.phaseEndsAt=now;
      return;
    }
    if(this.pendingSuccession&&this.captain){
      this._enter('succession',now,this.captain);return;
    }
    const next=this.resumePhase||'vote';this.resumePhase=null;
    if(next==='night'){
      this.day++;this.turn++;this._night(now);
    }else if(this.dictatorPending&&this._p(this.dictatorPending)?.alive&&this._p(this.dictatorPending).role==='dictator'){
      this._emit('reveal',this._p(this.dictatorPending).name+' révèle son rôle de Dictateur et prend le pouvoir.',now);
      this.resumePhase='night';
      this._enter('dictatorChoice',now,this.dictatorPending);
    }else if(next==='captain'){
      this.captainElectionPending=false;
      this._enter(this._alive().length>2?'captain':'vote',now);
    }else this._enter('vote',now);
  }
  _resolveDictator(target,now){
    const dictator=this._p(this.dictatorPending),victim=this._p(target);
    this.dictatorPending=null;this.resumePhase='night';
    if(!victim){
      this._emit('reveal',(dictator?.name||'Le Dictateur')+' renonce à désigner une victime.',now);
      this._afterEffects(now);return;
    }
    const village=this._roleType(victim)==='village';
    this._kill([{id:target,reason:'dictator'}],now);
    if(village&&dictator?.alive){
      this.deferredDeaths.push({id:dictator.id,reason:'dictator'});
      this._emit('reveal',dictator.name+' s’est trompé et mourra à la prochaine aube.',now);
    }
    if(!village&&dictator?.alive){
      this._setCaptain(dictator.id,now);
      this.captainElectionPending=false;
    }
    this.lastVote={kind:'dictator',target,tally:[],tie:false};
    this._announceResult('voteResult',now);
  }
  _resolveVote(target,now,tie=false){
    const phase=this.phase;
    const kind=phase==='captain'?'captain':'village';
    this.ballots++;
    const subject=kind==='captain'?'Élection du capitaine':'Vote du village';
    this.chronicle.push({day:this.day,kind:'ballot',text:subject+' · '+(this._p(target)?.name??'Aucun choix')+(tie?' (égalité)':'')});
    if(this.chronicle.length>300)this.chronicle.shift();
    this.lastVote={kind,target:target||null,tally:this._tally(),tie};
    if(kind==='captain'){
      this.lastDeaths=[];
      this._setCaptain(target||this._pick(this._alive())?.id,now);
      this.captainElectionPending=false;
      this.resumePhase='vote';
    }else{
      this.resumePhase='night';
      if(target)this._kill([{id:target,reason:'vote'}],now);
      else{this.lastDeaths=[];this._emit('reveal','Personne n’est mort au vote.',now);}
      this.firstDayVote=false;
    }
    if(this.phase!=='ended')this._announceResult('voteResult',now);
  }
  _closeVote(now){
    const tally=this._tally(),max=tally[0]?.count||0;
    const tied=tally.filter(v=>v.count===max).map(v=>v.id);
    if(this.phase==='captain'){
      this._resolveVote(tied.length?this._pick(tied):this._pick(this._alive().map(p=>p.id)),now,tied.length>1);
      return;
    }
    if(tied.length>1&&this.captain&&this._p(this.captain)?.alive){
      this.tied=tied;this._enter('tiebreak',now);return;
    }
    this._resolveVote(tied.length===1?tied[0]:null,now,tied.length>1);
  }
  _botTurn(now){
    if(this.phase==='vote'&&this.botSpeechStep===1&&
        now-this.phaseStartedAt>(this.phaseEndsAt-this.phaseStartedAt)*.53){
      this._botTalk(now,1);this.botSpeechStep=2;
    }
    for(const bot of this.players.filter(p=>p.bot)){
      if(now-this.phaseStartedAt<(this.botDelay.get(bot.id)||2000))continue;
      const choices=this._choices(bot);
      if(!choices.length)continue;
      if(['captain','vote','wolves','vampires'].includes(this.phase)&&this.votes.has(bot.id))continue;
      let choice=choices.find(c=>c.needsTarget&&c.eligible.length)||choices.find(c=>c.type==='pass')||choices[0];
      if(this.phase==='dog')choice=this._random()<.3?choices[0]:choices[1];
      else if(this.phase==='dictator')choice=this._random()<.35?choices[0]:choices[1];
      else if(this.phase==='survivor')choice=this._random()<.6?choices[0]:choices[1];
      else if(this.phase==='black')choice=this._random()<.7?choices[0]:choices.at(-1);
      else if(this.phase==='witch'){
        const save=choices.find(c=>c.type==='save');
        const poison=choices.find(c=>c.type==='poison');
        choice=save&&this._random()<.6?save:poison&&this._random()<.3?poison:choices.at(-1);
      }else if(this.phase==='pyro'){
        const ignite=choices.find(c=>c.type==='ignite');
        choice=ignite&&this._random()<.45?ignite:choices.find(c=>c.type==='douse')||choices.at(-1);
      }
      const target=choice.needsTarget?this._botTarget(bot,choice.eligible):undefined;
      this.act(bot.id,{type:choice.type,target},now);
      break;
    }
  }
  _botTarget(bot,eligible){
    let options=eligible.filter(id=>this.phase!=='vote'||id!==bot.id);
    if(['cupid','detective'].includes(this.phase))options=options.filter(id=>!this.phasePicks.includes(id));
    if(['pyro','witch','dictatorChoice'].includes(this.phase))options=options.filter(id=>id!==bot.id);
    if(!options.length)options=eligible;
    if(this.phase==='wolves'){
      const outsiders=options.filter(id=>!this._p(id).wolfPack);
      if(outsiders.length)options=outsiders;
    }
    if(this.phase==='vote'){
      if(bot.role==='seer'&&bot.team==='village'){
        const seen=bot.visions.find(v=>PACK.has(v.role)&&options.includes(v.target));
        if(seen)return seen.target;
      }
      if(bot.team==='village'&&this.publicClues.length&&this._random()<.75){
        const clue=this.publicClues.find(c=>options.includes(c.target));
        if(clue)return clue.target;
      }
      if(bot.wolfPack){
        const outsiders=options.filter(id=>!this._p(id).wolfPack);
        if(outsiders.length)options=outsiders;
      }
      const tally=this._tally().filter(v=>options.includes(v.id));
      if(tally.length&&this._random()<.55)return tally[0].id;
    }
    return this._pick(options);
  }
  _botTalk(now,step){
    const bots=this._alive().filter(p=>p.bot);
    if(!bots.length)return;
    if(step===0){
      const seer=bots.find(p=>p.role==='seer'&&p.team==='village'&&
        p.visions.some(v=>PACK.has(v.role)&&this._p(v.target)?.alive));
      if(seer&&this._random()<.82){
        const seen=seer.visions.find(v=>PACK.has(v.role)&&this._p(v.target)?.alive);
        this.publicClues.push({target:seen.target,speaker:seer.id});
        this._emit('dialogue','J’ai sondé '+this._p(seen.target).name+' cette nuit. C’est un loup-garou.',now,seer.id);
        return;
      }
      const bot=this._pick(bots),suspect=this._pick(this._alive().filter(p=>p.id!==bot?.id));
      if(bot&&suspect)this._emit('dialogue','Je garde un œil sur '+suspect.name+'.',now,bot.id);
    }else{
      const bot=this._pick(bots);
      const tally=this._tally();
      if(bot&&tally.length)this._emit('dialogue','Le temps presse. Regardons les votes avant de décider.',now,bot.id);
    }
  }
  tick(now=Date.now()){
    if(this.phase==='ended')return;
    this.now=now;
    if(now<this.phaseEndsAt){
      if(!this._insideBot){
        this._insideBot=true;
        try{this._botTurn(now);}finally{this._insideBot=false;}
      }
      return;
    }
    switch(this.phase){
      case 'role':this._night(now);break;
      case 'dawn':this._afterEffects(now);break;
      case 'captain':case 'vote':this._closeVote(now);break;
      case 'tiebreak':{
        const target=this._pick(this.tied);
        this.tied=[];this._resolveVote(target,now,true);break;
      }
      case 'voteResult':this._afterEffects(now);break;
      case 'hunter':{
        const hunter=this._p(this.pendingHunters.shift());
        this._emit('reveal',hunter.name+' n’a pas tiré à temps.',now);
        this._afterEffects(now);break;
      }
      case 'succession':
        this._setCaptain(this._pick(this._alive())?.id||null,now);
        this._afterEffects(now);break;
      case 'dictatorChoice':
        this._resolveDictator(null,now);break;
      case 'wolves':this._resolvePack(now);this._nextNightPhase(now);break;
      case 'vampires':this._resolveVampires(now);this._nextNightPhase(now);break;
      default:
        if(ORDER.includes(this.phase)){
          const actor=this._p(this.phaseActor);
          if(this.phase==='guard'&&actor&&!this.phaseDone)actor.lastProtected=null;
          if(this.phase==='wild'&&actor?.alive&&!actor.model){
            const model=this._pick(this._alive().filter(p=>p.id!==actor.id));
            if(model){
              actor.model=model.id;
              this._private(actor.id,'choice',model.name+' est ton modèle, choisi au hasard.',now);
            }
          }
          if(this.phase==='pyro'&&this.phasePicks.length){
            for(const id of this.phasePicks)this._douse(id,now);
          }
          if(this.phase==='jester')
            this.revenge=this.revenge.filter(id=>id!==this.phaseActor);
          this._nextNightPhase(now);
        }
    }
  }
  _pruneChoices(){
    if(['captain','vote','tiebreak','wolves','vampires'].includes(this.phase)){
      for(const [voter,target] of this.votes)
        if(!this._p(voter)?.alive||!this._p(target)?.alive)this.votes.delete(voter);
      this.tied=this.tied.filter(target=>this._p(target)?.alive);
    }
    if(this.phase==='cupid'||this.phase==='detective')this.phasePicks=this.phasePicks.filter(target=>this._p(target)?.alive);
  }
  forfeit(id,now=Date.now()){
    this.tick(now);
    const player=this._p(id);
    if(!player)return 'Joueur introuvable.';
    if(!player.alive||this.phase==='ended')return null;
    player.forfeited=true;
    this._kill([{id,reason:'forfeit'}],now);
    this._emit('system',player.name+' a quitté la partie.',now);
    if(this.phaseActor===id){
      this.phaseDone=true;this.phaseEndsAt=Math.min(this.phaseEndsAt,now+1200);
    }
    this._pruneChoices();
    // A departing player's lover can die mid-turn and still have a last shot.
    if(this.pendingHunters.length&&this.phase!=='hunter'){
      if(!['voteResult','dawn'].includes(this.phase)){
        const {phase,phaseActor,phaseStartedAt,phaseEndsAt,phaseDone,phasePicks,botSpeechStep,botDelay}=this;
        this.interruptedPhase={pausedAt:now,phase,phaseActor,phaseStartedAt,phaseEndsAt,
          phaseDone,phasePicks,botSpeechStep,botDelay};
      }
      this._afterEffects(now);
      return null;
    }
    if(this.phase==='succession'&&this.captain===id){
      this._setCaptain(this._pick(this._alive())?.id||null,now);
      this._afterEffects(now);
    }
    const unsettled=ORDER.includes(this.phase)&&(this.blackInfection||this.nightDeaths.size||
      this.players.some(p=>p.used.revivePending));
    if(this.phase!=='ended'&&!this.pendingHunters.length&&!unsettled)this._checkWinner(now);
    return null;
  }
  _hint(player,choices){
    if(!player)return 'Tu observes la partie.';
    if(this.phase==='ended')return this.winnerLabel||'La partie est terminée.';
    if(!player.alive&&this.phase!=='hunter'&&this.phase!=='jester'&&this.phase!=='succession')
      return 'Tu suis la partie depuis le monde des morts.';
    if(!choices.length)return this.phaseDone&&player.id===this.phaseActor?
      'Ton choix est enregistré. Attends la suite.':
      this.phase==='dawn'?'Le village découvre les résultats de la nuit.':
      this.phase==='voteResult'?'Le résultat du vote est annoncé.':
      this.phase==='role'?'Lis ta carte secrète.':'Attends ton tour.';
    const wolfTarget=this._wolfTargetFor(player);
    if(wolfTarget)return 'Les loups ont visé '+this._p(wolfTarget).name+'.';
    if(this.phase==='cupid'||this.phase==='detective'||this.phase==='pyro')
      return this.phasePicks.length?'Choisis une seconde personne.':choices[0].label+'.';
    const instructions={
      vote:'Qui veux-tu éliminer ?',captain:'Choisis le capitaine du village.',
      tiebreak:'Départage les suspects à égalité.',wolves:'Vote avec la meute pour une victime.',
      vampires:'Vote pour la personne à convertir.',witch:'Choisis une potion ou passe ton tour.',
      hunter:'Choisis qui emporter avec toi.',succession:'Désigne ton successeur.',
      dictatorChoice:'Choisis qui éliminer à la place du village.'
    };
    return instructions[this.phase]||choices[0].label+'.';
  }
  _publicCounts(){
    const counts=Object.fromEntries(Object.keys(ROLE_NAMES).map(role=>[role,0]));
    for(const player of this._alive())counts[player.publicCountRole]++;
    return counts;
  }
  view(id=null){
    const player=this._p(id);
    const choices=this._choices(player);
    const eligible=choices.find(c=>c.needsTarget)?.eligible||[];
    const tally=new Map(this._tally().map(v=>[v.id,v.count]));
    const group=['captain','vote','wolves','vampires'].includes(this.phase);
    const selected=group?this.votes.get(id)||null:
      player&&this.phaseActor===id&&!this.phaseDone&&['cupid','detective'].includes(this.phase)?this.phasePicks[0]??null:null;
    const privateEvents=this.privateEvents.get(id)||[];
    const revealAll=this.phase==='ended';
    const night=ORDER.includes(this.phase)||
      (this.phase==='hunter'&&ORDER.includes(this.interruptedPhase?.phase));
    const wolfView=player?.alive&&player?.wolfPack&&this.phase==='wolves';
    const vampireView=player?.alive&&player?.role==='vampire'&&this.phase==='vampires';
    const details=player?[...ROLE_DETAILS[player.role]]:[];
    if(player?.lover){
      const other=this._p(player.lover);
      if(other)details.push('Ton amour est '+other.name+' ('+ROLE_NAMES[player.loverKnownRole]+').');
    }
    if(player?.model)details.push('Ton modèle est '+this._p(player.model)?.name+'.');
    if(player?.hostage&&this._p(player.hostage)?.captor===id)details.push('Ton otage est '+this._p(player.hostage)?.name+'.');
    if(player?.doused)details.push('Tu es recouvert de carburant.');
    if(player?.infected)details.push('Tu as été infecté par la meute.');
    if(player?.role==='survivor')details.push('Protections restantes : '+player.shields+'.');
    if(player?.role==='witch')details.push('Potion de vie : '+(!player.used.life?'disponible':'utilisée')+
      '. Potion de mort : '+(!player.used.death?'disponible':'utilisée')+'.');
    if(player?.role==='seer'&&this.resultByPlayer.get(id)){
      const result=this.resultByPlayer.get(id);
      details.push(this._p(result.target)?.name+' est '+ROLE_NAMES[result.role]+'.');
    }
    if(player?.role==='detective'&&this.resultByPlayer.get(id)){
      const result=this.resultByPlayer.get(id);
      details.push(this._p(result.target)?.name+' et '+this._p(result.other)?.name+
        (result.same?' sont du même camp.':' sont de camps différents.'));
    }
    return {
      phase:this.phase,phaseLabel:LABELS[this.phase]||this.phase,
      phaseStartedAt:this.phaseStartedAt,phaseEndsAt:this.phaseEndsAt,
      remaining:Math.max(0,Math.ceil((this.phaseEndsAt-this.now)/1000)),
      night,awake:!!choices.length,day:this.day,turn:this.turn,
      hint:this._hint(player,choices),roleCounts:this._publicCounts(),
      me:player?{
        id:player.id,name:player.name,seat:player.seat,alive:player.alive,bot:player.bot,
        role:player.role,roleName:ROLE_NAMES[player.role],team:player.team,
        wolfPack:player.wolfPack,isCaptain:this.captain===id,lover:player.lover,
        witchLife:player.role==='witch'?!player.used.life:null,
        witchDeath:player.role==='witch'?!player.used.death:null,
        details,
      }:null,
      players:this.players.map(p=>({
        id:p.id,name:p.name,seat:p.seat,alive:p.alive,bot:p.bot,
        isCaptain:this.captain===p.id,publicRole:revealAll?p.role:p.publicRole,
        publicTeam:revealAll?p.team:null,
        votes:(['captain','vote','tiebreak'].includes(this.phase)||wolfView||vampireView)?
          tally.get(p.id)||0:0,
        selectedByMe:p.id===selected,
      })),
      pendingHunters:[...this.pendingHunters],
      captain:this.captain,selected,canAct:!!choices.length,eligible,
      choices:choices.map(c=>({...c,eligible:[...c.eligible]})),
      wolfTarget:this._wolfTargetFor(player),
      wolfMates:player?.alive&&player?.wolfPack?this.players.filter(p=>p.alive&&p.wolfPack&&p.id!==id).map(p=>p.id):[],
      wolfVotes:wolfView?this._tally():[],
      vampireMates:player?.alive&&player?.role==='vampire'?this.players.filter(p=>p.alive&&p.role==='vampire'&&p.id!==id).map(p=>p.id):[],
      vampireVotes:vampireView?this._tally():[],
      seerResult:player?.role==='seer'?this.resultByPlayer.get(id)||null:null,
      visions:player?.role==='seer'?player.visions.map(v=>({...v})):[],
      ...(revealAll?{summary:{durationMs:Math.max(0,this.phaseStartedAt-this.startedAt),ballots:this.ballots,events:this.chronicle.map(e=>({...e}))}}:{}),
      events:[...this.events.slice(-50),...privateEvents.slice(-30)]
        .sort((a,b)=>a.id-b.id).map(e=>({...e})),
      lastDeaths:this.lastDeaths.map(d=>({...d,
        reason:['wolves','big','white','assassin','witch','pyro','slayer','jester','reaper','dictator'].includes(d.reason)?
          'night':d.reason})),
      lastVote:this.lastVote?{...this.lastVote,tally:this.lastVote.tally.map(v=>({...v}))}:null,
      winner:this.winner,winnerLabel:this.winnerLabel,winners:[...this.winners],
    };
  }
}
