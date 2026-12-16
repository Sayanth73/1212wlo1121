import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { buildCharacter } from '../public/characters.js';
import { measureSpeech } from '../public/voice.js';

test('Une seule bouche change de forme, se ferme dans les pauses et respecte la réduction des animations', () => {
  const root = new Group();
  const avatar = buildCharacter({root,seat:2,colors:[0x334455,0xd7a589,0x392521]});
  const mouth = root.getObjectByName('mouth');
  const weights = mouth.morphTargetInfluences;
  assert.deepEqual(weights,[0,0,0]);
  function speak(hz, volume, motion = 1) {
    const samples = Float32Array.from({length:1024}, (_,i) => volume*Math.sin(i*2*Math.PI*hz/48000));
    const sound = measureSpeech(samples,48000);
    for(let i=0;i<18;i++) avatar.animate(i/60,sound,motion,1/60);
  }
  speak(240,.26);
  assert.ok(weights[0]>.96);
  speak(1095,.26);
  assert.ok(weights[1]>.94);
  speak(2400,.26);
  assert.ok(weights[2]>.96);
  speak(2400,0);
  assert.deepEqual(weights,[0,0,0]);
  speak(2400,.26,0);
  assert.deepEqual(weights,[0,0,0]);
  speak(240,.2);
  avatar.animate(1,null);
  assert.deepEqual(weights,[0,0,0]);
});
