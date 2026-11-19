import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {selectAgeTarget,inAgeRange} from './age-watch.js';
import {Reproduction} from './reproduction.js';
import {LifeCycle} from './life-cycle.js';
import * as T from 'three';
assert.equal(inAgeRange(new LifeCycle(20),0),false);assert.equal(inAgeRange(new LifeCycle(40),1),false);assert.equal(inAgeRange(new LifeCycle(60),2),true);
const parent=new T.Group(),r=new Reproduction(parent);r.start('2');const old=r.scenarios[0];for(const c of old.clusters){c.life=new LifeCycle(60);c.life.state='dead';}r.start('1',{preserve:true});r.pruneDead();assert.equal(r.archived.length,0);assert.equal(r.scenarios[0].count,1);assert.equal(old.lane.parent,null);r.clear();
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:4173/?view=environment');await page.waitForFunction(()=>window.windDiver?.ageCandidates);await page.uncheck('#autoSeasons');await page.click('#watchPrime');await page.waitForFunction(()=>document.getElementById('ageWatchStatus').textContent.includes('正在跟隨 20.'));
await page.click('#watchOld');await page.waitForFunction(()=>document.getElementById('ageWatchStatus').textContent.includes('目前沒有'));
await page.evaluate(()=>windDiver.life.setAge(50));await page.waitForFunction(()=>document.getElementById('ageWatchStatus').textContent.includes('50.0'));
await page.click('#watchYoung');await page.evaluate(()=>{const w=windDiver;w.reproduction.setSeason('summer');w.reproduction.advance(35);});await page.waitForFunction(()=>document.getElementById('ageWatchStatus').textContent.includes('成長期'));
await page.evaluate(()=>{for(const c of windDiver.reproduction.scenarios[0].clusters)c.life.setAge(25);});await page.waitForFunction(()=>document.getElementById('ageWatchStatus').textContent.includes('目前沒有'));
await page.check('#autoSeasons');await page.evaluate(()=>{const w=windDiver;w.seasons.year=61;w.seasons.set('winter');w.seasons.time=59.99;});await page.waitForFunction(()=>windDiver.seasons.year===62&&windDiver.reproduction.archived.length>0);assert.equal(await page.evaluate(()=>windDiver.reproduction.scenarios[0].formed),0);
await page.click('#cityView');assert.equal(await page.getAttribute('#watchYoung','aria-pressed'),'false');assert.deepEqual(errors,[]);console.log('PASS: age buttons, waiting and reselection, late-year reproduction, dead cohort resource cleanup, no browser errors.');}finally{await browser.close();}
