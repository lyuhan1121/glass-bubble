import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createHabitat } from './habitat.js';
import { createEcology } from './ecology.js';
import { SEASON_NAMES, SEASON_PALETTE, SEASONS } from './seasons.js';
import { createCreature } from './glass-bubble.js';
import { PooledCreatureLights } from './pooled-lights.js';
import { rustConfiguration } from './rust-configuration.js';
import { RustClient } from './rust-client.js';
import { RustCrowdView } from './rust-crowd-view.js';
import { RustEnvironmentView } from './rust-environment-view.js';
import { installWaterNetworkUI } from './water-network-ui.js';
import { ActorPresentation } from './actor-presentation.js';
import { mountEmotionShowcase } from './emotion-showcase.js?v=top-controls';
import { CreatureSound } from './creature-sound.js';
import { CityVisitors } from './city-visitors.js';
const $ = (id) => document.getElementById(id),
  text = (id, value) => {
    const node = $(id);
    if (node && node.textContent !== String(value)) node.textContent = value;
  };
const MOODS = ['一般', '喜悅', '憤怒', '悲傷', '恐懼', '好奇'],
  CAUSES = [
    '日常活動',
    '正在與同伴一起玩泡泡',
    '邀玩被同伴拒絕',
    '短時間內多次邀玩遭拒，累積挫折而爭執',
    '為爭取泡泡傳球機會吵架',
    '感知附近的實際威脅',
    '成功吃到食物，感到滿足',
    '族群尚未超過 5 隻，社交情緒尚未啟用',
  ],
  KINDS = ['遠處探索', '水域附近', '中距離巡遊'];
function fail(error) {
  $('error').hidden = false;
  text('error', '生態核心無法啟動：' + error.message);
  console.error(error);
}
window.addEventListener('error', (e) => fail(new Error(e.message)));
text('state', '正在準備生態環境…');
text('emotionTitle', '情緒觀察');
text('emotionListTitle', '每隻璃泡獸的紀錄');
const creatureSound = new CreatureSound();
mountEmotionShowcase($('emotionShowcaseEntry'), { onInflate: () => creatureSound.previewInflation() });
$('soundToggle').onclick = async () => {
  const toggle = $('soundToggle');
  toggle.disabled = true;
  try {
    if (creatureSound.enabled) creatureSound.mute();
    else await creatureSound.enable();
    text('soundStatus', creatureSound.enabled ? '' : '音效已關閉');
  } catch {
    text('soundStatus', '瀏覽器無法啟用音效');
  } finally {
    toggle.setAttribute('aria-pressed', String(creatureSound.enabled));
    toggle.disabled = false;
  }
};
$('soundVolume').oninput = (event) => creatureSound.setVolume(Number(event.target.value) / 100);
const startPopulation300 = document.createElement('button');
startPopulation300.id = 'startPopulation300';
startPopulation300.type = 'button';
startPopulation300.textContent = '從 300 隻開始模擬';
startPopulation300.disabled = true;
const populationControls = document.createElement('div');
populationControls.className = 'buttons';
populationControls.append(startPopulation300);
$('environmentView').parentElement.before(populationControls);
text(
  'emotionExplanation',
  '存活族群達到 6 隻後啟用：一起玩或成功吃到食物會開心發黃光；爭執會生氣發紅光並鼓起；邀玩被拒會傷心漸亮藍光、減速。情緒持續 6–10 秒，每隻每季一般狀態至少 20%，都有實際原因。',
);
const viewport = $('viewport'),
  scene = new T.Scene();
scene.background = new T.Color(0x96bec9);
scene.fog = new T.FogExp2(0x96bec9, 0.012);
const camera = new T.PerspectiveCamera(48, viewport.clientWidth / viewport.clientHeight, 0.05, 400);
const renderer = new T.WebGLRenderer({ antialias: true });
let pixelRatio = Math.min(devicePixelRatio, 1.5);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(viewport.clientWidth, viewport.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
viewport.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 0.35;
controls.maxDistance = 220;
scene.add(new T.HemisphereLight(0xe6f7ff, 0x435344, 2.3));
const sun = new T.DirectionalLight(0xffedd2, 3.5);
sun.position.set(-15, 30, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25 });
sun.shadow.bias = -0.001;
scene.add(sun);
const city = createHabitat(scene, { railway: true }),
  ecology = createEcology(city.group, {
    waterNetwork: city.waterNetwork,
    buildingBounds: city.buildingBounds,
  });
