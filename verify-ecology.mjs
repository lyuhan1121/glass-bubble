import * as T from 'three';
import assert from 'node:assert/strict';
import {createEcology} from './ecology.js';
import {CITY} from './habitat.js';
import {NaturalMotion} from './motion.js';
import {Survival} from './simulation.js';
const ecology=createEcology(new T.Group()),motion=new NaturalMotion(35,CITY),sim=new Survival();
for(let i=0;i<24000;i++){const dt=.05;ecology.update(dt,i*dt,3);sim.update(dt,'auto',3,{submerged:motion.position.y<0,perched:motion.perched,gliding:motion.gliding});motion.update(dt,sim.state,3,ecology.foods,sim);}
assert.ok(ecology.stats.insectsEaten>0);assert.ok(ecology.stats.leavesDropped>0);assert.ok(sim.catches>0);assert.ok(ecology.falling.length<=60);assert.equal(ecology.foods.length,100);assert.ok(ecology.foods.every(f=>f.nutrition===3&&f.fish.position.y<0));console.log(JSON.stringify({flowers:ecology.flowers.length,trees:ecology.trees.length,plankton:ecology.foods.length,insectsEaten:ecology.stats.insectsEaten,leavesDropped:ecology.stats.leavesDropped,foodEaten:sim.catches}));
