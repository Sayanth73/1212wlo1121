import test from 'node:test';
import assert from 'node:assert/strict';
import { orbitAt, skyBodies } from '../public/orbit.js';
import { createDaylight, duskMs, dawnMs } from '../public/daylight.js';

const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0);
const length = vector => Math.hypot(...vector);
const near = (actual, expected, message, tolerance = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `${message} (${actual} au lieu de ${expected})`);

test('Soleil et lune parcourent le même grand cercle à un demi-tour d’écart', () => {
  for (let i = -24; i <= 48; i++) {
    const turn = i / 48;
    const { sun, moon } = orbitAt(turn);
    near(length(sun), 1, `soleil unitaire à ${turn}`);
    near(length(moon), 1, `lune unitaire à ${turn}`);
    near(dot(sun, moon), -1, `astres opposés à ${turn}`);
    const next = orbitAt(turn + 1);
    for (let axis = 0; axis < 3; axis++) {
      near(sun[axis], next.sun[axis], `soleil périodique sur l'axe ${axis}`);
      near(moon[axis], next.moon[axis], `lune périodique sur l'axe ${axis}`);
    }
  }
});

test('Les deux astres traversent le ciel latéralement et s’échangent aux horizons opposés', () => {
  const noon = orbitAt(0), sunset = orbitAt(.25);
  const midnight = orbitAt(.5), sunrise = orbitAt(.75);
  near(noon.sun[1], midnight.moon[1], 'même hauteur au sommet des arches');
  assert.ok(noon.sun[1] > .3 && noon.moon[1] < -.3);
  assert.ok(midnight.moon[1] > .3 && midnight.sun[1] < -.3);
  near(sunset.sun[1], 0, 'soleil à l’horizon du soir');
  near(sunrise.moon[1], 0, 'lune à l’horizon du matin');
  assert.ok(sunset.sun[0] > .75 && sunrise.moon[0] > .75,
    'soleil et lune se couchent du même côté');
  assert.ok(sunrise.sun[0] < -.75 && sunset.moon[0] < -.75,
    'soleil et lune se lèvent de l’autre côté');
  assert.ok(orbitAt(.125).sun[0] > noon.sun[0] && sunset.sun[0] > noon.sun[0],
    'le soleil traverse le ciel vers le côté du coucher');
});

test('Des écarts de phase égaux donnent des angles égaux sur la sphère', () => {
  const steps = Array.from({ length: 16 }, (_, i) => orbitAt(i / 16).sun);
  const cosines = steps.map((point, index) => dot(point, steps[(index + 1) % steps.length]));
  for (const value of cosines) near(value, Math.cos(Math.PI / 8), 'pas angulaire uniforme');
});

test('L’horloge conserve le sens midi, minuit, midi malgré les messages répétés', () => {
  const clock = createDaylight();
  const first = clock.sample(0).turn;
  clock.set(true, 0);
  const evening = [];
  for (let now = 0; now <= duskMs; now += duskMs / 8) {
    clock.set(true, now);
    evening.push(clock.sample(now).turn);
  }
  assert.ok(evening.every((turn, index) => !index || turn >= evening[index - 1]));
  near(evening[0], first, 'midi au départ');
  near(evening.at(-1), first + .5, 'minuit après la transition');

  clock.set(false, duskMs);
  const morning = [];
  for (let now = duskMs; now <= duskMs + dawnMs; now += dawnMs / 8) {
    clock.set(false, now);
    morning.push(clock.sample(now).turn);
  }
  assert.ok(morning.every((turn, index) => !index || turn >= morning[index - 1]));
  near(morning[0], evening.at(-1), 'continuité au passage à l’aube');
  near(morning.at(-1), first + 1, 'midi suivant');
});

test('La trajectoire dépend du temps écoulé et reste stable à cadence variable', () => {
  const fine = createDaylight(), coarse = createDaylight();
  fine.set(true, 400);
  coarse.set(true, 400);
  for (let now = 400; now <= 400 + duskMs; now += 16) fine.sample(now);
  for (let now = 400; now <= 400 + duskMs; now += 317) coarse.sample(now);
  near(fine.sample(400 + duskMs * .62).turn,
    coarse.sample(400 + duskMs * .62).turn, 'même position après des cadences différentes');
});

test('Astres fixes conserve le même axe de visée et évite la superposition des disques', () => {
  const sky=createDaylight();
  sky.set(true,0);
  const position = skyBodies(sky.sample(0),true).sun;
  for(let i=0;i<=100;i++){
    const light=sky.sample(duskMs*i/100);
    const fixed=skyBodies(light,true);
    assert.deepEqual(fixed.sun,position);
    assert.deepEqual(fixed.moon,position);
    assert.equal(fixed.sunOpacity*fixed.moonOpacity,0);
  }
  near(skyBodies(sky.sample(0),true).sunOpacity,1,'plein jour');
  near(skyBodies(sky.sample(duskMs),true).moonOpacity,1,'pleine nuit');
});
test('Les 2 demi-tours se raccordent même après le changement de jour', () => {
  const sky=createDaylight();
  let now=0;
  for(let half=0;half<12;half++) {
    const night=half%2===0;
    const duration=night?duskMs:dawnMs;
    sky.set(night,now);
    near(sky.sample(now).turn,half/2,'début du demi-tour');
    near(sky.sample(now+duration/2).turn,half/2+.25,'horizon');
    now+=duration;
    near(sky.sample(now).turn,(half+1)/2,'fin du demi-tour');
  }
});

test('Un nouvel aperçu juste avant la fin du crépuscule ne fait pas reculer la lune', () => {
  const sky = createDaylight();
  sky.set(true,0);
  const change = duskMs-160;
  const before = sky.sample(change);
  sky.set(false,change);
  near(sky.sample(change).turn,before.turn,'aucun saut lors du clic');
  assert.ok(sky.sample(change+700).turn>before.turn);
  near(sky.sample(change+dawnMs).turn,1,'midi suivant');
});
