import assert from 'node:assert/strict';
import * as T from 'three';
import {Emotion} from './emotions.js';
import {CreatureEmotions} from './emotion-visuals.js';
import {createCreature,animateBubble} from './glass-bubble.js';
import {NaturalMotion} from './motion.js';
import {LifeCycle} from './life-cycle.js';
import {PooledCreatureLights} from './pooled-lights.js';
const times=[],states=new Set();let minimum=1;
for(let seed=1;seed<=40;seed++){
 const e=new Emotion(seed);let previous='normal',first=null;
 for(let season=0;season<12;season++){
  e.beginSeason(season);assert.equal(e.seasonTotal,0);assert.equal(e.state,'normal');
  for(let i=0;i<1200;i++){
   e.update(.05,{population:6,socialEvent:i%180===0?{id:season*1200+i,type:['play','argument','rejected'][Math.floor(i/180)%3],reason:'social event',ttl:4}:null});minimum=Math.min(minimum,e.share);assert.ok(e.share>=.2-1e-12);
   if(e.state!=='normal'){states.add(e.state);if(first===null)first=e.total;}
   if(e.state!==previous&&e.reason==='此個體的隨機情緒時刻')assert.ok(['joy','anger','sadness'].includes(e.state));previous=e.state;
  }
  assert.ok(e.seasonNormal>=12-1e-8);assert.ok(Math.abs(e.seasonTotal-60)<1e-8);
 }
 times.push(first);
}
assert.deepEqual([...states].sort(),['anger','joy','sadness']);assert.ok(times.every(Number.isFinite));
// A large lifetime normal balance may not fund an emotional episode in a new season.
const boundary=new Emotion(1);boundary.update(100,{model:true});boundary.beginSeason('winter');boundary.cooldown=0;boundary.update(.05,{population:6,danger:true});assert.equal(boundary.state,'normal');assert.equal(boundary.share,1);
const scene=new T.Scene(),model=createCreature(),key={},life=new LifeCycle(20),manager=new CreatureEmotions(),motion=new NaturalMotion(2),candidate={key,root:model.root,life,child:null};scene.add(model.root);const pooled=new PooledCreatureLights(scene);
const candidates=[candidate,...Array.from({length:5},()=>({key:{},root:model.root,life:new LifeCycle(20),child:{youngVisual:model}}))];
const record=manager.get(key);record.duration=8;record.remaining=5;record.total=30;
const colors={joy:0xffd21c,anger:0xff2636,sadness:0x297eff};
for(const state of ['joy','anger','sadness']){
 manager.restore();animateBubble(model,motion,.05,'fly',{});record.state=state;
 const bodyScale=model.body.scale.clone(),eye=model.eyes[0].position.clone(),core=model.glowMaterial.emissive.clone();
 manager.apply(candidates,model);assert.equal(model.glowMaterial.emissive.getHex(),colors[state]);assert.ok(model.glowMaterial.emissiveIntensity>=5);assert.ok(manager.halos.get(key).material.opacity>.4);
 pooled.update([model.root],new T.PerspectiveCamera());assert.equal(pooled.lights[0].color.getHex(),colors[state]);
 if(state==='anger'){assert.ok(model.body.scale.x/bodyScale.x>1.6);assert.ok(model.body.scale.y/bodyScale.y>1.7);assert.ok(model.eyes[0].position.distanceTo(eye)>.05);}
 if(state==='sadness')assert.equal(record.speed,.5);
 manager.restore();assert.ok(model.body.scale.equals(bodyScale));assert.ok(model.eyes[0].position.equals(eye));assert.ok(model.glowMaterial.emissive.equals(core));
}
record.state='sadness';record.duration=8;record.remaining=8;const start=record.strength;record.update(.6,{population:6});assert.ok(record.strength>start&&record.strength<1);assert.ok(record.speed>.5&&record.speed<1);
record.remaining=5;manager.update(.05,candidates,{ecology:{flowers:[],insects:[]},main:{animal:model,motion,sim:{food:65,catches:0,state:'fly'}}});assert.equal(key.emotionSpeedFactor,.5);
manager.beginSeason('new',[candidate]);assert.equal(key.emotionSpeedFactor,1);assert.equal(record.seasonTotal,0);assert.equal(record.state,'normal');
manager.reset();assert.equal(manager.halos.size,0);
console.log(JSON.stringify({individuals:40,seasons:12,minimumNormalShare:minimum,socialStates:[...states],distinctFirstTimes:new Set(times.map(t=>t.toFixed(2))).size,brightColors:true,inflation:true,sadSpeed:.5,pooledColors:true,seasonReset:true}));
