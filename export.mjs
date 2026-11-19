import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {createCreature} from './glass-bubble.js';
import fs from 'node:fs/promises';
globalThis.FileReader=class {readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.();});}readAsDataURL(blob){blob.arrayBuffer().then(result=>{this.result='data:'+blob.type+';base64,'+Buffer.from(result).toString('base64');this.onloadend?.();});}};
const animal=createCreature({effects:false});const buffer=await new GLTFExporter().parseAsync(animal.root,{binary:true,animations:animal.clips});await fs.writeFile(new URL('./glass-bubble.glb',import.meta.url),Buffer.from(buffer));console.log('Exported glass-bubble.glb: '+buffer.byteLength+' bytes');