const configuration = rustConfiguration(ecology, city),
  environmentView = new RustEnvironmentView(ecology, configuration.leafObjects),
  crowd = new RustCrowdView(scene),
  lights = new PooledCreatureLights(scene);
const presentation = new ActorPresentation();
let mistNoticeUntil = 0;
const visitors = new CityVisitors(city.group, city.buildingBounds, {
  minimumHeight: ecology.flowers.reduce(
    (height, flower) => Math.max(height, flower.pos.y + 0.65 * (flower.size ?? 1) + 1.15),
    5,
  ),
  onTarget: (position, radius = 0) =>
    safe(client.setVisitor(position ?? { x: 0, y: 0, z: 0 }, radius)),
  onProgress: (visit, phase) => {
    const stages = [
      '',
      '等待璃泡獸靠近',
      '璃泡獸正轉向靠近',
      '璃泡獸正在繞行審視',
      '已完成環繞探測',
    ];
    text(
      'visitorStatus',
      `${visit.entry.name} · ${visit.mood.name} · 體型 ${visit.scale.toFixed(1)}× · ${stages[phase]}`,
    );
  },
  onMist: (position, visit) => {
    if (!city.group.visible || document.hidden) return;
    mistNoticeUntil = performance.now() + 4200;
    text('mistNotice', `璃泡獸正繞行審視${visit.entry.name}，並吐霧探測`);
    creatureSound.playNearby('mist', position, camera.position);
  },
  onChange: (visit) => {
    mistNoticeUntil = 0;
    text('intruder', visit ? '送走外來種' : '外來種接近');
    $('intruder').setAttribute('aria-pressed', String(Boolean(visit)));
    $('watchVisitor').disabled = !visit;
    text(
      'visitorStatus',
      visit
        ? `來訪中 · ${visit.entry.name} · ${visit.mood.name} · 體型 ${visit.scale.toFixed(1)}×`
        : '目前沒有外來種來訪',
    );
  },
});
$('watchVisitor').onclick = () => {
  if (!visitors.current) return;
  setView('visitor');
  controls.target.copy(visitors.current.model.position);
  const offset = new T.Vector3(4, 3, 7).multiplyScalar(
    Math.max(1, visitors.current.orbitRadius / 3.5),
  );
  camera.position.copy(controls.target).add(offset);
  visitors.requestMist();
};
let current = null,
  paused = false,
  speed = 1,
  selected = 1,
  view = 'follow',
  ageRange = null,
  follow = true,
  glow = false,
  frameTime = 16,
  lastFrame = performance.now(),
  lastUI = -1000,
  lastShadow = 0,
  lastQuality = 0,
  palette = -1,
  renderActors = new Float32Array(0),
  renderStats = {};
const target = new T.Vector3(),
  lastTarget = new T.Vector3(),
  offset = new T.Vector3(0.4, 1.1, 2.4);
let haveTarget = false;
const debugParams = new URLSearchParams(location.search),
  debugSeed = Number(debugParams.get('seed'));
const client = new RustClient(configuration.configuration, {
  ...(debugParams.has('seed') &&
  Number.isInteger(debugSeed) &&
  debugSeed >= 0 &&
  debugSeed <= 0xffffffff
    ? { seed: debugSeed }
    : {}),
  wasmDebug: debugParams.get('wasmDebug') === '1',
  onSnapshot: (s) => {
    current = s.arrays;
    presentation.push(s.arrays);
    creatureSound.update(current, camera.position, !paused && !document.hidden);
  },
  onError: fail,
});
const safe = (promise) => promise.catch(fail),
  command = (kind, a = 0, b = 0) => safe(client.command(kind, a, b));
