import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {Survival} from './simulation.js';
const sim=new Survival(),states=new Set();for(let i=0;i<40000;i++){sim.update(.05,'auto',3);states.add(sim.state);for(const k of ['food','air','energy'])assert.ok(sim[k]>=0&&sim[k]<=100);}assert.ok(['fly','dive','rest'].every(s=>states.has(s)));assert.ok(sim.catches>0);
const buffer=await fs.readFile(new URL('./wind-diver.glb',import.meta.url));assert.equal(buffer.readUInt32LE(0),0x46546c67);const length=buffer.readUInt32LE(12);const gltf=JSON.parse(buffer.subarray(20,20+length).toString());assert.deepEqual(gltf.animations.map(a=>a.name),['Flight','Dive','Rest']);assert.ok(gltf.meshes.length>20);
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:4173');await page.waitForFunction(()=>window.windDiver?.renderer.info.render.calls>0);await page.waitForTimeout(1200);await page.screenshot({path:'habitat-preview.png'});
for(const mode of ['dive','rest','model','fly']){await page.selectOption('#mode',mode);await page.waitForTimeout(1000);assert.equal(await page.evaluate(()=>windDiver.sim.state),mode);if(mode==='model'){await page.waitForTimeout(1400);await page.screenshot({path:'model-preview.png'});}}
await page.click('#pause');const before=await page.evaluate(()=>windDiver.sim.time);await page.waitForTimeout(200);assert.equal(await page.evaluate(()=>windDiver.sim.time),before);await page.click('#pause');await page.click('#reset');assert.ok(await page.evaluate(()=>windDiver.sim.time)<1);
const downloadEvent=page.waitForEvent('download');await page.click('#export');const download=await downloadEvent;assert.equal(download.suggestedFilename(),'wind-diver.glb');assert.deepEqual(errors,[]);await page.setViewportSize({width:390,height:844});await page.screenshot({path:'mobile-preview.png'});console.log(JSON.stringify({states:[...states],catches:sim.catches,meshes:gltf.meshes.length,animations:gltf.animations.map(a=>a.name),browserErrors:errors,download:download.suggestedFilename()}));
}finally{await browser.close();}
