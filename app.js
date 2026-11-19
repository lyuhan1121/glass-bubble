import {CreatureEmotions} from './emotion-visuals.js';
import {enableGPUWater} from './gpu-water.js';
import {PooledCreatureLights} from './pooled-lights.js';
import {SocialPlay} from './social-play.js';
import {insectDistance,INSECT_CLOAK_DISTANCE} from './insect-proximity.js';
import {selectAgeTarget} from './age-watch.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {createCreature,animateBubble} from './glass-bubble.js?v=water-body-1';
import {flowerDistance,FLOWER_CLOAK_DISTANCE} from './flower-proximity.js';
import {NaturalMotion} from './motion.js';
import {Survival} from './simulation.js';
import {createHabitat,CITY} from './habitat.js';
import {createEcology} from './ecology.js';
import {Reproduction} from './reproduction.js';
import {SeasonCycle,SEASON_NAMES,SEASON_PALETTE} from './seasons.js';
import {LifeCycle} from './life-cycle.js';
const $=id=>document.getElementById(id);
$('emotionTitle').textContent='情緒觀察';
$('emotionListTitle').textContent='每隻璃泡獸的紀錄';
$('emotionExplanation').textContent='存活族群達到 6 隻後啟用：一起玩泡泡會開心發黃光；發生爭執會生氣發紅光並鼓起；邀玩被拒絕會傷心發藍光、減速。不會無故隨機變換情緒。每隻每季一般狀態至少 20%；原有隱形避險仍會運作。';
window.addEventListener('error',e=>{$('error').hidden=false;$('error').textContent='場景無法載入：'+e.message;});
const scene=new T.Scene();scene.background=new T.Color(0x96bec9);scene.fog=new T.FogExp2(0x96bec9,.012);
const viewport=$('viewport');
const camera=new T.PerspectiveCamera(48,viewport.clientWidth/viewport.clientHeight,.05,400);camera.position.set(5,6,10);
const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(viewport.clientWidth,viewport.clientHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;viewport.appendChild(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.minDistance=1.5;controls.maxDistance=70;controls.target.set(0,3,0);
scene.add(new T.HemisphereLight(0xe6f7ff,0x435344,2.3));const sun=new T.DirectionalLight(0xffedd2,3.5);sun.position.set(-15,30,12);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-25;sun.shadow.camera.right=25;sun.shadow.camera.top=25;sun.shadow.camera.bottom=-25;sun.shadow.bias=-.001;scene.add(sun);
const city=createHabitat(scene),habitat=city.group;
let seed=72;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const ecology=createEcology(habitat,{buildingBounds:city.buildingBounds}),fishes=ecology.foods;
const reproduction=new Reproduction(habitat,ecology.foods,ecology.flowers,ecology);
const social=new SocialPlay(habitat);reproduction.social=social;
const seasons=new SeasonCycle(60),life=new LifeCycle(20);
const emotions=new CreatureEmotions();
function seasonChanged(){emotions.beginSeason(seasons.year+':'+seasons.name,ageCandidates());reproduction.pruneDead();reproduction.setSeason(seasons.name);$('season').value=seasons.name;const palette=SEASON_PALETTE[seasons.name];city.leaves.material.color.set(palette.leaves);sun.color.set(palette.sun);sun.intensity=palette.power;if(seasons.name==='spring')reproduction.spring(seasons.year,ageCandidates());}
$('season').onchange=()=>{seasons.set($('season').value);seasonChanged();};
$('autoSeasons').onchange=()=>{seasons.automatic=$('autoSeasons').checked;};
const animal=createCreature();enableGPUWater(animal);reproduction.gpuWater=true;const creatureLights=new PooledCreatureLights(scene);scene.add(animal.root);const motion=new NaturalMotion(undefined,CITY,reproduction.activityPopulation.assign(animal));
let ageWatch=null,ageTarget=null;
const bubbleSettings={glow:false,intruder:false,flowerThreat:false,flowerDistance:Infinity};
const stranger=new T.Group();scene.add(stranger);const strangerMat=new T.MeshStandardMaterial({color:0x775089,roughness:.5});const strangerBody=new T.Mesh(new T.OctahedronGeometry(.14,1),strangerMat);strangerBody.scale.set(.8,.8,1.5);stranger.add(strangerBody);stranger.visible=false;
$('glowDemo').onchange=()=>{bubbleSettings.glow=$('glowDemo').checked;};
$('intruder').onclick=()=>{bubbleSettings.intruder=!bubbleSettings.intruder;$('intruder').textContent=bubbleSettings.intruder?'外來種離開':'外來種接近';$('intruder').setAttribute('aria-pressed',String(bubbleSettings.intruder));};
const sim=new Survival();let paused=false,follow=false,followChild=null,t=0;const clock=new T.Clock();const previous=new T.Vector3();const label={fly:'空中巡航',dive:'短潛覓食',rest:'室內休息',model:'模型展示'};
function pose(dt){updateAgeWatch();const v=animal.root;
 v.position.copy(motion.position);v.quaternion.copy(motion.rotation);
 bubbleSettings.flowerDistance=sim.state==='model'?Infinity:flowerDistance(animal,ecology.flowers);
 bubbleSettings.insectThreat=sim.state!=='model'&&insectDistance(animal,ecology.insects)<=INSECT_CLOAK_DISTANCE+1e-9;
 bubbleSettings.flowerThreat=bubbleSettings.flowerDistance<=FLOWER_CLOAK_DISTANCE+1e-9;
 animateBubble(animal,motion,dt,sim.state,{...bubbleSettings,wind:Number($('wind').value)});life.apply(animal,{ecology});
 stranger.visible=bubbleSettings.intruder;stranger.position.copy(v.position).add(new T.Vector3(.8,.12,.3));stranger.rotation.y=motion.time*.4;
 if(follow){const delta=v.position.clone().sub(previous);camera.position.add(delta);controls.target.add(delta);if(habitat.visible&&motion.roost?.bounds.containsPoint(v.position)){camera.position.copy(motion.roost.camera);controls.target.copy(v.position);}}previous.copy(v.position);
 if(followChild){if(!reproduction.allScenarios().some(s=>s.clusters.includes(followChild)))followChild=null;else{const p=followChild.baby.getWorldPosition(new T.Vector3()),distance=Math.max(.5,followChild.baby.scale.x*2.5),offset=new T.Vector3(.2,.3,1).multiplyScalar(distance);if(followChild.adult?.motion.roost?.bounds.containsPoint(p))offset.copy(followChild.adult.motion.roost.camera).sub(p);camera.position.lerp(p.clone().add(offset),1-Math.exp(-dt*5));controls.target.lerp(p,1-Math.exp(-dt*5));}}
}
animal.root.position.set(5.8,4.5,0);previous.copy(animal.root.position);controls.target.copy(previous);camera.position.copy(previous).add(new T.Vector3(3.5,2.5,5));
function followStatus(){ $('follow').textContent='跟隨視角：'+(follow?'開':'關');$('follow').setAttribute('aria-pressed',String(follow));}
function cityView(){followChild=null;follow=false;followStatus();camera.position.set(4,32,42);controls.target.set(3,10,0);}
function riverView(){followChild=null;follow=false;followStatus();camera.position.set(7,.45,11);controls.target.set(3,-.55,-3);}
cityView();
$('cityView').onclick=()=>{if($('mode').value==='model'){$('mode').value='auto';$('mode').onchange();}cityView();};
$('riverView').onclick=()=>{$('mode').value='dive';$('mode').onchange();riverView();};
$('landView').onclick=()=>{followChild=null;if($('mode').value==='model'){$('mode').value='auto';$('mode').onchange();}follow=false;followStatus();camera.position.set(4,6,17);controls.target.set(2,3,0);};
$('roomView').onclick=()=>{paused=false;$('pause').textContent='暫停';$('mode').value='rest';$('mode').onchange();sim.setState('rest');motion.update(.001,'rest',Number($('wind').value),fishes,sim);follow=false;followStatus();if(motion.roost){camera.position.copy(motion.roost.camera);controls.target.copy(motion.roost.slots[motion.roostSlot]);}else{camera.position.set(-6.8,9,1.2);controls.target.copy(CITY.nest);}};
$('restStyle').onchange=()=>{const style=$('restStyle').value==='auto'?undefined:$('restStyle').value;motion.preferredRestStyle=style;reproduction.restStyle=style;for(const s of reproduction.allScenarios())for(const c of s.clusters)if(c.adult)c.adult.motion.preferredRestStyle=style;};
$('reproduce').onclick=()=>{if(seasons.name!=='spring'){$('reproStatus').textContent='請切到春天產卵；夏天會孵化春天留下的卵團。';return;}paused=false;$('pause').textContent='暫停';$('mode').value='dive';$('mode').onchange();follow=false;followStatus();motion.position.set(4,-1,-1.5);motion.velocity.set(0,0,0);motion.lastState='';reproduction.start($('brood').value);for(const s of reproduction.scenarios){s.parent=animal;s.parentSource=()=>animal.root;s.emissionTime=0;}if($('brood').value==='compare'){$('cutaway').checked=true;city.roof.visible=false;camera.position.set(4,9,14);controls.target.set(4,-1.4,0);}else{camera.position.set(6.8,.5,5);controls.target.set(4,-1.4,0);}$('reproStatus').textContent=reproduction.summary();};
$('stopReproduction').onclick=()=>{reproduction.clear();$('reproStatus').textContent='繁衍示範已清除';};
$('followChild').onclick=()=>{const child=reproduction.allScenarios().flatMap(s=>s.clusters).find(c=>c.baby.visible);if(!child){$('reproStatus').textContent='夏天孵化後即可跟隨幼體。';return;}followChild=child;follow=false;followStatus();controls.minDistance=.35;};
$('cutaway').onchange=()=>{city.roof.visible=!$('cutaway').checked;};
$('mode').onchange=()=>{followChild=null;if($('mode').value==='model'){habitat.visible=false;scene.fog=null;scene.background.set(0x243442);follow=true;followStatus();camera.position.copy(animal.root.position).add(new T.Vector3(.9,.38,-1.6));controls.target.copy(animal.root.position);}else{habitat.visible=true;scene.fog=new T.FogExp2(0x96bec9,.012);scene.background.set(0x96bec9);}};
$('mode').value='auto';$('mode').onchange();cityView();
function ribbonView(){paused=false;$('pause').textContent='暫停';$('mode').value='model';$('mode').onchange();$('speed').value='1';$('speedText').textContent='1×';}
$('finView').onclick=ribbonView;
function environmentView(){paused=false;$('pause').textContent='暫停';$('mode').value='auto';$('mode').onchange();follow=true;followStatus();controls.target.copy(animal.root.position);camera.position.copy(animal.root.position).add(new T.Vector3(.4,1.1,2.4));}
$('environmentView').onclick=environmentView;
if(new URLSearchParams(location.search).get('view')==='ribbon')ribbonView();else environmentView();
seasonChanged();
if(new URLSearchParams(location.search).get('view')==='reproduction')$('reproduce').onclick();
$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'繼續':'暫停';};$('reset').onclick=()=>{sim.reset();motion.reset();ecology.reset();reproduction.clear();$('reproStatus').textContent='多顆卵聚集融合，一團形成一隻幼體。';t=0;animal.root.position.copy(motion.position);previous.copy(animal.root.position);cityView();for(const f of fishes){f.hidden=0;f.fish.visible=true;}};$('follow').onclick=()=>{follow=!follow;if(follow){controls.target.copy(animal.root.position);camera.position.copy(animal.root.position).add(new T.Vector3(3.5,2.5,5));}followStatus();};
$('speed').oninput=()=>$('speedText').textContent=$('speed').value+'×';$('wind').oninput=()=>$('windText').textContent=$('wind').value+' m/s';
const resetEnvironment=$('reset').onclick;$('reset').onclick=()=>{pendingSim=0;reproduction.activityPopulation.reset();motion.activityProfile=reproduction.activityPopulation.assign(animal);emotions.reset();social.reset();resetEnvironment();life.setAge(20);reproduction.annual=null;seasons.year=1;seasons.set('spring');seasonChanged();};
const followMother=$('follow').onclick;$('follow').onclick=()=>{followChild=null;followMother();};
function ageCandidates(){return [{key:animal,root:animal.root,life,child:null},...reproduction.allScenarios().flatMap(s=>s.clusters.filter(c=>c.life).map(c=>({key:c,root:c.baby,life:c.life,child:c})))];}
function updateAgeWatch(){if(ageWatch===null)return;const chosen=selectAgeTarget(ageCandidates(),ageWatch,ageTarget);ageTarget=chosen?.key||null;
 if(!chosen){follow=false;followChild=null;$('ageWatchStatus').textContent='目前沒有此年齡區間的個體；持續循環中，出現後將自動跟隨。';return;}
 follow=!chosen.child;followChild=chosen.child;followStatus();$('ageWatchStatus').textContent='正在跟隨 '+chosen.life.age.toFixed(1)+' 歲 · '+chosen.life.label();}
const ageButtons=['watchYoung','watchPrime','watchOld'];
function stopAgeWatch(){ageWatch=null;ageTarget=null;for(const id of ageButtons)$(id).setAttribute('aria-pressed','false');$('ageWatchStatus').textContent='選擇年齡區間，跟隨符合年齡的個體。';}
for(const [index,id] of ageButtons.entries())$(id).onclick=()=>{environmentView();ageWatch=index;ageTarget=null;controls.minDistance=.35;for(const [i,key] of ageButtons.entries())$(key).setAttribute('aria-pressed',String(i===index));updateAgeWatch();const chosen=ageCandidates().find(c=>c.key===ageTarget);if(chosen){previous.copy(animal.root.position);const p=chosen.root.getWorldPosition(new T.Vector3());camera.position.copy(p).add(new T.Vector3(.4,.7,2));controls.target.copy(p);}};
for(const id of ['environmentView','cityView','riverView','landView','finView','roomView','followChild','follow','reset']){const action=$(id).onclick;$(id).onclick=(event)=>{stopAgeWatch();action(event);};}
$('agePreview').oninput=()=>{stopAgeWatch();life.setAge($('agePreview').value);if(life.ending)environmentView();};
async function exportModel(){const model=createCreature({effects:false});return new GLTFExporter().parseAsync(model.root,{binary:true,animations:model.clips});}
$('export').onclick=async()=>{try{$('message').textContent='正在匯出…';const buffer=await exportModel(),url=URL.createObjectURL(new Blob([buffer],{type:'model/gltf-binary'}));const a=document.createElement('a');a.href=url;a.download='glass-bubble.glb';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);$('message').textContent='已匯出璃泡獸，含漂浮、游泳與睡眠動畫。';}catch(e){$('message').textContent='匯出失敗：'+e.message;}};
window.windDiver={scene,animal,sim,motion,city,ecology,reproduction,seasons,life,exportModel,renderer,camera,controls,bubbleSettings,ageCandidates,social,emotions};
function updateAdultLife(step){life.advance(step,seasons.automatic);if(life.state==='dead')return;motion.speedMultiplier=life.speed*(life.ending?1:animal.emotionSpeedFactor??1);
if(life.ending){sim.setState('dive');if(life.state==='returning')motion.update(step,'dive',Number($('wind').value),fishes,sim);else motion.time+=step;}
else{sim.update(step,reproduction.isLayingParent(animal)?'dive':$('mode').value,Number($('wind').value),{submerged:motion.position.y<0,perched:motion.perched,gliding:motion.gliding});if(reproduction.active&&reproduction.time<2)motion.time+=step;else if(!social.move(animal,motion,step))motion.update(step,sim.state,Number($('wind').value),fishes,sim);}life.observe(motion.position,step,ecology);}
function socialStatusText(){const e=social.encounters;return '泡泡傳接球：'+social.games.length+' 組 · 傳球 '+social.passes+' 次 · 邀玩 '+e.invitations+' 次 · 被拒 '+e.rejections+' 次 · 爭執 '+e.arguments+' 次'+(e.last?'。最近互動：'+e.last:'');}
function updateEmotionPanel(){
 const candidates=ageCandidates().filter(c=>c.life.state!=='dead');
 const selected=candidates.find(c=>c.child===followChild&&followChild)||candidates.find(c=>c.key===ageTarget)||candidates[0];
 if(!selected)return;
 const status=emotions.summary(selected);
 $('emotionStatus').textContent=status.state+' · '+status.reason;
 $('normalShare').textContent='本季一般狀態 '+status.normalPercent.toFixed(1)+'% · 本季觀察 '+status.seconds.toFixed(1)+' 秒 · '+(status.enabled?'社交情緒已啟用，依實際互動變化':'社交情緒尚未啟用（目前 '+status.population+'/6 隻）')+(status.speed<1?' · 速度 '+Math.round(status.speed*100)+'%':'');
 const profileOf=c=>c.child?.activityProfile||motion.activityProfile;
 const counts={explorer:0,waterside:0,roamer:0};for(const c of candidates)counts[profileOf(c).kind]++;
 const profile=profileOf(selected);
 $('activityStatus').textContent='此個體偏好：'+profile.name+' · '+(profile.homeZ<0?'城市南段':profile.homeZ>0?'城市北段':'中央水域')+'。現存分配：探索 '+counts.explorer+'、水域 '+counts.waterside+'、巡遊 '+counts.roamer+'。新生分配目標 40%／40%／20%；幼體先在水域成長。';
 const list=$('emotionIndividuals');list.replaceChildren();
 candidates.forEach((c,i)=>{const e=emotions.summary(c),row=document.createElement('p');row.className='hint';row.textContent=(c.child?'個體 '+(i+1):'最初個體')+'：'+e.state+' · 一般 '+e.normalPercent.toFixed(1)+'% · '+profileOf(c).name;list.appendChild(row);});
}
let lastUI=-Infinity,pendingSim=0;
function frame(){requestAnimationFrame(frame);emotions.restore();const elapsed=clock.getDelta();const requested=paused||document.hidden?0:Math.min(elapsed,2)*Number($('speed').value);pendingSim+=requested;let dt=0;const budgetStart=performance.now();let steps=0;
// Keep elapsed time while using small simulation steps for stable movement.
let remaining=pendingSim;while(!paused&&!document.hidden&&remaining>0.000001&&steps<8&&(steps===0||performance.now()-budgetStart<8)){const step=Math.min(remaining,.05,seasons.automatic?Math.max(1e-8,seasons.duration-seasons.time):.05);social.update(step,[{key:animal,position:motion.position,life,sim,laying:reproduction.isLayingParent(animal)||$('mode').value==='model'},...reproduction.allScenarios().flatMap(s=>s.clusters.filter(c=>c.adult).map(c=>({key:c,position:c.adult.motion.position,life:c.life,sim:c.adult.sim,laying:reproduction.isLayingParent(c)})))],{population:ageCandidates().filter(c=>c.life.state==='alive').length});reproduction.agingEnabled=seasons.automatic;reproduction.update(step,{deform:false});ecology.update(step,t+step,Number($('wind').value));updateAdultLife(step);emotions.update(step,ageCandidates(),{ecology,intruder:bubbleSettings.intruder,main:{animal,motion,sim},model:sim.state==='model'});for(const name of seasons.advance(step))seasonChanged();t+=step;dt+=step;steps++;remaining-=step;}pendingSim=remaining;if(dt>0)reproduction.renderGeometry();pose(dt);emotions.apply(ageCandidates(),animal);
 if(habitat.visible){const sky=SEASON_PALETTE[seasons.name].sky;scene.background.set(sky);if(scene.fog)scene.fog.color.set(sky);}city.update(t);const uiNow=performance.now();if(uiNow-lastUI>=200){lastUI=uiNow;$('seasonStatus').textContent='第 '+seasons.year+' 年 · '+SEASON_NAMES[seasons.name]+(seasons.automatic?' · '+Math.ceil(seasons.duration-seasons.time)+' 秒後換季':' · 手動季節');
 if(reproduction.active)$('reproStatus').textContent=reproduction.summary();$('springDecisions').textContent=(reproduction.decisions||[]).map(d=>d.label+'（'+d.age.toFixed(1)+' 歲）：抽選 '+(d.roll*100).toFixed(1)+'% → '+(d.roll<.3?'會產卵':'本年不產卵')).join('\n');const annual=reproduction.annual;$('populationStatus').textContent='現存 '+ageCandidates().filter(c=>c.life.state!=='dead').length+' 隻'+(annual?' · 第 '+annual.year+' 年春季：'+annual.population+' 隻參與判定，'+annual.parents+' 隻產卵，共 '+annual.eggs+' 顆卵 → '+annual.offspring+' 隻預期幼體':'');$('ageStatus').textContent=life.age.toFixed(1)+' 歲 · '+life.label();$('agePreview').value=String(Math.floor(life.age));$('roomStatus').textContent=city.roosts.length+' 間棲息房 · '+city.roosts.filter(r=>r.occupants.length>1).length+' 間正在共用';$('ecologyStats').textContent='捕蟲 '+ecology.stats.insectsEaten+' · 落葉 '+ecology.stats.leavesDropped+' · 攝食 '+sim.catches+' · 水域養分 '+ecology.stats.nutrients.toFixed(1);
 updateEmotionPanel();for(const p of ['energy','food','air']){$(p).value=sim[p];$(p+'Text').textContent=Math.round(sim[p])+'%';}$('socialStatus').textContent=socialStatusText();$('state').textContent=life.ending?life.label():bubbleSettings.insectThreat?'昆蟲接近 · 隱形中':animal.playGame?'與同伴玩泡泡傳接球':bubbleSettings.flowerThreat?'接近食人花 · 隱形中':bubbleSettings.intruder?'感知陌生生物 · 隱形中':sim.state==='fly'?(motion.gliding?'輕盈滑翔':'翼膜漂浮'):sim.state==='rest'&&!motion.perched?'接近停棲點':label[sim.state];$('altitude').textContent='水面相對高度 '+animal.root.position.y.toFixed(1)+' m';$('elapsed').textContent='模擬時間 '+String(Math.floor(sim.time/60)).padStart(2,'0')+':'+String(Math.floor(sim.time%60)).padStart(2,'0');}controls.update();creatureLights.update([animal.root,...reproduction.allScenarios().flatMap(s=>s.clusters.map(c=>c.baby))],camera);renderer.render(scene,camera);}
window.addEventListener('resize',()=>{camera.aspect=viewport.clientWidth/viewport.clientHeight;camera.updateProjectionMatrix();renderer.setSize(viewport.clientWidth,viewport.clientHeight);});frame();
