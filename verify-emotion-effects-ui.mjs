import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1100,height:760},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 // Focus this render test on the creature; the full simulation logic remains active.
 await page.route('**/app.js*',async route=>{const response=await route.fetch();const code=(await response.text()).replace('const reproduction=','for(const c of habitat.children)c.visible=false;const reproduction=');await route.fulfill({response,body:code});});
 await page.goto('http://127.0.0.1:4173/');await page.waitForFunction(()=>window.windDiver?.emotions&&windDiver.renderer.info.render.calls>0);await page.click('#pause');
 await page.evaluate(()=>{const w=windDiver;w.reproduction.clear();w.reproduction.start([2,3]);for(const scenario of w.reproduction.scenarios)for(const c of scenario.clusters){c.mergeTime=0;c.hatchAge=7;c.nutrition=36;}w.reproduction.update(.05,{deform:false});w.reproduction.time=3;w.reproduction.group.visible=false;w.city.group.visible=false;w.scene.background.set(0x102535);w.camera.position.copy(w.motion.position).add({x:.8,y:.4,z:-1.8});w.controls.target.copy(w.motion.position);});
 const snapshots=[];
 for(const state of ['normal','joy','anger','sadness']){
  await page.evaluate(state=>{const w=windDiver,e=w.emotions.get(w.animal);e.state=state;e.duration=8;e.remaining=5;},state);
  await page.waitForTimeout(250);
  const sample=await page.evaluate(()=>{const w=windDiver,e=w.emotions.get(w.animal);return {state:e.state,color:w.animal.glowMaterial.emissive.getHex(),scale:w.animal.body.scale.toArray(),halo:w.emotions.halos.get(w.animal)?.material.opacity??0};});snapshots.push(sample);
  if(state!=='normal')await page.screenshot({path:'emotion-'+state+'-preview.png',clip:{x:0,y:0,width:775,height:760}});
 }
 assert.equal(snapshots[1].color,0xffd21c);assert.equal(snapshots[2].color,0xff2636);assert.equal(snapshots[3].color,0x297eff);assert.ok(snapshots[2].scale[0]>snapshots[0].scale[0]*1.6);
 const speeds={};
 for(const state of ['normal','sadness']){
  const start=await page.evaluate(state=>{const w=windDiver,e=w.emotions.get(w.animal);w.reproduction.clear();w.reproduction.start([2,3]);for(const scenario of w.reproduction.scenarios)for(const c of scenario.clusters){c.mergeTime=0;c.hatchAge=7;c.nutrition=36;}w.reproduction.update(.05,{deform:false});w.reproduction.time=3;w.reproduction.group.visible=false;w.social.reset();w.emotions.restore();w.motion.exiting=false;document.querySelector('#mode').value='fly';document.querySelector('#mode').onchange();w.sim.setState('fly');w.motion.position.set(4,6,0);w.motion.velocity.set(0,0,0);w.motion.target.set(4,6,12);w.motion.timer=100;w.motion.lastState='fly';e.state=state;e.duration=30;e.remaining=20;e.cooldown=1e6;w.animal.emotionSpeedFactor=e.speed;return w.motion.time;},state);
  await page.click('#pause');await page.waitForFunction(start=>windDiver.motion.time>=start+2,start);await page.click('#pause');speeds[state]=await page.evaluate(()=>windDiver.motion.velocity.length());
 }
 assert.ok(speeds.sadness<speeds.normal*.7,JSON.stringify(speeds));
 const lifetime=await page.evaluate(()=>windDiver.emotions.get(windDiver.animal).total);
 await page.selectOption('#season','winter');
 const reset=await page.evaluate(()=>{const w=windDiver,e=w.emotions.get(w.animal);return {season:e.season,seconds:e.seasonTotal,normal:e.seasonNormal,lifetime:e.total,speed:w.animal.emotionSpeedFactor};});
 assert.equal(reset.season,'1:winter');assert.equal(reset.seconds,0);assert.equal(reset.normal,0);assert.equal(reset.lifetime,lifetime);assert.equal(reset.speed,1);
 await page.evaluate(()=>{const w=windDiver,e=w.emotions.get(w.animal);w.seasons.time=59.975;w.seasons.automatic=true;e.seasonTotal=50;e.seasonNormal=20;e.cooldown=1e6;});
 await page.click('#pause');await page.waitForFunction(()=>windDiver.seasons.year===2);await page.click('#pause');
 const automatic=await page.evaluate(()=>{const w=windDiver,e=w.emotions.get(w.animal);return {season:e.season,seconds:e.seasonTotal,normal:e.seasonNormal,lifetime:e.total};});
 assert.equal(automatic.season,'2:spring');assert.ok(automatic.seconds<1);assert.equal(automatic.seconds,automatic.normal);assert.ok(automatic.lifetime>lifetime);
 assert.ok((await page.locator('#emotionExplanation').textContent()).includes('20%'));assert.deepEqual(errors,[]);
 console.log(JSON.stringify({snapshots,speeds,seasonReset:reset,automaticSeasonReset:automatic,errors}));
}finally{await browser.close();}
