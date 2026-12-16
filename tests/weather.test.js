import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WEATHER_EPISODE_MS, weatherAt, drawWeather2D } from '../public/climate.js';
import { buildWeather } from '../public/weather.js';

test('weather is identical for clients sharing a room clock and seed', () => {
  const input={weather:'auto',now:1_765_000_012_345,seed:'AMIS'};
  assert.deepEqual(weatherAt(input),weatherAt({...input}));
  assert.equal(weatherAt({...input,weather:'clear'}).intensity,0);
  assert.equal(weatherAt({...input,weather:'rain'}).intensity,1);
  assert.equal(weatherAt({...input,weather:'storm',flashes:false}).lightning,0);
  assert.equal(weatherAt({...input,weather:'invalid'}).kind,'clear');
  assert.equal(weatherAt({...input,now:NaN}).episode,0);
});

test('automatic episodes fade at boundaries', () => {
  for(let episode=1;episode<20;episode++){
    const start=weatherAt({seed:'AMIS',now:episode*WEATHER_EPISODE_MS});
    const middle=weatherAt({seed:'AMIS',now:episode*WEATHER_EPISODE_MS+WEATHER_EPISODE_MS/2});
    if(middle.kind==='clear') continue;
    assert.equal(start.intensity,0);
    assert.equal(middle.intensity,1);
  }
});

test('3D weather respects quality and disposes its GPU objects', () => {
  const scene=new THREE.Scene();
  const weather=buildWeather(scene);
  const camera=new THREE.PerspectiveCamera();
  const input={camera,t:10,dark:1,motion:1,orbit:{moon:[0,.8,0]},
    weather:'rain',now:1_000,seed:'AMIS',map:'bois'};
  const high=weather.update({...input,quality:'high'});
  assert.equal(high.kind,'rain');
  assert.ok(scene.children.length>4);
  const rain=scene.children.find(child=>child.isLineSegments&&child.geometry.getAttribute('delay'));
  assert.equal(rain.geometry.drawRange.count,3600);
  weather.update({...input,quality:'eco'});
  assert.equal(rain.geometry.drawRange.count,1000);
  weather.dispose();
  assert.equal(scene.children.length,0);
});

test('2D weather returns state and does not flash when effects are disabled', () => {
  let fills=0,strokes=0;
  const ctx={canvas:{width:640,height:360},save(){},restore(){},beginPath(){},
    moveTo(){},lineTo(){},stroke(){strokes++},fillRect(){fills++},
    createLinearGradient(){return {addColorStop(){}}}};
  const state=drawWeather2D(ctx,{weather:'rain',now:1_000,dark:0,flashes:false});
  assert.equal(state.kind,'rain');
  assert.equal(state.lightning,0);
  assert.equal(strokes,1);
  assert.equal(fills,0);
});
