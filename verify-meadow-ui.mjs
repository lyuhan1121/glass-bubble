import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:4173/');await page.waitForFunction(()=>window.windDiver?.ecology.meadow&&windDiver.renderer.info.render.calls>0);
 await page.click('#pause');
 const result=await page.evaluate(()=>{
  const w=windDiver,e=w.ecology,m=e.meadow;
  const locations=m.flowers.map(f=>f.plant.position.clone()),sizes=m.flowers.map(f=>f.size);
  const blocked=locations.filter(p=>w.city.buildingBounds.some(b=>p.x>b.minX-1.7&&p.x<b.maxX+1.7&&p.z>b.minZ-1.7&&p.z<b.maxZ+1.7));
  const f=m.flowers.find(f=>f.plant.position.x<-25&&Math.abs(f.plant.position.z)<6),p=e.insects[20];
  for(const insect of e.insects)insect.hidden=100;
  e.update(.01,0);const before=f.pos.clone();e.update(.01,2);const sway=before.distanceTo(f.pos);
  p.hidden=0;p.timer=100;p.flower=f;p.fly.position.copy(f.pos);p.target.copy(f.pos);e.update(.01,2.01);const captured=p.capturedBy===f;
  for(let i=0;i<80;i++)e.update(.01,2.02+i*.01);
  w.camera.position.copy(f.pos).add({x:2,y:1.8,z:3.2});w.controls.target.copy(f.pos);
  return {flowers:e.flowers.length,batched:m.flowers.length,batches:m.batches.length,insects:e.insects.length,minSize:Math.min(...sizes),maxSize:Math.max(...sizes),blocked:blocked.length,clearWater:locations.every(p=>p.x<=-.9||p.x>=9.4||p.x>.9&&p.x<7.6&&Math.abs(p.z)>5&&Math.abs(p.z)<25&&!(p.x>2.7&&p.x<5.3)),sway,captured,closed:f.closed,eaten:e.stats.insectsEaten,profile:document.querySelector('#activityStatus').textContent};
 });
 assert.ok(result.flowers>900);assert.equal(result.batches,5);assert.equal(result.blocked,0);assert.ok(result.clearWater);assert.ok(result.sway>0);assert.ok(result.captured);assert.equal(result.closed,1);assert.ok(result.eaten>0);assert.ok(result.maxSize>result.minSize*2);assert.ok(result.profile.length>20);
 await page.waitForTimeout(300);await page.screenshot({path:'snake-flower-closeup.png'});
 await page.evaluate(()=>{windDiver.camera.position.set(6,75,95);windDiver.controls.target.set(3,1.65,0);});await page.waitForTimeout(300);await page.screenshot({path:'dense-flower-meadow.png'});
 assert.deepEqual(errors,[]);console.log(JSON.stringify({...result,errors}));
}finally{await browser.close();}
