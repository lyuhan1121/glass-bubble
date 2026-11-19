import assert from 'node:assert/strict';
import * as T from 'three';
import {flowerAnimation} from './flower-animation.js';
import {createEcology} from './ecology.js';
const ecology=createEcology(new T.Group()),f=ecology.meadow.flowers[0],batch=ecology.meadow.batches[3];
for(const insect of ecology.insects)insect.hidden=1000;
// Every phase independently reaches full open and full closed without eating an insect.
for(let phase=0;phase<6.3;phase+=.1){let min=1,max=0;for(let t=0;t<16;t+=.05){const p=flowerAnimation(0,t,phase);min=Math.min(min,p.closed);max=Math.max(max,p.closed);}assert.equal(min,0);assert.equal(max,1);}
const snapshots=[];for(const time of [0,6,6.5,8,9]){
 f.phase=0;ecology.update(.01,time);const matrix=new T.Matrix4();batch.getMatrixAt(0,matrix);snapshots.push({time,closed:f.closed,matrix:matrix.toArray()});
}
assert.equal(snapshots[0].closed,0);assert.ok(snapshots[1].closed>0&&snapshots[1].closed<1);assert.equal(snapshots[2].closed,1);assert.ok(snapshots[3].closed>0&&snapshots[3].closed<1);assert.equal(snapshots[4].closed,0);
assert.notDeepEqual(snapshots[0].matrix,snapshots[2].matrix);assert.deepEqual(snapshots[0].matrix,snapshots[4].matrix);
assert.equal(ecology.stats.insectsEaten,0);
// Captures override search motion at any time of day and preserve the original sequence.
for(const [cooldown,expected] of [[3.3,0],[2.65,1],[1.6,1],[0,0]])assert.ok(Math.abs(flowerAnimation(cooldown,0,0).closed-expected)<1e-9);
const active=ecology.flowers.filter(f=>f.closed>.1).length;assert.ok(active>ecology.flowers.length*.1);assert.ok(active<ecology.flowers.length*.6);
ecology.reset();assert.ok(ecology.flowers.every(f=>f.closed===0));
console.log(JSON.stringify({visibleInstanceMatrices:true,independentSearchCycles:true,activeFlowers:active,total:ecology.flowers.length,noFakeCaptures:true,reset:true}));
