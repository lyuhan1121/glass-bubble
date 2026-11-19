import assert from 'node:assert/strict';
import {Emotion} from './emotions.js';
import {CreatureEmotions} from './emotion-visuals.js';
import {createCreature} from './glass-bubble.js';
import {LifeCycle} from './life-cycle.js';
const seen=new Set(),shares=[];
for(let seed=1;seed<=80;seed++){
 const e=new Emotion(seed);let minimum=1;
 for(let i=0;i<10000;i++){
  const phase=Math.floor(i/1000)%5,dt=[.001,.05,.17,2,11][i%5];
  e.update(dt,{population:6,socialEvent:phase>=1&&phase<=3&&i%60===0?{id:i,type:['play','argument','rejected'][phase-1],reason:'social event',ttl:4}:null,danger:phase===0,playing:phase===1,food:phase===2?0:70,catches:Math.floor(i/50),company:phase===3,season:Math.floor(i/200)});
  assert.ok(e.share>=.2-1e-12,`individual ${seed} at ${i}: ${e.share}`);
  assert.ok(e.share>=.2-1e-12);minimum=Math.min(minimum,e.share);seen.add(e.state);
 }
 const snapshot=JSON.stringify(e);for(const dt of [0,-1,NaN,Infinity])e.update(dt,{danger:true});assert.equal(JSON.stringify(e),snapshot);
 shares.push(minimum);
}
for(const state of ['normal','joy','fear','anger','sadness'])assert.ok(seen.has(state),state);
// Exact boundary: a reserved episode must remain affordable throughout its duration.
const e=new Emotion(1);for(let i=0;i<50000;i++){e.update(.05,{population:6,danger:true});assert.ok(e.share>=.2-1e-12);}
// Creature overlays restore exactly, without changing position or lifecycle colors.
const model=createCreature({effects:false}),key={},life=new LifeCycle(20),manager=new CreatureEmotions();
const record=manager.get(key);record.state='anger';record.total=30;
const candidate={key,root:model.root,life,child:null};
const candidates=[candidate,...Array.from({length:5},()=>({key:{},root:model.root,life:new LifeCycle(20),child:{youngVisual:model}}))];
const before=model.body.material.color.clone(),rotation=model.wings[0].rotation.clone(),position=model.root.position.clone();
manager.apply(candidates,model);assert.notDeepEqual(model.body.material.color,before);assert.deepEqual(model.root.position,position);
manager.restore();assert.deepEqual(model.body.material.color,before);assert.ok(model.wings[0].rotation.equals(rotation));
manager.reset();assert.equal(manager.get(key).total,0);
console.log(JSON.stringify({individuals:80,steps:800000,states:[...seen],minimum:Math.min(...shares),differentProfiles:new Set(shares.map(n=>n.toFixed(4))).size,restored:true}));
