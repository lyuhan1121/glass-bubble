import assert from 'node:assert/strict';
import {ActivityPopulation} from './activity-preferences.js';
import {NaturalMotion} from './motion.js';
import {Survival} from './simulation.js';
import {CITY} from './habitat.js';
const population=new ActivityPopulation(),counts={explorer:0,waterside:0,roamer:0},positions={explorer:[],waterside:[],roamer:[]};
for(let i=0;i<50;i++){
 const key={},profile=population.assign(key);assert.equal(population.assign(key),profile);counts[profile.kind]++;
 const m=new NaturalMotion(i+1,CITY,profile),sim=new Survival();
 for(let j=0;j<4000;j++){m.update(.05,'fly',3,[],sim);if(j>1000)positions[profile.kind].push(Math.abs(m.position.z));assert.ok(Number.isFinite(m.position.length()));assert.ok(m.position.x>=-4&&m.position.x<=11);}
 m.reset();assert.equal(m.activityProfile,profile);
}
assert.deepEqual(counts,{explorer:20,waterside:20,roamer:10});
const means=Object.fromEntries(Object.entries(positions).map(([key,p])=>[key,p.reduce((a,b)=>a+b,0)/p.length]));
assert.ok(means.explorer>25);assert.ok(means.waterside<9);assert.ok(means.roamer>12);assert.ok(means.explorer>means.waterside*3);
console.log(JSON.stringify({counts,meanDistanceFromCenter:means,persistent:true}));
