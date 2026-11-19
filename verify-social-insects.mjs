import assert from 'node:assert/strict';
import * as T from 'three';
import {SocialPlay} from './social-play.js';
import {LifeCycle} from './life-cycle.js';
import {Survival} from './simulation.js';
import {createCreature,animateBubble} from './glass-bubble.js';
import {NaturalMotion} from './motion.js';
import {insectDistance,INSECT_CLOAK_DISTANCE} from './insect-proximity.js';
import {createEcology} from './ecology.js';
for(const [random,count] of [[()=>0,2],[()=>.99,5]]){const p=new SocialPlay(new T.Group(),{random}),actors=Array.from({length:8},(_,i)=>({key:{},position:new T.Vector3(4,7,i*.1),life:new LifeCycle(25),sim:new Survival()}));p.update(6,actors);assert.equal(p.games[0].members.length,count);assert.ok(p.games.every(g=>g.members.length>=2&&g.members.length<=5));assert.equal(new Set(p.games.flatMap(g=>g.members.map(a=>a.key))).size,p.games.reduce((n,g)=>n+g.members.length,0));p.update(3,actors);assert.ok(p.passes>0);const m=new NaturalMotion();m.position.copy(actors[0].position);assert.equal(p.move(actors[0].key,m,.05),true);p.update(25,actors);assert.equal(p.games.length,0);assert.equal(actors[0].key.stress,0);}
const lonely=new SocialPlay(new T.Group()),two=Array.from({length:2},()=>({key:{},position:new T.Vector3(4,7,0),life:new LifeCycle(25),sim:new Survival()}));lonely.update(20,two);assert.equal(lonely.games.length,0);
const model=createCreature(),motion=new NaturalMotion(),body=model.body.userData.sensingBounds,fly=new T.Group();fly.add(new T.Mesh(new T.SphereGeometry(.01,8,6),new T.MeshBasicMaterial()));const insect={fly,hidden:0};model.root.position.set(0,0,0);motion.position.set(0,0,0);fly.position.set(body.max.x+.01+.02,0,0);assert.ok(Math.abs(insectDistance(model,[insect])-.02)<1e-6);animateBubble(model,motion,2,'fly',{insectThreat:insectDistance(model,[insect])<=INSECT_CLOAK_DISTANCE+1e-6});assert.ok(model.cloak>.99);assert.equal(model.auraLight.intensity,0);fly.visible=false;assert.equal(insectDistance(model,[insect]),Infinity);
const ecology=createEcology(new T.Group());const roam=ecology.insects.filter(i=>i.roaming);assert.equal(roam.length,6);assert.ok(roam.every(i=>!i.fly.visible));let observedRoamer=false;for(let t=0;t<40;t+=.1){ecology.update(.1,t);observedRoamer ||= roam.some(i=>i.fly.visible);}assert.ok(observedRoamer);ecology.reset();console.log('PASS: crowd stress, 2–5 unique players, bubble passes and recovery, sparse population no play, 2 cm insect cloak, invisible insects ignored, intermittent roaming insects.');
