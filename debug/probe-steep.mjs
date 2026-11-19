import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {RustCore} from '../rust-engine.js';
import {createHabitat} from '../habitat.js';
import {createEcology} from '../ecology.js';
import {rustConfiguration} from '../rust-configuration.js';
const city=createHabitat(new T.Scene(),{railway:true});
const ecology=createEcology(city.group,{buildingBounds:city.buildingBounds,waterNetwork:city.waterNetwork});
const core=await RustCore.load(await readFile(new URL('../wasm/ecology.wasm',import.meta.url)));
core.init(72);for(const c of rustConfiguration(ecology,city).configuration)core.configure(c.kind,c.data,c.stride);
core.ready();core.command(2,0);core.command(100,Number(process.argv[2]??1000));
if(process.argv[3]==='rest'){core.command(1,1);core.command(3,3);}
let old=core.snapshot()[0],count=0;const examples=[];const activities={};
for(let tick=0;tick<1200;tick++){
 core.step(.05);const a=core.snapshot()[0];
 for(let j=0;j<Math.min(a.length,old.length);j+=32){
  if(a[j]!==old[j]||a[j+17]!==0||a[j+10]>2)continue;
  const dx=a[j+1]-old[j+1],dy=a[j+2]-old[j+2],dz=a[j+3]-old[j+3];
  if(Math.abs(dy)>.003&&Math.hypot(dx,dz)<Math.abs(dy)*.8){count++;const activity=a[j+10];activities[activity]=(activities[activity]??0)+1;if(examples.length<12)examples.push({tick,id:a[j],activity,group:a[j+22],slot:a[j+27],p:Array.from(old.slice(j+1,j+4)),q:Array.from(a.slice(j+1,j+4)),ratio:Math.hypot(dx,dz)/Math.abs(dy)});}
 }old=a;
}
console.log(JSON.stringify({count,activities,examples},null,2));
