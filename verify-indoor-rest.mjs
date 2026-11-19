import * as T from 'three';
import assert from 'node:assert/strict';
import {NaturalMotion} from './motion.js';
import {CITY,createHabitat} from './habitat.js';
import {Survival} from './simulation.js';
const city=createHabitat(new T.Scene());assert.equal(city.room.name,'IndoorRestRoom');const motion=new NaturalMotion(8,CITY),sim=new Survival();let enteredWindow=false;
for(let i=0;i<1800;i++){motion.update(.05,'rest',3,[],sim);if(motion.position.x<-5&&motion.position.x>-5.5){enteredWindow=true;assert.ok(motion.position.y>7.6&&motion.position.y<9.6);assert.ok(Math.abs(motion.position.z)<.8);}}
assert.ok(enteredWindow);assert.ok(motion.perched);assert.ok(motion.position.distanceTo(CITY.nest)<.18);
const rest=motion.position.toArray();for(let i=0;i<250;i++)motion.update(.05,'fly',3,[],sim);assert.ok(motion.position.x>-4);assert.ok(!motion.exiting);console.log(JSON.stringify({rest,insideRoom:true,windowEntry:true,windowExit:true}));
