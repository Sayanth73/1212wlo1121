import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { APPEARANCE_OPTIONS, getLook, normalizeAppearance } from '../public/appearance.js';
import { face } from '../public/art.js';
import { buildCharacter } from '../public/characters.js';

test('une apparence choisie est bornée, canonique et indépendante du rôle et de la place',()=>{
  const raw={version:1,coat:'#A85643',skin:'#b68569',hair:'#262d34',scarf:'#224b60',style:5,accessory:3,role:'wolf',team:'wolf'};
  const chosen=normalizeAppearance(raw);
  assert.deepEqual(chosen,{version:1,coat:'#a85643',skin:'#b68569',hair:'#262d34',scarf:'#224b60',style:5,accessory:3});
  assert.deepEqual(getLook(1,chosen),getLook(19,chosen));
  assert.equal(normalizeAppearance(null),null);
  assert.equal(normalizeAppearance({...raw,coat:'#ffffff'}),null);
  assert.equal(normalizeAppearance({...raw,style:7}),null);
  assert.equal(normalizeAppearance({...raw,accessory:-1}),null);
  assert.equal(normalizeAppearance({...raw,version:2}),null);
});

test('les portraits et les personnages reprennent les couleurs personnalisées',()=>{
  const appearance={version:1,coat:APPEARANCE_OPTIONS.coat[7],skin:APPEARANCE_OPTIONS.skin[12],hair:APPEARANCE_OPTIONS.hair[9],scarf:APPEARANCE_OPTIONS.scarf[4],style:4,accessory:1};
  const portrait=face(8,appearance);
  assert.ok(portrait.includes(appearance.skin));
  assert.ok(portrait.includes(appearance.hair));
  assert.ok(portrait.includes(appearance.coat));
  assert.ok(portrait.includes(appearance.scarf));
  assert.ok(!portrait.includes('wolf'));
  const root=new THREE.Group();
  const model=buildCharacter({root,seat:8,appearance});
  assert.ok(root.children.length>=4);
  const eyes=[],brows=[];
  root.traverse(part=>{if(part.name==='pupil')eyes.push(part);if(part.name==='eyebrow')brows.push(part);});
  assert.equal(eyes.length,2);assert.equal(brows.length,2);
  const before=eyes[0].parent.position.x;
  model.animate(2,{level:.7,spread:.6},1,1/60,.8);
  assert.ok(eyes[0].parent.position.x>before);
  assert.ok(brows[0].position.y>.171);
});
