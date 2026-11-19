import assert from 'node:assert/strict';
import * as T from 'three';
import {Reproduction} from './reproduction.js';
import {LifeCycle} from './life-cycle.js';
import {chromium} from 'playwright';
const r=new Reproduction(new T.Group());
const creatures=[0,5,20,45,60].map((age,key)=>({key,life:new LifeCycle(age)}));
const rolls=[.2999,.3,.1,.9,.1,.95,.5,.5,.5,.5,.5,.5];let i=0;
const first=r.spring(1,creatures,{random:()=>rolls[i++]??.5});
assert.deepEqual(first,{year:1,population:4,parents:2,eggs:48,offspring:4});assert.equal(r.scenarios.length,2);assert.deepEqual(r.scenarios.map(s=>s.parent),[0,2]);assert.deepEqual(r.scenarios.map(s=>s.count),[1,3]);assert.ok(r.scenarios.every(s=>s.eggs.length===24&&s.startedAt===0));
assert.equal(r.spring(1,creatures,{random:()=>{throw Error('Repeated same-year draw');}}),first);
const old=[...r.scenarios];const next=r.spring(2,creatures,{random:()=>.8});assert.equal(next.eggs,0);assert.equal(r.scenarios.length,0);assert.equal(r.archived.length,2);assert.ok(old.every(s=>s.lane.parent===r.group));
const newPopulation=[...creatures,{key:5,life:new LifeCycle(1)}];assert.equal(r.spring(3,newPopulation,{random:()=>.1}).eggs,120);assert.equal(r.archived.length,2);r.clear();
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{const page=await browser.newPage({viewport:{width:1400,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>Math.random=()=>.1);await page.goto('http://127.0.0.1:4173/');await page.waitForFunction(()=>window.windDiver?.reproduction.annual);await page.uncheck('#autoSeasons');assert.equal(await page.evaluate(()=>windDiver.reproduction.annual.eggs),24);
await page.selectOption('#season','summer');await page.selectOption('#season','spring');assert.equal(await page.evaluate(()=>windDiver.reproduction.scenarios.length),1);
await page.evaluate(()=>{const w=windDiver;const c=w.reproduction.scenarios[0].clusters[0];c.life=new w.life.constructor(1);w.seasons.year=2;document.getElementById('season').dispatchEvent(new Event('change'));});await page.waitForFunction(()=>windDiver.reproduction.annual.year===2);assert.equal(await page.evaluate(()=>windDiver.reproduction.annual.eggs),48);assert.equal(await page.evaluate(()=>windDiver.reproduction.archived.length),1);await page.waitForFunction(()=>document.getElementById('populationStatus').textContent.includes('48')); assert.deepEqual(errors,[]);console.log('PASS: independent 30% draws, all living ages, 1–3 offspring, zero-birth years, preserved cohorts, no repeat spring draws, growing population egg counts, UI.');}finally{await browser.close();}
