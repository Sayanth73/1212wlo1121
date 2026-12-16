import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { salon } from '../scripts/recette/salon.js';

test('Aucun souffle après les sons de vote et de rôle, même sous la pluie', {timeout:15000}, async t => {
  const game=await salon();
  t.after(()=>game.close());
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.route('**/app.js',route=>route.fulfill({contentType:'text/javascript',body:''}));
  await page.goto(game.url);
  const results=await page.evaluate(async()=>{
    const results={};
    for(const cue of ['seer','captain','vote','tiebreak','select','click']){
      for(const weather of ['clear','rain']){
        const period=cue==='seer'?'night':'day';
        const rate=48000;
        const ctx=new OfflineAudioContext(1,rate*4,rate);
        window.AudioContext=class {constructor(){return ctx;}};
        const sound=await import('/audio.js?'+cue+weather);
        sound.unlock();
        sound.ambience(period);
        sound.updateWeatherAudio({weather,now:24000});
        sound.cue(cue);
        const data=(await ctx.startRendering()).getChannelData(0);
        function rms(start,end){
          let sum=0;
          for(let i=start*rate;i<end*rate;i++)sum+=data[i]*data[i];
          return Math.sqrt(sum/((end-start)*rate));
        }
        results[cue+' '+weather]={cue:rms(0,1),tail:rms(2,4)};
        sound.ambience(null);
      }
    }
    return results;
  });
  for(const [name,sample] of Object.entries(results)){
    assert.ok(sample.cue>0, 'Signal absent pour '+name);
    assert.equal(sample.tail,0,'Bruit continu après '+name);
  }
});
