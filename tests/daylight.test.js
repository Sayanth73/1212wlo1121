import test from 'node:test';
import assert from 'node:assert/strict';
import {createDaylight,duskMs,dawnMs,evening} from '../public/daylight.js';

test('Le crépuscule suit le vote du village, sans nuit artificielle après l’élection', () => {
  assert.equal(evening({phase:'role'}),true);
  assert.equal(evening({phase:'wolves',night:true,awake:false}),true);
  assert.equal(evening({phase:'dawn'},true),false);
  const vote = kind => ({phase:'voteResult',lastVote:{kind}});
  assert.equal(evening(vote('captain')),false);
  assert.equal(evening(vote('village')),true);
  assert.equal(evening(vote('dictator')),true);
  for (const previous of [false,true]) {
    assert.equal(evening({phase:'succession'},previous),previous);
    assert.equal(evening({phase:'hunter'},previous),previous);
    assert.equal(evening({...vote('village'),lastDeaths:[{reason:'hunter'}]},previous),previous);
  }
});
test('Les lanternes précèdent les étoiles et restent allumées plus tard à l’aube', () => {
  const sky=createDaylight();
  sky.set(true,0);
  const copper=sky.sample(.45*duskMs);
  assert.ok(copper.glow>.97 && copper.dawn===0 && copper.lamps>0 && copper.stars===0);
  const blue=sky.sample(.70*duskMs);
  assert.ok(blue.blue>.9 && blue.moon>0 && blue.sun===0 && blue.stars>0);
  assert.equal(sky.sample(duskMs).dark,1);
  sky.set(false,duskMs);
  const morning=sky.sample(duskMs+.55*dawnMs);
  assert.ok(morning.glow>.97 && morning.dawn===1 && morning.lamps>copper.lamps);
  assert.equal(sky.sample(duskMs+dawnMs).dark,0);
});
test('La progression reste continue sous les mises à jour et les inversions de sens', () => {
  const sky=createDaylight();
  sky.set(true,0);
  for(let now=0;now<=3000;now+=50)sky.set(true,now);
  const before=sky.sample(3000);
  assert.ok(before.dark>.45 && before.dark<.5);
  sky.set(false,3000);
  assert.deepEqual(sky.sample(3000),before);
  assert.ok(sky.sample(3500).dark<before.dark);
  assert.equal(sky.sample(3500,true).dark,0);
  assert.equal(sky.sample(60000).dark,0);
  sky.set(true,60000,{elapsed:3000});
  assert.deepEqual(sky.sample(60000),before);
  sky.set(true,60000,{instant:true});
  assert.equal(sky.sample(60000).dark,1);
});

test('La partie solo commence de jour et une reconnexion reprend la transition en cours', () => {
  const sky=createDaylight();
  sky.set(true,0,{instant:true});
  sky.set(true,300,{instant:true,elapsed:0});
  assert.equal(sky.sample(300).dark,0);
  assert.equal(sky.sample(300+duskMs).dark,1);
  sky.set(false,11000,{instant:true,elapsed:dawnMs/2});
  assert.equal(sky.sample(11000).dark,.5);
});
