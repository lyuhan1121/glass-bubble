import * as T from 'three';
import assert from 'node:assert/strict';
import {createHabitat,CITY} from './habitat.js';
import {NaturalMotion} from './motion.js';
import {Survival} from './simulation.js';
const scene=new T.Scene(),city=createHabitat(scene);assert.ok(city.roosts.length>500);assert.equal(new Set(city.roosts.map(r=>r.id)).size,city.roosts.length);assert.ok(city.roosts.every(r=>r.slots.every(p=>r.bounds.containsPoint(p))));
scene.updateMatrixWorld(true);const walls=city.apartments.getObjectByName('RoomWallsAndHoleFrames');for(const r of city.roosts){const entry=r.restRoute[r.restRoute.length-3],ray=new T.Raycaster(entry.clone().add(new T.Vector3(r.face,0,0)),new T.Vector3(-r.face,0,0),0,1.1);assert.equal(ray.intersectObject(walls).length,0,'Room opening must be an actual hole');}
function actor(seed,style){const m=new NaturalMotion(seed,CITY);m.preferredRestStyle=style;m.update(.05,'rest',3,[],new Survival());return m;}
const a=actor(2,'shared'),b=actor(3,'shared'),solo=actor(7,'solo'),sim=new Survival();assert.equal(a.roost.id,b.roost.id);assert.notEqual(a.roostSlot,b.roostSlot);assert.notEqual(solo.roost.id,a.roost.id);const reused=a.roost.id;for(let i=0;i<2400;i++){a.update(.05,'rest',3,[],sim);b.update(.05,'rest',3,[],sim);}assert.ok(a.perched&&b.perched);for(let i=0;i<1800;i++){a.update(.05,'fly',3,[],sim);b.update(.05,'fly',3,[],sim);}assert.equal(city.roosts.find(r=>r.id===reused).occupants.length,0);const rotate=actor(5,'rotate');assert.equal(rotate.roost.id,reused);assert.ok(city.roosts.every(r=>r.occupants.length<=r.slots.length));console.log(JSON.stringify({rooms:city.roosts.length,holesInEveryRoom:true,shared:true,solo:true,rotation:true,capacitySafe:true}));
