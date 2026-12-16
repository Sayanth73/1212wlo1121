import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {createArrivals} from '../public/arrivals.js';

function avatar() {
  return {root:new Group(), character:new Group(), legs:[new Group(), new Group()],
    leftArm:new Group(), rightArm:new Group()};
}

function atRest(a) {
  for (const part of [a.character, ...a.legs]) assert.equal(part.position.length(), 0);
  assert.equal(a.leftArm.position.z, 0);
  assert.equal(a.rightArm.position.z, 0);
}

function lobby() {
  const arrivals = createArrivals();
  const a = avatar();
  const avatars = new Map([['a', a], ['b', avatar()]]);
  const sync = (...ids) => arrivals.sync(true, ids.map(id => ({id})), avatars, 0);
  sync('b');
  assert.equal(arrivals.update(0, 1), false);
  sync('b', 'a');
  return {a, arrivals, avatars, sync};
}

test('Les pieds prennent appui au sol puis sur le socle sans perturber la parole', () => {
  const {a, arrivals} = lobby();
  a.leftArm.rotation.x = .37;
  assert.equal(arrivals.update(0, 1), true);
  const foot = i => a.legs[i].position.clone().add(a.character.position);
  const planted = foot(1);
  assert.ok(Math.abs(planted.y+.94-.593)<1e-8);
  assert.ok(planted.z > 1);
  arrivals.update(135, 1);
  assert.ok(foot(1).distanceTo(planted)<1e-8);
  assert.ok(foot(0).y > planted.y && foot(0).z < planted.z);
  for (let t=140; t<1500; t+=10) {
    arrivals.update(t, 1);
    for (const leg of a.legs) assert.ok(leg.position.y >= -.13);
    for (const p of [foot(0), foot(1)]) {
      if (p.z < .90) assert.ok(p.y >= -1e-8);
    }
  }
  atRest(a);
  assert.equal(a.leftArm.rotation.x, .37);
  assert.equal(arrivals.update(1600, 1), false);
});

test('Une nouvelle apparence ou un retour dans le salon ne relance pas la marche', () => {
  const {a, avatars, arrivals, sync} = lobby();
  arrivals.update(200, 1);
  avatars.set('a', avatar());
  sync('a','b');
  atRest(a);
  assert.equal(arrivals.update(210, 1), true);
  assert.equal(arrivals.update(220, 1), false);
  sync('b');
  sync('a','b');
  assert.equal(arrivals.update(230, 1), false);
});

test('La sortie du salon et la réduction des animations rétablissent la pose immédiatement', () => {
  for (const exit of [true, false]) {
    const {a, arrivals, avatars, sync} = lobby();
    arrivals.update(400, 1);
    assert.ok(a.character.position.z > 0);
    if (exit) arrivals.sync(false, [], avatars, 420);
    else arrivals.update(420, 0);
    atRest(a);
    arrivals.update(430, 1);
    sync('b', 'a');
    assert.equal(arrivals.update(440, 1), false);
  }
});
