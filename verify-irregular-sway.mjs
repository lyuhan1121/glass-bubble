import assert from 'node:assert/strict';
import * as T from 'three';
import {snakeOffset} from './flower-meadow.js';
import {flowerSwayTraits} from './flower-sway.js';
const plants=Array.from({length:40},(_,i)=>({phase:i*.157,size:1}));
const traits=plants.map(f=>flowerSwayTraits(f));
assert.ok(new Set(traits.map(t=>t.rate.toFixed(4))).size>25);
assert.ok(new Set(traits.map(t=>t.amplitude.toFixed(4))).size>25);
let paused=0,moving=0;const speeds=[];
for(const f of plants){const samples=[];
 for(let t=0;t<90;t+=.1){
  assert.ok(snakeOffset(f,t,0).equals(new T.Vector3()));
  const p=snakeOffset(f,t),next=snakeOffset(f,t+.001),speed=p.distanceTo(next)/.001;
  assert.ok(Number.isFinite(speed)&&speed<5);assert.ok(p.length()<1.8);
  if(speed<.015)paused++;if(speed>.15)moving++;samples.push(speed);
 }
 speeds.push(samples.reduce((a,b)=>a+b,0)/samples.length);
 assert.ok(snakeOffset(f,12).distanceTo(snakeOffset(f,12))===0);
}
assert.ok(paused>100);assert.ok(moving>1000);assert.ok(Math.max(...speeds)>Math.min(...speeds)*2);
console.log(JSON.stringify({individuals:40,uniqueRates:new Set(traits.map(t=>t.rate.toFixed(4))).size,pausedSamples:paused,movingSamples:moving,continuous:true,rootsAnchored:true,reproducible:true}));