const waterUI = installWaterNetworkUI(city, {
  focus: (station) => {
    setView('station');
    camera.position.set(station.x + 5, 0.4, station.z + 5.4);
    controls.target.set(station.x, -0.9, station.z);
    $('cutaway').checked = true;
    city.roof.visible = false;
    renderer.shadowMap.needsUpdate = true;
  },
  overview: () => {
    setView('watermap');
    $('cutaway').checked = true;
    city.roof.visible = false;
    renderer.shadowMap.needsUpdate = true;
  },
});
function row(id = selected) {
  if (!current) return -1;
  const a = current[0];
  for (let j = 0; j < a.length; j += 32) if (a[j] === id) return j;
  return a.length ? 0 : -1;
}
function usePalette() {
  if (!current) return;
  const season = current[7][2];
  if (palette === season) return;
  palette = season;
  const p = SEASON_PALETTE[SEASONS[season]];
  city.leaves.material.color.set(p.leaves);
  sun.color.set(p.sun);
  sun.intensity = p.power;
  renderer.shadowMap.needsUpdate = true;
}
function stopAgeWatch() {
  ageRange = null;
  for (const id of ['watchYoung', 'watchPrime', 'watchOld'])
    $(id).setAttribute('aria-pressed', 'false');
  text('ageWatchStatus', '選擇年齡區間，跟隨符合年齡的個體。');
}
function followStatus() {
  text('follow', '跟隨視角：' + (follow ? '開' : '關'));
  $('follow').setAttribute('aria-pressed', String(follow));
}
function setView(next) {
  view = next;
  haveTarget = false;
  if (next !== 'age') stopAgeWatch();
  city.group.visible = next !== 'model';
  scene.fog =
    next === 'model'
      ? null
      : new T.FogExp2(SEASON_PALETTE[SEASONS[palette < 0 ? 0 : palette]].sky, 0.012);
  follow = ['follow', 'age', 'child', 'model'].includes(next);
  followStatus();
  if (next === 'city') {
    camera.position.set(4, 100, 125);
    controls.target.set(4, 6, 0);
  }
  if (next === 'watermap') {
    const distance =
      Math.max(
        70 / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect),
        43 / Math.tan((camera.fov * Math.PI) / 360),
      ) * 1.1;
    camera.position.set(4, distance * 0.92, distance * 0.39);
    controls.target.set(4, -0.3, 0);
    scene.fog.density = 0.0025;
  }
  if (next === 'river') {
    camera.position.set(7, 0.35, 5.5);
    controls.target.set(3, -0.9, -2);
  }
  if (next === 'land') {
    camera.position.set(4, 10, 24);
    controls.target.set(2, 3, 0);
  }
  if (next === 'model') {
    offset.set(0.9, 0.38, -1.6);
    scene.background.set(0x243442);
  } else offset.set(0.4, 1.1, 2.4);
}
function wrapDetails(id, title) {
  const node = $(id),
    details = document.createElement('details'),
    summary = document.createElement('summary');
  summary.textContent = title;
  details.className = 'hint';
  node.before(details);
  details.append(summary, node);
  return details;
}
const decisionsDetails = wrapDetails('springDecisions', '查看春季產卵判定'),
  broodDetails = wrapDetails('reproStatus', '查看繁衍紀錄');
const list = $('emotionIndividuals'),
  spacer = document.createElement('div');
spacer.style.position = 'relative';
list.replaceChildren(spacer);
const rows = [];
let listData = null,
  lastDecisionKey = '';
