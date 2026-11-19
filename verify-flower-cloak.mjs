import * as T from 'three';
import assert from 'node:assert/strict';
import {createCreature,animateBubble} from './glass-bubble.js';
import {createEcology} from './ecology.js';
import {NaturalMotion} from './motion.js';
import {flowerDistance,FLOWER_CLOAK_DISTANCE} from './flower-proximity.js';
const animal=createCreature(),ecology=createEcology(new T.Group()),motion=new NaturalMotion(1),plant=ecology.flowers[0];
const plantBox=new T.Box3().setFromObject(plant.plant);animal.body.geometry.computeBoundingBox();const bodyBox=animal.body.userData.sensingBounds||animal.body.geometry.boundingBox;
function place(gap){motion.position.set(plantBox.max.x-bodyBox.min.x+gap,plant.pos.y,plant.pos.z);motion.rotation.identity();animal.root.position.copy(motion.position);animal.root.quaternion.identity();return flowerDistance(animal,[plant]);}
for(const gap of [.02,.03,.04]){const distance=place(gap);assert.ok(Math.abs(distance-gap)<1e-6);const danger=distance<=FLOWER_CLOAK_DISTANCE+1e-9;assert.equal(danger,gap<=.03);animateBubble(animal,motion,2,'fly',{glow:true,flowerThreat:danger});if(danger){assert.ok(animal.cloak>.98);assert.equal(animal.glowMaterial.emissiveIntensity,0);assert.equal(animal.auraLight.intensity,0);assert.ok(animal.halos.every(h=>h.material.opacity===0));}else{assert.ok(animal.cloak<.02);assert.ok(animal.glowMaterial.emissiveIntensity>7);}}
console.log('2cm and 3cm: cloak and lights off; 4cm: restored');
