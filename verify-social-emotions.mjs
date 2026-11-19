import assert from 'node:assert/strict';
import * as T from 'three';
import {Emotion} from './emotions.js';
import {SocialPlay} from './social-play.js';
import {LifeCycle} from './life-cycle.js';
import {Survival} from './simulation.js';
const actors=()=>Array.from({length:6},(_,i)=>({key:{},position:new T.Vector3(4,7,i<2?i:i*20),life:new LifeCycle(25),sim:new Survival(),laying:false}));
for(let n=1;n<=5;n++){const e=new Emotion(n);for(let i=0;i<2400;i++){e.update(.05,{population:n,danger:true,playing:true,food:0,socialEvent:{id:i,type:'argument',reason:'actual argument',ttl:4}});assert.equal(e.state,'normal');}assert.equal(e.share,1);}
const idle=new Emotion(12);for(let i=0;i<12000;i++){idle.update(.05,{population:6,food:0,catches:i,company:false});assert.equal(idle.state,'normal');}
function prepared(){const e=new Emotion(4);e.update(3,{population:6});return e;}
function fixture(random){const people=actors(),social=new SocialPlay(new T.Group(),{random});for(const a of people)social.encounters.record(a.key).wait=1e6;social.encounters.record(people[0].key).wait=0;return {people,social};}
const accepted=fixture(()=>0);accepted.social.update(.05,accepted.people);assert.equal(accepted.social.games.length,1);assert.equal(accepted.people[0].key.playGame,accepted.people[1].key.playGame);assert.equal(accepted.people[0].key.socialEvent.type,'play');
const happy=prepared();happy.update(.05,{population:6,playing:true,socialEvent:accepted.people[0].key.socialEvent});assert.equal(happy.state,'joy');assert.ok(happy.reason.includes('接受'));
const rejected=fixture(()=>0);rejected.people[1].sim.energy=10;rejected.social.update(.05,rejected.people);assert.equal(rejected.social.games.length,0);assert.equal(rejected.people[0].key.socialEvent.type,'rejected');assert.equal(rejected.people[1].key.socialEvent,undefined);
const sad=prepared();sad.update(.05,{population:6,socialEvent:rejected.people[0].key.socialEvent});assert.equal(sad.state,'sadness');assert.ok(sad.reason.includes('拒'));
rejected.social.encounters.record(rejected.people[0].key).wait=0;rejected.social.update(1,rejected.people);assert.equal(rejected.social.encounters.arguments,1);assert.equal(rejected.people[0].key.socialEvent.type,'argument');assert.equal(rejected.people[1].key.socialEvent.type,'argument');
const angry=prepared();angry.update(.05,{population:6,socialEvent:rejected.people[0].key.socialEvent});assert.equal(angry.state,'anger');assert.ok(angry.reason.includes('爭執'));
// No replay of an old social event, and immediate deactivation if the population drops.
for(let i=0;i<400;i++)sad.update(.05,{population:6,socialEvent:rejected.people[0].key.socialEvent});const last=JSON.stringify(sad);sad.update(.05,{population:5});assert.equal(sad.state,'normal');assert.equal(sad.speed,1);assert.notEqual(JSON.stringify(sad),last);
accepted.social.update(.05,accepted.people,{population:5});assert.equal(accepted.social.games.length,0);assert.ok(accepted.people.every(a=>!a.key.socialEvent&&!a.key.playGame));
// Unequal observed passes end the game and cause an actual argument.
const unfair=fixture(()=>0);unfair.social.startGame(unfair.people.slice(0,3));const game=unfair.social.games[0];game.age=8;game.turns=[0,3,1];unfair.social.update(.01,unfair.people);assert.equal(unfair.social.encounters.arguments,1);assert.equal(game.ball.parent,null);
let minimum=1;for(let seed=1;seed<=30;seed++){const e=new Emotion(seed);for(let season=0;season<8;season++){e.beginSeason(season);for(let i=0;i<1200;i++){const type=['play','argument','rejected'][Math.floor(i/80)%3];e.update(.05,{population:6,socialEvent:i%80===0?{id:season*1200+i,type,reason:type,ttl:4}:null});minimum=Math.min(minimum,e.share);assert.ok(e.share>=.2-1e-12);}assert.ok(e.seasonNormal>=12-1e-8);}}
console.log(JSON.stringify({oneToFiveAlwaysNormal:true,sixWithoutCauseNormal:true,acceptedInvitation:'joy',rejection:'sadness',argument:'anger',unfairPasses:true,populationDropDisables:true,minimumSeasonNormal:minimum}));
