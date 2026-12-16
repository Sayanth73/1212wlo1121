import test from 'node:test';
import assert from 'node:assert/strict';
import { spatialParameters } from '../public/voice.js';

const players = Array.from({length: 8}, (_, seat) => ({id: `p${seat}`, seat}));
const game = {me: {seat: 0}, players};
const state = {me: 'p0', game, players, voiceChannel: 'day'};

test('public voices follow the listener gaze and keep a useful distance floor', () => {
  const ahead = spatialParameters(state, 'p4', 0);
  const turned = spatialParameters(state, 'p4', Math.PI / 2);
  assert.ok(Math.abs(ahead.pan) < .02);
  assert.ok(Math.abs(turned.pan) > .7);
  assert.ok(ahead.gain >= .62 && ahead.gain <= 1);
});

test('private, dead and anonymous audio carry no positional information', () => {
  for (const voiceChannel of ['lovers', 'dead', 'wolves', 'vampires'])
    assert.deepEqual(spatialParameters({...state, voiceChannel}, 'p4', 1), {pan: 0, gain: 1});
  assert.deepEqual(spatialParameters(state, 'mask-hidden', 1), {pan: 0, gain: 1});
});
