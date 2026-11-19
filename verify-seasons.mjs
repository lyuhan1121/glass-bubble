import assert from 'node:assert/strict';
import {SeasonCycle} from './seasons.js';
const cycle=new SeasonCycle(60);assert.equal(cycle.name,'spring');assert.deepEqual(cycle.advance(240),['summer','autumn','winter','spring']);assert.equal(cycle.year,2);cycle.automatic=false;cycle.advance(900);assert.equal(cycle.name,'spring');cycle.set('summer');assert.equal(cycle.name,'summer');assert.equal(cycle.time,0);console.log('Spring -> summer -> autumn -> winter; manual selection and year cycle pass');
