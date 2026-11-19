import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import * as T from 'three';
import {RustCore} from '../rust-engine.js';
import {createHabitat} from '../habitat.js';
import {createEcology} from '../ecology.js';
import {rustConfiguration} from '../rust-configuration.js';
const city=createHabitat(new T.Scene(),{railway:true});
const ecology=createEcology(city.group,{buildingBounds:city.buildingBounds,waterNetwork:city.waterNetwork});
const core=await RustCore.load(await readFile(new URL('../wasm/ecology.wasm',import.meta.url)));
core.init(72);for(const c of rustConfiguration(ecology,city).configuration)core.configure(c.kind,c.data,c.stride);
core.ready();core.command(2,0);core.command(100,300);core.command(102,0);
const paths=new Map(),completed=[];
for(let tick=0;tick<2000;tick++){
 core.step(.05);const a=core.snapshot()[0];
 for(let j=0;j<a.length;j+=32){
  const id=a[j],p=[a[j+1],a[j+2],a[j+3]];
  if(p[1]>2.35&&a[j+10]===1)paths.set(id,{p,length:0,turn:0,heading:null,start:p});
  const path=paths.get(id);if(!path)continue;
  const d=p.map((x,k)=>x-path.p[k]),length=Math.hypot(...d);
  path.length+=length;
  if(Math.hypot(d[0],d[2])>.001){const angle=Math.atan2(d[2],d[0]);if(path.heading!==null)path.turn+=Math.abs(Math.atan2(Math.sin(angle-path.heading),Math.cos(angle-path.heading)));path.heading=angle;}
  path.p=p;
  if(p[1]<.35){completed.push({id,turn:path.turn,efficiency:Math.hypot(...p.map((x,k)=>x-path.start[k]))/path.length});paths.delete(id);}
 }
}
completed.sort((a,b)=>b.turn-a.turn);
const maxTurn=completed[0]?.turn,minEfficiency=Math.min(...completed.map(p=>p.efficiency));
console.log(JSON.stringify({completed:completed.length,maxTurn,minEfficiency,examples:completed.slice(0,6)},null,2));
assert.ok(completed.length>100,'Many real animals complete their entrance');
assert.ok(maxTurn<.1,'A shaft crossing keeps its heading without spinning around');
assert.ok(minEfficiency>.99,'Entrance paths follow the fixed diagonal directly');
