import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {powerSignals} from '../public/powers.js';

const players=['wolf','seer','guard','villager'].map((role,seat)=>({id:'p'+seat,name:'J'+seat,seat,bot:false}));
const roles=Object.fromEntries(players.map((p,i)=>[p.id,['wolf','seer','guard','villager'][i]]));
const make=()=>new Game(players,{roles,fast:true,now:1000,rng:()=>0});
const reach=(game,phase)=>{
 for(let n=0;n<50&&game.phase!==phase;n++)game.tick(game.phaseEndsAt+1);
 assert.equal(game.phase,phase);
};
const frame=(game,id)=>({matchId:'testmatch',code:'ABCDE',game:game.view(id)});

test('la révélation de la Voyante est un événement structuré réservé à son client',()=>{
 const game=make();reach(game,'seer');
 const beforeSeer=frame(game,'p1'),beforeOther=frame(game,'p2');
 assert.equal(game.act('p1',{type:'vote',target:'p0'},game.phaseStartedAt+10),null);
 const seer=frame(game,'p1'),other=frame(game,'p2');
 const signal=powerSignals(seer,beforeSeer).find(fx=>fx.kind==='vision');
 assert.equal(signal.role,'seer');
 assert.deepEqual(signal.targets,['p0']);
 assert.equal(signal.reveal,'Loup-garou');
 assert.equal(powerSignals(other,beforeOther).some(fx=>fx.kind==='vision'),false);
});

test('un événement ancien n’est pas relancé au retour de connexion',()=>{
 const game=make();reach(game,'seer');
 assert.equal(game.act('p1',{type:'vote',target:'p0'},game.phaseStartedAt+10),null);
 assert.equal(powerSignals(frame(game,'p1'),null).some(fx=>fx.kind==='vision'),false);
});

test('le vote de la meute peut afficher une cible loup ou soi-même sans publier un secret',()=>{
 const game=make();reach(game,'wolves');
 const before=frame(game,'p0');
 assert.equal(game.act('p0',{type:'vote',target:'p0'},game.phaseStartedAt+10),null);
 const signal=powerSignals(frame(game,'p0'),before).find(fx=>fx.kind==='mark');
 assert.equal(signal?.role,'wolf');
 assert.deepEqual(signal?.targets,['p0']);
 assert.equal(powerSignals(frame(game,'p2'),frame(game,'p2')).some(fx=>fx.kind==='mark'),false);
});
