import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {root} from './tracker.mjs';
const directory=path.join(root,process.env.ECOLOGY_DEBUG_RUN||'debug/artifacts');
await mkdir(directory,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=d3d11']});
const context=await browser.newContext({viewport:{width:1100,height:800}});
await context.tracing.start({screenshots:true,snapshots:true,sources:true});
const page=await context.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:4173/rust-preview.html?view=city');
 await page.waitForFunction(()=>window.windDiver?.arrays?.[0]?.length>0);
 const original=await page.evaluate(async()=>{await windDiver.rust.pause(true);return windDiver.arrays.map(a=>Array.from(a));});
 for(const mood of [1,2,3]){
  await page.locator('#showEmotion'+mood).click();
  await page.waitForFunction(mood=>{
   const dialog=document.getElementById('emotionShowcaseDialog');
   if(!dialog.open||Number(dialog.dataset.mood)!==mood)return false;
   const canvas=dialog.querySelector('canvas');if(!canvas)return false;
   const gl=canvas.getContext('webgl2'),pixels=new Uint8Array(canvas.width*canvas.height*4);
   gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   let colored=0;for(let i=0;i<pixels.length;i+=4){const [r,g,b]=pixels.subarray(i,i+3);if(mood===1?r>70&&g>70&&Math.min(r,g)>b*1.3:mood===2?r>70&&r>g*1.4&&r>b*1.4:b>70&&b>r*1.4&&b>g*1.2)colored++;}
   return colored>100;
  },mood);
  await page.screenshot({path:path.join(directory,`showcase-${mood}.png`)});
  assert.equal(await page.locator('#showEmotion'+mood).getAttribute('aria-pressed'),'true');
  await page.locator('#closeEmotionShowcase').click();
  await page.waitForFunction(()=>!document.getElementById('emotionShowcaseDialog').open);
 }
 await page.locator('#showEmotion1').click();
 await page.locator('#switchEmotion2').click();
 assert.equal(await page.locator('#emotionShowcaseDialog').getAttribute('data-mood'),'2');
 await page.keyboard.press('Escape');
 await page.waitForFunction(()=>!document.getElementById('emotionShowcaseDialog').open);
 const after=await page.evaluate(()=>windDiver.arrays.map(a=>Array.from(a)));
 assert.deepEqual(after,original,'Showcase buttons leave the real ecosystem snapshot unchanged');
 assert.deepEqual(errors,[]);
 console.log('PASS: three independent buttons, real yellow/red/blue pixels, modal switching, close/Escape, ecosystem preserved.');
}finally{await context.tracing.stop({path:path.join(directory,'emotion-showcase.trace.zip')});await browser.close();}
