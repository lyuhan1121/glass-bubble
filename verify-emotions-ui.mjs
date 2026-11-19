import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'msedge',headless:true,timeout:20000,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4173/?view=environment');
 await page.waitForFunction(()=>window.windDiver?.emotions&&document.querySelector('#normalShare').textContent.includes('%'),{timeout:30000});
 await page.click('#pause');
 const results=await page.evaluate(()=>{
  const w=windDiver,main={animal:w.animal,motion:w.motion,sim:w.sim};
  const counts={flowers:w.ecology.flowers.length,trees:w.ecology.trees.length,food:w.ecology.foods.length};
  w.emotions.reset();w.reproduction.start([2,3]);for(const scenario of w.reproduction.scenarios)for(const c of scenario.clusters){c.mergeTime=0;c.hatchAge=7;c.nutrition=36;}w.reproduction.update(.05,{deform:false});
  let minimum=1,emotional=0;
  for(let i=0;i<1200;i++){w.emotions.update(.05,w.ageCandidates(),{ecology:w.ecology,intruder:true,main});const e=w.emotions.get(w.animal);minimum=Math.min(minimum,e.share);if(e.state!=='normal')emotional++;}
  const initial=w.emotions.summary(w.ageCandidates()[0]);
  w.reproduction.start('1');w.reproduction.advance(50);w.reproduction.setSeason('summer');w.reproduction.advance(10);
  const child=w.reproduction.scenarios[0].clusters[0];
  w.emotions.update(.05,w.ageCandidates(),{ecology:w.ecology,main});const record=w.emotions.get(child),before=record.total;
  child.nutrition=36;w.reproduction.update(.05,{deform:false});
  w.emotions.update(.05,w.ageCandidates(),{ecology:w.ecology,main});
  const continued=w.emotions.get(child)===record&&record.total>before&&!!child.adult;
  w.emotions.restore();w.emotions.apply(w.ageCandidates(),w.animal);w.emotions.restore();
  return {counts,minimum,emotional,initial,continued,childShare:record.share};
 });
 assert.ok(results.minimum>=.2-1e-12);assert.ok(results.emotional>0);assert.ok(results.continued);assert.ok(results.childShare>=.2-1e-12);
 assert.ok(results.counts.flowers>900);assert.equal(results.counts.trees,6);assert.equal(results.counts.food,100);
 const paused=await page.evaluate(()=>windDiver.emotions.get(windDiver.animal).total);
 await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>windDiver.emotions.get(windDiver.animal).total),paused);
 await page.screenshot({path:'emotions-preview.png'});
 await page.click('#reset');
 assert.equal(await page.evaluate(()=>windDiver.emotions.get(windDiver.animal).total),0);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({...results,paused:true,reset:true,errors}));
}finally{await browser.close();}
