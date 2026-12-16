import test from 'node:test';
import assert from 'node:assert/strict';
import {departuresDue,publicReaction,scenePlayers,waitingForShot} from '../public/presence.js';
import {evening} from '../public/daylight.js';

function snapshot(phase,pendingHunters=[],dead=[],votes=0){
  return {phase,phaseStartedAt:100,night:phase==='wolves',pendingHunters,
    players:['a','b','c'].map(id=>({id,alive:!dead.includes(id),
      publicRole:dead.includes(id)?'hunter':null,votes:id==='c'?votes:0}))};
}
test('Un corps visible par Chasseur en attente, une seule statue par décision',()=>{
  const before=snapshot('wolves');
  const first=snapshot('hunter',['a','b'],['a','b']);
  const second=snapshot('hunter',['b'],['a','b']);
  const after=snapshot('vote',[],['a','b']);
  assert.equal(evening(first,true),false);
  assert.equal(waitingForShot(first,'b'),true);
  assert.deepEqual(scenePlayers(first).map(p=>p.alive),[true,true,true]);
  assert.equal(first.players[0].alive,false);
  assert.deepEqual(departuresDue(before,first),[]);
  assert.deepEqual(departuresDue(first,second),['a']);
  assert.deepEqual(departuresDue(second,after),['b']);
  assert.deepEqual(departuresDue(after,after),[]);
  assert.deepEqual(departuresDue(null,after),[]);
  assert.deepEqual(publicReaction(before,first),{kind:'eliminate',id:'a'});
  assert.equal(publicReaction(first,second),null);
});
test('Seule une nouvelle voix publique déclenche une réaction d’accusation',()=>{
  const before=snapshot('vote'), vote=snapshot('vote',[],[],1);
  assert.deepEqual(publicReaction(before,vote),{kind:'accuse',id:'c'});
  assert.equal(publicReaction(vote,vote),null);
  assert.equal(publicReaction(vote,before),null);
  assert.equal(publicReaction(null,vote),null);
  assert.equal(publicReaction({...before,phaseStartedAt:0},vote),null);
  for(const phase of ['captain','wolves','vampires','cupid','detective','tiebreak'])
    assert.equal(publicReaction(snapshot(phase),snapshot(phase,[],[],2)),null);
});
