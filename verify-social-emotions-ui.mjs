import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1100,height:760},deviceScaleFactor:.5}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.route('**/app.js*',async route=>{const response=await route.fetch();const code=(await response.text()).replace('const reproduction=','for(const c of habitat.children)c.visible=false;const reproduction=');await route.fulfill({response,body:code});});
 await page.goto('http://127.0.0.1:4173/');await page.waitForFunction(()=>window.windDiver?.social.encounters);await page.click('#pause');
 const result=await page.evaluate(()=>{
  const w=windDiver,empty={flowers:[],insects:[]},options={ecology:empty,main:{animal:w.animal,motion:w.motion,sim:w.sim}},record=()=>w.emotions.get(w.animal);
  w.reproduction.clear();w.emotions.reset();w.social.reset();
  for(let i=0;i<200;i++)w.emotions.update(.05,w.ageCandidates(),{...options,intruder:true});
  const alone={population:w.emotions.population,state:record().state,share:record().share};
  function population(count){w.reproduction.start(count===5?[2,2]:[2,3]);for(const s of w.reproduction.scenarios)for(const c of s.clusters){c.mergeTime=0;c.hatchAge=7;c.nutrition=36;}w.reproduction.update(.05,{deform:false});w.reproduction.time=3;w.reproduction.group.visible=false;}
  population(5);w.emotions.update(3,w.ageCandidates(),{...options,intruder:true});const five={population:w.emotions.population,state:record().state};
  population(6);w.emotions.update(3,w.ageCandidates(),options);
  const candidates=w.ageCandidates(),actors=candidates.map((c,i)=>{const motion=c.child?.adult.motion||w.motion,sim=c.child?.adult.sim||w.sim;motion.position.set(4,7,i<2?i:i*20);sim.setState('fly');return {key:c.key,position:motion.position,life:c.life,sim,laying:false};});
  function prepare(){w.social.reset();w.social.encounters.random=()=>0;for(const a of actors)w.social.encounters.record(a.key).wait=1e6;w.social.encounters.record(actors[0].key).wait=0;}
  prepare();w.social.update(.05,actors,{population:6});w.emotions.update(.05,candidates,options);w.emotions.update(1.3,candidates,options);
  const joy={state:record().state,reason:record().reason,gameMembers:actors[0].key.playGame?.members.length};
  prepare();actors[1].sim.energy=10;w.social.update(.05,actors,{population:6});w.emotions.update(.05,candidates,options);w.emotions.update(1.3,candidates,options);
  const sadness={state:record().state,reason:record().reason,speed:w.animal.emotionSpeedFactor};
  w.social.encounters.record(actors[0].key).wait=0;w.social.update(1,actors,{population:6});w.emotions.update(.05,candidates,options);w.emotions.update(1.3,candidates,options);
  const anger={state:record().state,reason:record().reason,arguments:w.social.encounters.arguments};
  w.emotions.restore();w.emotions.apply(candidates,w.animal);const inflated=w.animal.body.scale.x;
  w.reproduction.clear();w.social.update(.05,actors.slice(0,1),{population:1});w.emotions.restore();w.emotions.apply(w.ageCandidates(),w.animal);
  return {alone,five,joy,sadness,anger,inflated,dropped:{state:record().state,population:w.emotions.population,speed:w.animal.emotionSpeedFactor}};
 });
 assert.equal(result.alone.state,'normal');assert.equal(result.alone.share,1);assert.equal(result.five.population,5);assert.equal(result.five.state,'normal');assert.equal(result.joy.state,'joy');assert.equal(result.joy.gameMembers,2);assert.equal(result.sadness.state,'sadness');assert.equal(result.sadness.speed,.5);assert.equal(result.anger.state,'anger');assert.equal(result.anger.arguments,1);assert.ok(result.inflated>1.5);assert.deepEqual(result.dropped,{state:'normal',population:1,speed:1});
 await page.waitForTimeout(250);assert.ok((await page.locator('#normalShare').textContent()).includes('1/6'));assert.deepEqual(errors,[]);console.log(JSON.stringify({...result,errors}));
}finally{await browser.close();}
