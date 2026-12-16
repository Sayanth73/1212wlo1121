import {randomInt} from 'node:crypto';
export {defaultConfig,deckOf,parseConfig,startError} from './public/composition.js';

export function shuffled(items){
  const list=[...items];
  for(let i=list.length-1;i>0;i--){
    const j=randomInt(i+1);
    [list[i],list[j]]=[list[j],list[i]];
  }
  return list;
}