function updateList() {
  if (!listData || !list.parentElement.open) return;
  const a = listData,
    n = a.length / 32,
    height = 60,
    start = Math.max(0, Math.floor(list.scrollTop / height) - 2),
    end = Math.min(n, start + 9);
  spacer.style.height = n * height + 'px';
  while (rows.length < end - start) {
    const node = document.createElement('p');
    node.className = 'hint';
    Object.assign(node.style, {
      position: 'absolute',
      margin: '0',
      height: height + 'px',
      left: '0',
      right: '0',
      overflow: 'hidden',
    });
    spacer.append(node);
    rows.push(node);
  }
  for (let i = 0; i < rows.length; i++) {
    const node = rows[i],
      index = start + i;
    if (index >= end) {
      node.hidden = true;
      continue;
    }
    node.hidden = false;
    node.style.top = index * height + 'px';
    const j = index * 32,
      percent = a[j + 19] > 0 ? (a[j + 20] / a[j + 19]) * 100 : 100;
    node.textContent =
      '個體 ' +
      a[j] +
      '：' +
      MOODS[a[j + 11]] +
      ' · 一般 ' +
      percent.toFixed(1) +
      '% · ' +
      KINDS[a[j + 15]];
  }
}
list.addEventListener('scroll', updateList);
list.parentElement.addEventListener('toggle', updateList);
function updateUI() {
  waterUI.update(current);
  if (!current) return;
  const a = current[0],
    s = current[7],
    j = row();
  if (j < 0) {
    text('state', '目前沒有存活的璃泡獸');
    return;
  }
  const id = a[j],
    age = a[j + 6],
    nutrition = a[j + 25],
    life = a[j + 17],
    mood = a[j + 11],
    normal = a[j + 19] > 0 ? (a[j + 20] / a[j + 19]) * 100 : 100;
  const ageText =
    life === 1
      ? '回水域終老'
      : life === 2
        ? '身體分解 · 養分釋放'
        : nutrition < 36
          ? '幼體成長'
          : age >= 40
            ? '老化 · 逐漸泛白'
            : age >= 20
              ? '全盛時期'
              : '成長期';
  text(
    'state',
    life > 0
      ? ageText
      : a[j + 13] > 0.5
        ? '感知附近生物 · 隱形中'
        : nutrition < 36
          ? '幼體 · 水域覓食'
          : a[j + 22] > 0
            ? '與同伴玩泡泡傳接球'
            : ['翼膜漂浮', '短潛覓食', '室內休息', '模型展示'][a[j + 10]],
  );
  text('ageStatus', '個體 ' + id + ' · ' + age.toFixed(1) + ' 歲 · ' + ageText);
  $('agePreview').value = String(Math.floor(age));
  text('emotionStatus', MOODS[mood] + ' · ' + (CAUSES[a[j + 21]] || '日常活動'));
  text(
    'normalShare',
    '本季一般狀態 ' +
      normal.toFixed(1) +
      '% · 本季觀察 ' +
      a[j + 19].toFixed(1) +
      ' 秒 · ' +
      (s[4] > 5 ? '社交情緒已啟用，依實際互動變化' : '社交情緒尚未啟用（目前 ' + s[4] + '/6 隻）') +
      (mood === 3 ? ' · 速度 ' + Math.round((1 - 0.5 * a[j + 12]) * 100) + '%' : ''),
  );
  text(
    'activityStatus',
    '此個體偏好：' +
      KINDS[a[j + 15]] +
      '。現存分配：探索 ' +
      s[22] +
      '、水域 ' +
      s[23] +
      '、巡遊 ' +
      s[24] +
      '。新生分配目標 40%／40%／20%；幼體先在水域成長。',
  );
  text(
    'populationStatus',
    '現存 ' + s[6] + ' 隻 · 成體 ' + s[5] + ' 隻 · 幼體 ' + (s[6] - s[5]) + ' 隻',
  );
  text(
    'emotionExplanation',
    (s[4] < 6
      ? '目前存活 ' + s[4] + ' 隻，情緒尚未啟用；族群自然繁衍達到 6 隻後啟用。'
      : '目前存活 ' +
        s[4] +
        ' 隻，情緒已啟用；成體在體力與飽食足夠時邀玩，幼體也會因成功進食而喜悅。') +
      '附近有同伴時約每 2–5 秒嘗試邀玩；一起玩或吃到食物會開心發黃光，爭執會生氣發紅光並鼓起，邀玩被拒會傷心發藍光、減速。情緒持續 6–10 秒，每隻每季一般狀態至少 20%。目前喜 ' +
      s[26] +
      '／怒 ' +
      s[27] +
      '／哀 ' +
      s[28] +
      ' 隻。',
  );
  text(
    'seasonStatus',
    '第 ' +
      s[1] +
      ' 年 · ' +
      SEASON_NAMES[SEASONS[s[2]]] +
      (s[21] > 0 ? ' · ' + Math.ceil(60 - s[3]) + ' 秒後換季' : ' · 手動季節'),
  );
  $('season').value = SEASONS[s[2]];
  $('autoSeasons').checked = s[21] > 0;
  for (const [i, name] of ['energy', 'food', 'air'].entries()) {
    $(name).value = a[j + 7 + i];
    text(name + 'Text', Math.round(a[j + 7 + i]) + '%');
  }
  text('roomStatus', city.roosts.length + ' 間棲息房 · ' + s[15] + ' 個休息位置正在使用');
  text(
    'socialStatus',
    '泡泡傳接球：' +
      s[14] +
      ' 組 · 傳球 ' +
      s[13] +
      ' 次 · 邀玩 ' +
      s[10] +
      ' 次 · 被拒 ' +
      s[11] +
      ' 次 · 爭執 ' +
      s[12] +
      ' 次',
  );
  text('ecologyStats', '捕蟲 ' + s[7] + ' · 落葉 ' + s[8] + ' · 水域養分 ' + s[9].toFixed(1));
  text('altitude', '水面相對高度 ' + a[j + 2].toFixed(1) + ' m');
  text(
    'elapsed',
    '模擬時間 ' +
      String(Math.floor(s[0] / 60)).padStart(2, '0') +
      ':' +
      String(Math.floor(s[0] % 60)).padStart(2, '0'),
  );
  if (broodDetails.open)
    text(
      'reproStatus',
      '卵與融合水球 ' +
        s[18] +
        ' 個 · 幼體 ' +
        (s[6] - s[5]) +
        ' 隻。春季多顆卵聚集，夏季每團形成一隻幼體；已孵化個體會留在生態圈。',
    );
  const key = s[1] + ':' + current[8].length;
  if (decisionsDetails.open && (lastDecisionKey !== key || !$('springDecisions').textContent)) {
    lastDecisionKey = key;
    const d = current[8],
      lines = [];
    for (let k = 0; k < d.length; k += 5)
      lines.push(
        '個體 ' +
          d[k] +
          '（' +
          d[k + 1].toFixed(1) +
          ' 歲）：抽選 ' +
          (d[k + 2] * 100).toFixed(1) +
          '% → ' +
          (d[k + 3] > 0 ? '會產卵，預期 ' + d[k + 3] + ' 隻幼體' : '本年不產卵'),
      );
    text('springDecisions', lines.join('\n'));
  }
  if (s[19] === 2) text('message', '請切到春季再開始產卵示範。');
  listData = a;
  updateList();
}
function updateCamera(data) {
  if (ageRange !== null) {
    const low = ageRange * 20,
      high = low + 20;
    let found = -1;
    for (let j = 0; j < data.length; j += 32)
      if (data[j + 6] >= low && (ageRange === 2 ? data[j + 6] <= high : data[j + 6] < high)) {
        if (data[j] === selected) {
          found = j;
          break;
        }
        if (found < 0) found = j;
      }
    if (found < 0) {
      text('ageWatchStatus', '目前沒有此年齡區間的個體；出現後將自動跟隨。');
      return;
    }
    selected = data[found];
    text('ageWatchStatus', '正在跟隨個體 ' + selected + ' · ' + data[found + 6].toFixed(1) + ' 歲');
  }
  let j = -1;
  for (let i = 0; i < data.length; i += 32)
    if (data[i] === selected) {
      j = i;
      break;
    }
  if (j < 0 && data.length) {
    j = 0;
    selected = data[0];
    haveTarget = false;
  }
  if (j < 0) return;
  target.set(data[j + 1], data[j + 2], data[j + 3]);
  if (view === 'room' && data[j + 27] >= 0) {
    let slot = data[j + 27],
      room = null;
    for (const r of city.roosts) {
      if (slot < r.slots.length) {
        room = r;
        break;
      }
      slot -= r.slots.length;
    }
    if (room) {
      camera.position.lerp(room.camera, 0.15);
      controls.target.copy(target);
      return;
    }
  }
  if (!follow) return;
  if (!haveTarget) {
    camera.position.copy(target).add(offset);
    controls.target.copy(target);
    haveTarget = true;
  } else {
    const delta = target.clone().sub(lastTarget);
    camera.position.add(delta);
    controls.target.add(delta);
  }
  lastTarget.copy(target);
}
let lastSnapshot = null;
function interpolate(now) {
  const sample = presentation.sample(now, paused, speed);
  renderActors = sample.actors;
  return sample.time;
}
function frame(now) {
  requestAnimationFrame(frame);
  frameTime = T.MathUtils.lerp(frameTime, Math.min(200, now - lastFrame), 0.05);
  lastFrame = now;
  if (!current) return;
  const time = interpolate(now);
  usePalette();
  updateCamera(renderActors);
  if (!paused && !document.hidden)
    visitors.update(time, renderActors, controls.target, current[13]);
  $('mistNotice').hidden = !city.group.visible || now >= mistNoticeUntil;
  creatureSound.updateMotion(
    renderActors,
    time,
    camera.position,
    !paused && !document.hidden && city.group.visible,
  );
  ecology.meadow.setDetail(camera);
  if (city.group.visible) {
    const sky = SEASON_PALETTE[SEASONS[current[7][2]]].sky;
    scene.background.set(sky);
    if (scene.fog) scene.fog.color.set(sky);
  }
  // State changes arrive at 30 Hz. No per-creature simulation or world search runs here.
  if (lastSnapshot !== current) {
    environmentView.update(current, time);
    lastSnapshot = current;
  } else ecology.meadow.update(time, true);
  environmentView.setDetail(camera);
  city.update(time, camera.position);
  const visitor = city.group.visible ? visitors.current : null;
  renderStats = crowd.update(renderActors, camera, time, selected, {
    glow,
    visitor: visitor?.ready ? visitor : null,
    inspection: current[13],
  });
  controls.update();
  lights.update(crowd.roots(), camera);
  if (now - lastShadow > 100) {
    renderer.shadowMap.needsUpdate = true;
    lastShadow = now;
  }
  if (now - lastUI > 250) {
    lastUI = now;
    updateUI();
  }
  if (now - lastQuality > 2500) {
    lastQuality = now;
    const ideal =
      frameTime > 30
        ? Math.max(0.75, pixelRatio - 0.15)
        : frameTime < 20
          ? Math.min(Math.min(devicePixelRatio, 1.5), pixelRatio + 0.1)
          : pixelRatio;
    if (Math.abs(ideal - pixelRatio) > 0.02) {
      pixelRatio = ideal;
      renderer.setPixelRatio(pixelRatio);
    }
  }
  renderer.render(scene, camera);
}
try {
  await client.ready;
  startPopulation300.disabled = false;
  startPopulation300.onclick = async () => {
    creatureSound.reset();
    startPopulation300.disabled = true;
    try {
      await client.pause(true);
      stopAgeWatch();
      selected = 1;
      await client.command(0);
      await client.command(105, 300);
      await client.command(9, Number($('wind').value));
      $('autoSeasons').checked = true;
      $('mode').value = 'auto';
      $('cutaway').checked = false;
      city.roof.visible = true;
      setView('city');
      paused = false;
      text('pause', '暫停');
      await client.pause(document.hidden);
      text('message', '已從 300 隻成體開始新一輪模擬，分布在低、中、高空。');
    } catch (error) {
      fail(error);
    } finally {
      startPopulation300.disabled = false;
    }
  };
  $('pause').onclick = () => {
    paused = !paused;
    creatureSound.reset();
    text('pause', paused ? '繼續' : '暫停');
    safe(client.pause(paused));
  };
  $('speed').oninput = () => {
    speed = Number($('speed').value);
    text('speedText', speed + '×');
    client.speed(speed);
  };
  $('wind').oninput = () => {
    const v = Number($('wind').value);
    text('windText', v + ' m/s');
    command(9, v);
  };
  $('season').onchange = () => command(1, SEASONS.indexOf($('season').value));
  $('autoSeasons').onchange = () => command(2, $('autoSeasons').checked ? 1 : 0);
  $('mode').onchange = () => {
    const value = $('mode').value;
    command(3, { auto: 0, fly: 1, dive: 2, rest: 3, model: 4 }[value]);
    if (value === 'model') setView('model');
    else if (view === 'model') setView('follow');
  };
  $('restStyle').onchange = () =>
    command(4, { auto: 0, solo: 1, shared: 2, rotate: 3 }[$('restStyle').value]);
  $('agePreview').oninput = () => {
    stopAgeWatch();
    command(6, selected, Number($('agePreview').value));
  };
  for (const [i, id] of ['watchYoung', 'watchPrime', 'watchOld'].entries())
    $(id).onclick = () => {
      setView('age');
      ageRange = i;
      for (const [j, key] of ['watchYoung', 'watchPrime', 'watchOld'].entries())
        $(key).setAttribute('aria-pressed', String(i === j));
    };
  $('cityView').onclick = () => setView('city');
  $('landView').onclick = () => setView('land');
  $('environmentView').onclick = () => {
    selected = 1;
    command(3, 0);
    $('mode').value = 'auto';
    setView('follow');
  };
  $('riverView').onclick = () => {
    selected = 1;
    command(3, 2);
    $('mode').value = 'dive';
    setView('river');
  };
  $('finView').onclick = () => {
    selected = 1;
    command(3, 4);
    $('mode').value = 'model';
    setView('model');
  };
  $('roomView').onclick = () => {
    selected = 1;
    command(3, 3);
    $('mode').value = 'rest';
    setView('room');
  };
  $('cutaway').onchange = () => {
    city.roof.visible = !$('cutaway').checked;
    renderer.shadowMap.needsUpdate = true;
  };
  $('glowDemo').onchange = () => (glow = $('glowDemo').checked);
  $('intruder').onclick = () => {
    const time = visitors.lastTime ?? 0;
    if (visitors.current) visitors.depart(time);
    else {
      visitors.arrive(time, renderActors, controls.target);
      $('watchVisitor').click();
    }
  };
  $('reproduce').onclick = async () => {
    const v = $('brood').value;
    const before = Array.from(
      { length: city.waterNetwork.stations.length },
      (_, i) => current?.[11]?.[i * 9 + 6] ?? 0,
    );
    const response = await command(
      7,
      v === 'compare'
        ? 0
        : v === 'random'
          ? Math.random() < 0.2
            ? 1
            : Math.random() < 0.75
              ? 2
              : 3
          : Number(v),
    );
    broodDetails.open = true;
    if (!response || response.arrays[7][19]) return;
    const allocated = city.waterNetwork.stations.filter(
      (s, i) => response.arrays[11][i * 9 + 6] > before[i],
    );
    $('waterNetworkPanel').open = true;
    if (allocated.length === 1) {
      $('waterStation').value = String(allocated[0].id);
      $('waterStationView').click();
    } else $('waterNetworkView').click();
    text('message', '本次產卵站區：' + allocated.map((s) => s.name).join('、'));
  };
  $('stopReproduction').onclick = () => command(8);
  $('followChild').onclick = () => {
    if (!current) return;
    const a = current[0];
    let j = -1;
    for (let i = 0; i < a.length; i += 32)
      if (a[i + 25] < 36) {
        j = i;
        break;
      }
    if (j < 0) {
      text('message', '夏季孵化後即可跟隨幼體。');
      return;
    }
    selected = a[j];
    setView('child');
  };
  $('follow').onclick = () => {
    stopAgeWatch();
    follow = !follow;
    haveTarget = false;
    followStatus();
  };
  $('reset').onclick = async () => {
    creatureSound.reset();
    stopAgeWatch();
    selected = 1;
    await command(0);
    await command(2, $('autoSeasons').checked ? 1 : 0);
    await command(9, Number($('wind').value));
    $('mode').value = 'auto';
    setView('city');
    text('message', '生態已重新開始。');
  };
  $('export').onclick = async () => {
    try {
      text('message', '正在匯出…');
      const model = createCreature({ effects: false }),
        buffer = await new GLTFExporter().parseAsync(model.root, {
          binary: true,
          animations: model.clips,
        }),
        url = URL.createObjectURL(new Blob([buffer], { type: 'model/gltf-binary' })),
        a = document.createElement('a');
      a.href = url;
      a.download = 'glass-bubble.glb';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      text('message', '已匯出璃泡獸，含漂浮、游泳與睡眠動畫。');
    } catch (e) {
      text('message', '匯出失敗：' + e.message);
    }
  };
  window.addEventListener('resize', () => {
    camera.aspect = viewport.clientWidth / viewport.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(viewport.clientWidth, viewport.clientHeight);
  });
  document.addEventListener('visibilitychange', () => {
    creatureSound.reset();
    safe(client.pause(paused || document.hidden));
  });
  window.windDiver = {
    backend: 'rust-wasm',
    rust: client,
    scene,
    camera,
    renderer,
    controls,
    city,
    ecology,
    crowd,
    get arrays() {
      return current;
    },
    get metrics() {
      return {
        ...client.latest?.metrics,
        ...renderStats,
        fps: 1000 / frameTime,
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        pixelRatio,
      };
    },
    get animal() {
      return crowd.selectedModel;
    },
    async benchmarkPopulation(n) {
      await client.pause(true);
      paused = true;
      text('pause', '繼續');
      await client.command(100, n);
      return client.advance(0.05);
    },
  };
  const initialView = new URLSearchParams(location.search).get('view');
  if (initialView === 'ribbon') {
    command(3, 4);
    $('mode').value = 'model';
    setView('model');
  } else if (initialView === 'reproduction') {
    $('reproduce').onclick();
  } else if (initialView === 'water') {
    setView('watermap');
    $('cutaway').checked = true;
    city.roof.visible = false;
    $('waterNetworkPanel').open = true;
  } else if (initialView === 'city') setView('city');
  else setView('follow');
  updateUI();
  requestAnimationFrame(frame);
} catch (error) {
  fail(error);
}
