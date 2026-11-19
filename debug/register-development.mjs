import {readFile,writeFile} from 'node:fs/promises';
const file=new URL('./issues.json',import.meta.url),ledger=JSON.parse(await readFile(file,'utf8'));
if(!ledger.issues.some(i=>i.id==='ECO-020'))ledger.issues.push({id:'ECO-020',title:'幼體只是縮小成年模型，缺少球體與器官生長順序',status:'red',reproduce:'RustCrowdView 在nutrition=0仍繪製眼睛、耳朵、尾部與完整雙鰭，身體仍是成年橢球；遠近模型都缺少階段。',resolution:'',next:'依實際攝食數實作球體→眼睛與耳朵→尾巴→雙鰭，雙鰭與身體連續長大；統一遠近模型與視覺插值，驗證模型池重用不殘留隱藏或縮放。',tests:['development','motion-view','juveniles','presentation','core','browser'],files:['rust-crowd-view.js','actor-presentation.js','wasm/ecology.wasm'],locations:[{file:'rust-crowd-view.js',anchor:'this.part(this.body'},{file:'rust-crowd-view.js',anchor:'detail(pool,'}]});
await writeFile(file,JSON.stringify(ledger,null,2)+'\n');
