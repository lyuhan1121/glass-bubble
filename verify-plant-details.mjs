import * as T from 'three';
import assert from 'node:assert/strict';
import {createEcology} from './ecology.js';
const ecology=createEcology(new T.Group()),flower=ecology.flowers[0],prey=ecology.insects[0];
assert.ok(ecology.trees.every(t=>t.tree.scale.equals(new T.Vector3(2,2,2))&&t.tree.position.y===1.65));
// Isolate a capture so its timing and visible prey can be checked precisely.
for(const insect of ecology.insects)insect.hidden=100;
prey.hidden=0;prey.timer=10;prey.fly.position.copy(flower.pos);prey.target.copy(flower.pos);
let time=0;function advance(seconds){for(let left=seconds;left>1e-9;){const dt=Math.min(.01,left);time+=dt;ecology.update(dt,time);left-=dt;}}
advance(.01);assert.equal(flower.stage,'closing');assert.equal(flower.prey,prey);assert.equal(ecology.stats.insectsEaten,0);assert.ok(prey.fly.visible);
advance(.3);assert.ok(flower.closed>.3&&flower.closed<.7);assert.ok(prey.fly.visible);assert.equal(ecology.stats.insectsEaten,0);
advance(.4);assert.equal(flower.stage,'holding');assert.equal(flower.closed,1);assert.equal(ecology.stats.insectsEaten,1);assert.equal(prey.fly.visible,false);
for(const lobe of flower.lobes)assert.equal(lobe.rotation.x,-1.38);
advance(1.6);assert.equal(flower.stage,'opening');assert.ok(flower.closed>0&&flower.closed<1);
advance(1.1);assert.equal(flower.stage,'open');assert.equal(flower.closed,0);assert.equal(ecology.stats.insectsEaten,1);
// Fallen leaves retain the doubled tree scale, including reused leaf objects.
advance(20);assert.ok(ecology.falling.length>0);assert.ok(ecology.falling.every(l=>Math.abs(l.mesh.scale.x-.48)<1e-10));
ecology.reset();assert.ok(ecology.flowers.every(f=>!f.prey&&f.stage==='open'&&f.lobes.every(l=>l.rotation.x===0)));assert.ok(ecology.insects.every(i=>!i.capturedBy));
console.log(JSON.stringify({trees:'2x, roots unchanged',capture:'close 0.65s, hold 1.1s, reopen 1.55s',visiblePrey:true,fallenLeaves:'2x',reset:true}));
