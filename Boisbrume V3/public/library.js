import {parseConfig,deckOf} from './composition.js';
import {roles} from './catalog.js';

const books='boisbrume.library.v1', historyKey='boisbrume.history.v1';
const $=id=>document.getElementById(id);
function read(key){
  try{
    const list=JSON.parse(localStorage.getItem(key));
    if(Array.isArray(list))return list;
  }catch{}
  return [];
}
function save(key,list){
  try{ localStorage.setItem(key,JSON.stringify(list)); return true; }
  catch{return false;}
}
export function compositionFile(data){
  if(data?.version!==1||typeof data.name!=='string'||!data.name.trim()||data.name.trim().length>40)
    throw Error('Donne un nom de 1 à 40 caractères à cette composition V1.');
  return {version:1,name:data.name.trim(),config:parseConfig(data.config)};
}

export function openLibrary({dialog,esc,current,load}){
  let list=read(books).flatMap(item=>{try{return [compositionFile(item)];}catch{return [];}});
  function store(next){
    if(next.length>40)throw Error('Tu peux garder 40 compositions sur cet appareil.');
    if(!save(books,next))throw Error('Espace de stockage indisponible.');
    list=next;
    render();
  }
  function report(error){$('libraryStatus').textContent=error instanceof SyntaxError?'Fichier JSON illisible.':error.message;}
  function insert(data,replace=false){
    const file=compositionFile(data);
    const exists=list.some(item=>item.name===file.name);
    if(exists&&!replace)throw Error('Ce nom existe déjà. Choisis-en un autre.');
    store([file,...list.filter(item=>item.name!==file.name)]);
  }
  function render(){
    dialog(`<h2>Mes compositions</h2>
      <p>Garde les rôles, le décor et les règles de ce salon sur cet appareil.</p>
      <form id="saveBook"><label>Nom de la composition<input id="bookName" required maxlength="40" placeholder="Vendredi entre amis"></label>
      <button class="btn gold">Sauvegarder</button></form>
      <p role="status" id="libraryStatus"></p>
      <div id="bookList">${list.map(({name,config},i)=>`<section data-entry="${i}">
        <strong>${esc(name)}</strong><p>${deckOf(config).length} places · ${Object.entries(config.counts).map(([id,n])=>n+' '+esc(roles[id][0])).join(', ')}</p>
        <div class="bookTools"><button data-op="load">Charger</button><button data-op="edit">Renommer</button>
        <button data-op="copy">Dupliquer</button><button data-op="export">Exporter</button><button data-op="delete">Supprimer</button></div>
        </section>`).join('')}</div>
      <label class="fileLabel">Importer un fichier JSON<input type="file" id="importBook" accept=".json,application/json"></label>`);
    $('saveBook').onsubmit=e=>{
      e.preventDefault();
      const name=$('bookName').value.trim(), replace=list.some(item=>item.name===name);
      if(replace&&!confirm('Remplacer la composition « '+name+' » ?'))return;
      try{insert({version:1,name,config:current},replace);}catch(error){report(error);}
    };
    $('bookList').onclick=e=>{
      const button=e.target.closest('button');
      if(!button)return;
      const index=Number(button.closest('section').dataset.entry);
      const item=list[index];
      try{
        switch(button.dataset.op){
          case 'load': load(parseConfig(item.config)); break;
          case 'delete': if(confirm('Supprimer « '+item.name+' » ?'))store(list.filter(x=>x!==item));break;
          case 'edit': {
            const raw=prompt('Nouveau nom',item.name);
            if(raw===null)return;
            const changed=compositionFile({...item,name:raw});
            if(list.some(x=>x!==item&&x.name===changed.name))throw Error('Ce nom existe déjà.');
            store(list.map(x=>x===item?changed:x)); break;
          }
          case 'copy': {
            let n=2,name;
            do{name=item.name.slice(0,35)+' ('+(n++)+')';}while(list.some(x=>x.name===name));
            insert({...item,name}); break;
          }
          case 'export': {
            const link=document.createElement('a');
            link.href=URL.createObjectURL(new Blob([JSON.stringify(item,null,2)],{type:'application/json'}));
            link.download='Boisbrume - '+item.name.replace(/[^\p{L}\p{N}_ -]/gu,'_')+'.json';
            link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
          }
        }
      }catch(error){report(error);}
    };
    $('importBook').onchange=async e=>{
      const file=e.target.files[0];
      if(!file)return;
      try{
        if(file.size>16384)throw Error('Le fichier dépasse 16 Ko.');
        const data=compositionFile(JSON.parse(await file.text()));
        if(!e.target.isConnected||!e.target.closest('dialog[open]'))return;
        if(list.some(x=>x.name===data.name)){
          const name=prompt('Ce nom existe déjà. Renomme la copie.',data.name);
          if(name===null)return;
          data.name=name;
        }
        insert(data);
      }catch(error){if(e.target.isConnected)report(error);}
      finally{e.target.value='';}
    };
  }
  render();
}

export function resultOf({matchId,game,me,now}){
  if(!matchId||game?.phase!=='ended'||!game.summary)return null;
  const {durationMs,ballots,events}=game.summary;
  return {matchId,date:game.phaseStartedAt??now,day:game.day,durationMs,ballots,
    won:game.winners.includes(me),result:game.winnerLabel,role:game.me.role,
    events:events.filter(e=>['death','reveal','conversion','revival','ballot','end'].includes(e.kind))
      .map(({day,text})=>({day,text}))};
}
export function remember(result){
  const records=read(historyKey);
  if(result&&!records.some(r=>r?.matchId===result.matchId))save(historyKey,[result,...records].slice(0,30));
}
export function summaryText(result,esc){
  if(!result)return '';
  const s=Math.round(result.durationMs/1000);
  const details=[Math.floor(s/60)+' min '+String(s%60).padStart(2,'0')+' s','Jour '+result.day,result.ballots+' scrutin'+(result.ballots>1?'s':'')];
  return `<details class="recap"><summary>${esc(details.join(' · '))}</summary><ol>${result.events.map(e=>`<li><b>J${esc(e.day)}</b> ${esc(e.text)}</li>`).join('')}</ol></details>`;
}
export function openHistory({dialog,esc}){
  const list=read(historyKey).filter(r=>r&&Array.isArray(r.events)&&Object.hasOwn(roles,r.role));
  dialog(`<h2>Mes parties</h2><p>${list.length?`${list.filter(r=>r.won).length} victoire(s) sur ${list.length} partie(s) enregistrée(s). Les 30 dernières restent sur cet appareil.`:'Termine une partie pour retrouver ici son déroulement et ton rôle final.'}</p>
    ${list.map(r=>`<section class="past"><small>${esc(new Date(r.date).toLocaleString('fr-CH'))} · ${esc(roles[r.role][0])}</small><h3>${esc(r.result)}</h3>${summaryText(r,esc)}</section>`).join('')}
    ${list.length?'<button id="clearHistory" class="btn">Effacer mon historique</button>':''}`);
  if(list.length)$('clearHistory').onclick=()=>{
    if(confirm('Effacer toutes les parties enregistrées sur cet appareil ?')&&save(historyKey,[]))openHistory({dialog,esc});
  };
}
