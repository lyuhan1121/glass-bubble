import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {root} from './tracker.mjs';
const directory=path.join(root,process.env.ECOLOGY_DEBUG_RUN||'debug/artifacts');await mkdir(directory,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=d3d11']});
const context=await browser.newContext({viewport:{width:1280,height:420},deviceScaleFactor:1});await context.tracing.start({screenshots:true,snapshots:true,sources:true});
const page=await context.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try {
 await page.route('**/development-test.html',route=>route.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><style>body{margin:0;background:#102a35;color:#e4f5ed;font:16px system-ui}h2{margin:18px 24px 4px;font-size:21px}p{margin:0 24px 12px;color:#9ebdbd;font-size:13px}#gallery{display:flex;justify-content:space-around}section{text-align:center}canvas{display:block}b{display:block;font-size:17px}</style><h2>璃泡獸 · 攝食成長順序</h2><p>同一視角與比例：身體持續長大，器官依序長出，雙鰭由小到大。</p><div id="gallery"></div>'}));
 await page.goto('http://127.0.0.1:4173/development-test.html');
 const result=await page.evaluate(async()=>{
  const T=await import('three'),{RustCrowdView}=await import('/rust-crowd-view.js');
  const input=n=>{const a=new Float32Array(32),u=Math.min(1,Math.max(0,n/36));a[0]=42;a[10]=1;a[14]=.22+.78*u*u*(3-2*u);a[18]=1;a[25]=n;return a;};
  const camera=new T.PerspectiveCamera(40,1,.01,100);camera.position.set(.65,.3,-1.45);camera.lookAt(0,.03,0);
  const readings={};
  for(const [name,details] of [['instanced',0],['detailed',1]]) {
   const scene=new T.Scene(),crowd=new RustCrowdView(scene,{details});
   const sample=(n,time=3,id=42)=>{
    const data=input(n);data[0]=id;
    crowd.update(data,camera,time,id,{glow:true});scene.updateMatrixWorld(true);
    if(!details){
     const matrix=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();crowd.body.mesh.getMatrixAt(0,matrix);matrix.decompose(p,q,s);
     const bodyScale=s.x/.285;let finWorld=0;
     if(crowd.wings.mesh.count){crowd.wings.mesh.getMatrixAt(0,matrix);matrix.decompose(p,q,s);finWorld=Math.abs(s.x);}
     crowd.body.mesh.getMatrixAt(0,matrix);matrix.decompose(p,q,s);
     return {n,eyes:crowd.eyes.mesh.count,ears:crowd.ears.mesh.count,tails:crowd.tails.mesh.count,fins:crowd.wings.mesh.count,roundness:Math.max(s.x,s.y,s.z)/Math.min(s.x,s.y,s.z),bodyScale,finWorld,finRatio:finWorld/bodyScale};
    }
    const m=crowd.pool[0].model,scale=m.root.getWorldScale(new T.Vector3()).x;
    m.body.geometry.computeBoundingBox();const axes=m.body.geometry.boundingBox.getSize(new T.Vector3()).multiply(m.body.getWorldScale(new T.Vector3()));
    const finWorld=m.wings[0].visible?Math.abs(m.wings[0].getWorldScale(new T.Vector3()).x):0;
    return {n,eyes:m.eyes.filter(o=>o.visible).length,ears:m.ears.filter(o=>o.mesh.visible).length,earScale:m.ears.map(o=>o.mesh.scale.x),tails:m.tendrils.filter(o=>o.visible).length,fins:m.wings.filter(o=>o.visible).length,roundness:Math.max(axes.x,axes.y,axes.z)/Math.min(axes.x,axes.y,axes.z),bodyScale:scale,finWorld,finRatio:finWorld/scale};
   };
   const stages=[0,3,6,10,14,18,22,28,36].map(n=>sample(n));
   const growth=Array.from({length:19},(_,i)=>sample(18+i));
   const partial=sample(6);
   for(let frame=0;frame<120;frame++)sample(6,3+frame/60);
   const partialAgain=sample(6);
   const adult=sample(36,5,1),newbornAgain=sample(0,50,77),adultAgain=sample(36,51,1);
   readings[name]={stages,growth,adult,newbornAgain,adultAgain,partial,partialAgain};
  }
  // Actual model screenshots at identical camera/frustum and physical scale.
  for(const [n,label] of [[0,'水球'],[8,'眼睛與耳朵'],[15,'尾巴'],[25,'雙鰭生長'],[36,'成年形態']]) {
   const section=document.createElement('section');document.getElementById('gallery').append(section);
   const scene=new T.Scene();scene.background=new T.Color(0x102a35);scene.add(new T.HemisphereLight(0xe9ffff,0x344748,2.2));
   const sun=new T.DirectionalLight(0xffffff,2.8);sun.position.set(-2,3,-4);scene.add(sun);
   const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(244,270);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;section.append(renderer.domElement);
   const camera=new T.OrthographicCamera(-.92,.92,1.02,-1.02,.01,100);camera.position.set(.8,.3,-1.8);camera.lookAt(0,0,0);
   const crowd=new RustCrowdView(scene,{details:1}),data=input(n);data[0]=100+n;
   crowd.update(data,camera,3,data[0],{glow:true});renderer.render(scene,camera);
   const title=document.createElement('b');title.textContent=label;section.append(title);
  }
  return readings;
 });
 await page.screenshot({path:path.join(directory,'development-stages.png')});
 await writeFile(path.join(directory,'development.json'),JSON.stringify(result,null,2));
 for(const name of ['instanced','detailed']) {
  const {stages,growth,adult,newbornAgain,adultAgain,partial,partialAgain}=result[name];
  if(name==='detailed')for(let i=0;i<2;i++)assert.equal(partialAgain.earScale[i],partial.earScale[i],'Growing ears keep their size across frames');
  for(const s of stages){
   assert.equal(s.eyes,s.n>3?2:0,`${name} eyes appear after ball stage`);assert.equal(s.ears,s.n>3?2:0);
   assert.equal(s.tails,s.n>10?3:0,`${name} tails follow eyes/ears`);assert.equal(s.fins,s.n>18?2:0,`${name} paired fins follow tails`);
  }
  assert.ok(stages[0].roundness<1.1,`${name} newborn body is round`);
  for(let i=1;i<growth.length;i++){assert.ok(growth[i].bodyScale>growth[i-1].bodyScale,`${name} body keeps growing`);assert.ok(growth[i].finWorld>growth[i-1].finWorld,`${name} fins grow with the body`);assert.ok(growth[i].finRatio>growth[i-1].finRatio,`${name} fins do not start at adult proportions`);}
  assert.equal(newbornAgain.eyes+newbornAgain.ears+newbornAgain.tails+newbornAgain.fins,0,`${name} time alone does not grow organs`);
  assert.ok(Math.abs(adultAgain.finWorld-adult.finWorld)<1e-6,`${name} pool reuse restores adult fin scale`);
  assert.equal(adultAgain.eyes+adultAgain.ears+adultAgain.tails+adultAgain.fins,9);
  if(name==='detailed')for(const scale of adultAgain.earScale)assert.ok(Math.abs(scale-1)<1e-6,'Adult ears regain their full geometry after a newborn used the same model');
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({newbornSphere:true,eyesAndEarsThenTailsThenFins:true,continuousBodyAndFinGrowth:true,bothLODs:true,poolReuse:true,noGrowthFromTime:true}));
} finally {await context.tracing.stop({path:path.join(directory,'development.trace.zip')});await browser.close();}
