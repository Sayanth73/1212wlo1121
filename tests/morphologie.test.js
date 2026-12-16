import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {normalizeAppearance} from '../public/appearance.js';
import {buildCharacter} from '../public/characters.js';

const base={version:1,coat:'#a85643',skin:'#e9b78f',hair:'#56382e',scarf:'#a43c20',style:0,accessory:0};

test('les anciens profils et les quatre morphologies restent compatibles',()=>{
  assert.deepEqual(normalizeAppearance(base),base);
  for(let build=0;build<4;build++){
    const look=normalizeAppearance({...base,build});
    assert.equal(look.build,build);
    const root=new THREE.Group();
    const avatar=buildCharacter({root,seat:0,appearance:look});
    assert.equal(root.children.length,4);
    assert.equal(avatar.shoulders.children.length,3);
    assert.equal(avatar.head.position.y,2.39);
    assert.ok(avatar.leftArm.position.x<0 && avatar.rightArm.position.x>0);
    assert.doesNotThrow(()=>avatar.animate(2,{level:.5,spread:.3},1,1/60,.4,.25));
    assert.ok(avatar.head.getObjectByName('pupil').parent.position.y>.067);
  }
  assert.equal(normalizeAppearance({...base,build:4}),null);
  assert.equal(normalizeAppearance({...base,build:1.5}),null);
});

test('les morphologies changent la silhouette sans déplacer la place du personnage',()=>{
  const outlines=[];
  for(let build=0;build<4;build++){
    const root=new THREE.Group();
    buildCharacter({root,seat:2,appearance:{...base,build}});
    root.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(root);
    outlines.push(box.max.x-box.min.x);
    assert.ok(Math.abs(root.position.x)<1e-9);
    assert.ok(box.min.y>.85 && box.max.y<3.25);
  }
  assert.ok(outlines[1]<outlines[0]);
  assert.ok(outlines[2]>outlines[0]);
  assert.ok(outlines[3]>outlines[0]);
});
