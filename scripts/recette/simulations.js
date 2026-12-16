import {Game} from '../../engine.js';
import {roles,preset} from '../../public/catalog.js';
import {deckOf} from '../../config.js';
import assert from 'node:assert/strict';

// Random legal actions from each player's own view, without relying on the
// behaviour of the game's optional automatic participants.
const ids=Object.keys(roles);
const phases=new Set(),powers=new Set(),winners={};
const games=Number(process.argv[2]||300);
let turns=0;
for(let seed=0;seed<games;seed++){
  let state=seed+2001;
  const rng=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  const choose=list=>list[Math.floor(list.length*rng())];
  const n=4+seed%17;
  const deck=seed<51?deckOf({counts:preset(n,['classic','powers','chaos'][Math.floor(seed/17)])}):
    ['wolf','villager',...Array.from({length:n-2},()=>choose(ids))];
  const players=deck.map((role,seat)=>({id:'p'+seat,name:'Joueur'+seat,seat,bot:false}));
  const game=new Game(players,{deck,now:10,rng});
  let step=0;
  try{
    for(;step<500&&game.phase!=='ended';step++){
      const start=game.phaseStartedAt;
      const phase=game.phase;
      phases.add(phase);
      assert.ok(game.phaseEndsAt>start);
      for(const {id} of players){
        for(let sub=0;sub<2;sub++){
          if(game.phaseStartedAt!==start||game.phase!==phase)break;
          const v=game.view(id);
          assert.equal(v.me.id,id);
          assert.equal(v.players.length,n);
          if(!v.me.wolfPack)assert.deepEqual(v.wolfVotes,[]);
          if(v.me.role!=='vampire')assert.deepEqual(v.vampireVotes,[]);
          const options=v.choices.filter(c=>!c.needsTarget||c.eligible.length);
          if(!v.canAct||!options.length)break;
          const option=choose(options.filter(c=>c.type!=='pass'))||choose(options);
          const target=option.needsTarget?choose(option.eligible):undefined;
          const err=game.act(id,{type:option.type,target},start+10+sub);
          assert.equal(err,null,JSON.stringify({id,phase,action:option.type,target,err}));
          powers.add(v.me.role);
          if(['wolves','vampires','captain','vote'].includes(phase))break;
        }
      }
      if(game.phaseStartedAt===start&&game.phase===phase)game.tick(game.phaseEndsAt+1);
      turns++;
    }
    assert.equal(game.phase,'ended');
    winners[game.winner]=(winners[game.winner]||0)+1;
    assert.ok(game.view('p0').players.every(p=>p.publicRole));
  }catch(e){
    console.error({seed,step,deck,phase:game.phase,day:game.day,events:game.events.slice(-5)});
    throw e;
  }
}
console.log({games,turns,phases:[...phases],powers:[...powers],winners});
