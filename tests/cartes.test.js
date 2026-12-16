import test from 'node:test';
import assert from 'node:assert/strict';
import {roles} from '../public/catalog.js';
import {roleCard} from '../public/cards.js';

test('les 29 rôles possèdent chacun une illustration distincte et un texte lisible',()=>{
  assert.equal(Object.keys(roles).length,29);
  const visuals=new Set();
  for(const [id,[name,description]] of Object.entries(roles)){
    const card=roleCard(id,{deal:true});
    assert.match(card,new RegExp(name));
    assert.ok(card.includes(description));
    assert.ok(card.includes('bb-card-back'));
    assert.ok(card.includes('bb-card-art'));
    assert.ok(card.includes('bb-card-deal'));
    assert.ok(roleCard(id,{mini:true}).includes('bb-card-mini'));
    const illustration=card.match(/<svg class="bb-card-art"[\s\S]*?<\/svg>/)?.[0];
    assert.ok(illustration);
    assert.ok(!visuals.has(illustration),`Illustration identique pour ${id}`);
    visuals.add(illustration);
  }
  assert.equal(roleCard('unknown'), '');
});
