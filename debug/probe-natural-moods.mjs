import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {RustCore} from '../rust-engine.js';
import {createHabitat} from '../habitat.js';
import {createEcology} from '../ecology.js';
import {rustConfiguration} from '../rust-configuration.js';
const city=createHabitat(new T.Scene(),{railway:true});
const ecology=createEcology(city.group,{buildingBounds:city.buildingBounds,waterNetwork:city.waterNetwork});
const core=await RustCore.load(await readFile(new URL('../wasm/ecology.wasm',import.meta.url)));
core.init(72);
for(const c of rustConfiguration(ecology,city).configuration)core.configure(c.kind,c.data,c.stride);
core.ready();core.command(2,0);
const population=Number(process.argv[2]??1000);
if(population>0)core.command(100,population);
let total=0,active=0,glowing=0;const kinds=[0,0,0,0,0,0];
for(let tick=0;tick<1200;tick++){
 core.step(.05);
 if(tick%10)continue;
 const a=core.snapshot()[0];
 for(let j=0;j<a.length;j+=32){total++;if(a[j+12]>.5){active++;kinds[a[j+11]]++;if(a[j+11]>=1&&a[j+11]<=3&&a[j+13]<=.02&&a[j+17]===0&&a[j+18]>.5)glowing++;}}
}
console.log(JSON.stringify({population,activeMoodShare:active/total,glowingShare:glowing/total,kinds,stats:Array.from(core.snapshot()[7])}));
