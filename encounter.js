import * as Three from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RustCrowdView } from './rust-crowd-view.js';
import { EncounterScan } from './encounter-scan.js';
import { EncounterBehavior, personalities, cloakFadeSeconds } from './encounter-behavior.js';

const species = [
  {
    name: '燈芽靈',
    trait: '友善 · 回光',
    color: 0xffcf78,
    kind: 'bud',
    description: '草坡間的發光小生物，以柔光回應問候。喜歡分享，也會尊重你的退讓。',
    responses: [
      '牠以兩次暖光回禮，慢慢靠近你。',
      '牠接下果實，留下一顆發光種子作為回禮。',
      '牠收起光芒並後退，留給你安全距離。',
      '牠留在原地，亮起柔光送你離開。',
    ],
    distances: [1.5, 1.3, 4.5, 4],
  },
  {
    name: '苔背獸',
    trait: '膽小 · 縮殼',
    color: 0x91b879,
    kind: 'shell',
    description: '背著苔蘚甲殼的慢行者。突然靠近會使牠縮殼；先留食物、再退開，比追著問候更合適。',
    responses: [
      '牠縮進甲殼；請停下，給牠觀察的時間。',
      '你退開後，牠探出頭來嗅聞食物。',
      '牠完全縮殼，暫時不願再接近。',
      '距離恢復後，牠重新探出頭來。',
    ],
    distances: [4, 2.8, 4.8, 3.8],
  },
  {
    name: '絲翼鰩',
    trait: '好奇 · 同行',
    color: 0x9bc5ff,
    kind: 'ray',
    description: '漂浮於水面上方，以寬大的翼膜滑行。牠會觀察你的動作，願意保持間距一起探索。',
    responses: [
      '牠傾斜雙翼，靠近並模仿你的擺動。',
      '牠繞到果實旁，好奇地輕碰一下。',
      '牠收窄雙翼，轉向較遠的水面。',
      '牠停止跟隨，回到水邊等待。',
    ],
    distances: [1.8, 2, 4.8, 4],
  },
  {
    name: '角岩衛',
    trait: '領域性 · 警告',
    color: 0xd3a58f,
    kind: 'horn',
    description: '岩脊的守望者，重視邊界。牠的角會亮起警示；接受食物不代表允許你進入領地。',
    responses: [
      '牠亮角示警，要求你留在岩脊之外。',
      '牠嗅聞食物，但依然守住邊界。',
      '雙方保持警戒；你的璃泡獸撐起護盾並退開。',
      '你離開邊界後，牠放低頭角，停止警告。',
    ],
    distances: [3, 2.8, 2.4, 5],
  },
  {
    name: '浮絮群',
    trait: '群居 · 包圍觀察',
    color: 0xe1b8ec,
    kind: 'swarm',
    description:
      '三隻共享訊號的小絮球。群體靠近只是觀察；受到威嚇時會散開。日後可發展成求援與群體信任。',
    responses: [
      '三隻絮球一起回光，保持小圈觀察你。',
      '牠們輪流靠近果實，沒有搶奪。',
      '絮球散開，為你留出一條離開的路。',
      '牠們不再包圍，回到草坡上聚集。',
    ],
    distances: [2, 1.7, 5, 4],
  },
  {
    name: '暮影獵手',
    trait: '會主動攻擊 · 伏擊追獵',
    color: 0x8d94ba,
    kind: 'hunter',
    description:
      '主動伏擊的獵手。接觸後約三秒會蓄勢撲擊，不會等璃泡獸完成探測；沒有攻擊意圖時才會接受邀玩。',
    responses: [
      '牠壓低身體接近；璃泡獸亮起警戒光。',
      '牠被食物吸引，注意力短暫離開你。',
      '璃泡獸鼓起身體並撐盾，牠暫停逼近。',
      '璃泡獸撐盾撤離到安全距離，獵手停下觀望。',
    ],
    distances: [1.7, 2.5, 3.8, 5],
  },
  {
    name: '赤棘螳',
    trait: '會主動攻擊 · 快速突進',
    color: 0xc75d46,
    kind: 'mantis',
    description:
      '揮動鉤爪的急躁獵食者。接觸後約兩秒便主動突進攻擊；璃泡獸會立刻隱形，使牠撲向最後看見的位置。',
    responses: [
      '沒有攻擊意圖的赤棘螳放低鉤爪，回應柔光。',
      '牠用鉤爪輕碰果實，暫時停下觀察。',
      '牠停下前肢，與護盾保持距離。',
      '牠收回鉤爪，目送璃泡獸撤離。',
    ],
    distances: [2.5, 2.8, 4, 5],
  },
];
const stage = document.querySelector('#stage');
const scene = new Three.Scene();
scene.background = new Three.Color(0x112e3b);
scene.fog = new Three.Fog(0x112e3b, 24, 55);
const camera = new Three.PerspectiveCamera(42, 1, 0.1, 100);
camera.position.set(13, 15, 20);
const renderer = new Three.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.toneMapping = Three.ACESFilmicToneMapping;
stage.append(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0);
controls.minDistance = 4;
controls.maxDistance = 35;
controls.maxPolarAngle = Math.PI * 0.48;
scene.add(new Three.HemisphereLight(0xd9fff5, 0x385059, 2));
const sunlight = new Three.DirectionalLight(0xffe3bc, 2.5);
sunlight.position.set(5, 12, 4);
scene.add(sunlight);

function addShape(parent, geometry, color, x, y, z, scale = [1, 1, 1]) {
  const mesh = new Three.Mesh(geometry, new Three.MeshStandardMaterial({ color, roughness: 0.65 }));
  mesh.position.set(x, y, z);
  mesh.scale.set(...scale);
  parent.add(mesh);
  return mesh;
}
function orb(parent, color, x, y, z, scale) {
  return addShape(parent, new Three.SphereGeometry(1, 20, 14), color, x, y, z, scale);
}
function eyes(parent, y = 0.3, z = 0.62) {
  for (const x of [-0.23, 0.23]) {
    orb(parent, 0xf5fff1, x, y, z, [0.15, 0.18, 0.1]);
    orb(parent, 0x172e3a, x, y, z + 0.08, [0.065, 0.1, 0.04]);
  }
}
const sea = addShape(scene, new Three.CircleGeometry(60, 64), 0x1b5262, 0, -0.6, 0);
sea.rotation.x = -Math.PI / 2;
addShape(scene, new Three.CylinderGeometry(10, 10.8, 0.8, 64), 0x42685b, 0, -0.3, 0);
const clearing = addShape(scene, new Three.CircleGeometry(3.2, 48), 0x9eae85, 0, 0.12, 0);
clearing.rotation.x = -Math.PI / 2;
const pond = addShape(
  scene,
  new Three.CircleGeometry(2.8, 40),
  0x55a6b7,
  -4.3,
  0.15,
  2.7,
  [1, 0.7, 1],
);
pond.rotation.x = -Math.PI / 2;
for (let i = 0; i < 45; i++) {
  const angle = i * 2.399;
  const radius = 7.6 + Math.sin(i * 7) * 1.3;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  addShape(scene, new Three.ConeGeometry(0.25, 0.6 + (i % 3) * 0.2, 5), 0x7c9d83, x, 0.35, z);
}

const visitors = species.map((entry, index) => {
  const group = new Three.Group();
  scene.add(group);
  const angle = (index * Math.PI * 2) / species.length;
  group.position.set(Math.sin(angle) * 6, 1, Math.cos(angle) * 6);
  if (entry.kind === 'bud') {
    orb(group, entry.color, 0, 0.2, 0, [0.6, 0.8, 0.55]);
    for (let i = 0; i < 5; i++) {
      const petal = orb(
        group,
        0xf3dc9f,
        Math.sin(i * 1.257) * 0.4,
        0.9,
        Math.cos(i * 1.257) * 0.4,
        [0.22, 0.5, 0.15],
      );
      petal.rotation.z = Math.sin(i * 1.257) * 0.7;
    }
    eyes(group);
  } else if (entry.kind === 'shell') {
    orb(group, 0x466858, 0, -0.1, 0, [1, 0.7, 0.8]);
    orb(group, entry.color, 0, 0.1, -0.1, [0.95, 0.65, 0.8]);
    orb(group, 0xc6d9a7, 0, 0, 0.7, [0.45, 0.35, 0.4]);
    eyes(group, 0.1, 1);
    for (const x of [-0.7, 0.7])
      for (const z of [-0.5, 0.5]) orb(group, 0x6f956b, x, -0.55, z, [0.25, 0.25, 0.3]);
  } else if (entry.kind === 'ray') {
    orb(group, entry.color, 0, 0, 0, [0.45, 0.25, 0.9]);
    for (const side of [-1, 1]) {
      const wing = orb(group, 0x91b1d9, side * 0.8, 0, 0, [1.1, 0.08, 0.65]);
      wing.name = 'wing';
    }
    orb(group, 0xa2cedc, 0, 0, -1, [0.1, 0.1, 0.8]);
    eyes(group, 0.15, 0.75);
  } else if (entry.kind === 'swarm') {
    for (let i = 0; i < 3; i++) {
      const child = new Three.Group();
      child.position.set(Math.sin(i * 2.094) * 0.7, i * 0.25, Math.cos(i * 2.094) * 0.5);
      orb(child, entry.color, 0, 0, 0, [0.35, 0.4, 0.35]);
      eyes(child, 0.05, 0.25);
      group.add(child);
    }
  } else if (entry.kind === 'mantis') {
    orb(group, entry.color, 0, 0.05, -0.15, [0.45, 0.65, 0.8]);
    orb(group, 0xe58a62, 0, 0.65, 0.45, [0.5, 0.32, 0.35]);
    eyes(group, 0.72, 0.75);
    for (const side of [-1, 1]) {
      const claw = addShape(
        group,
        new Three.ConeGeometry(0.2, 1.5, 5),
        0xf0ae74,
        side * 0.8,
        0.35,
        0.6,
      );
      claw.name = 'claw';
      claw.rotation.z = side * 0.7;
      for (const z of [-0.6, 0, 0.5]) {
        const leg = orb(group, 0x8d3f35, side * 0.6, -0.45, z, [0.12, 0.45, 0.13]);
        leg.rotation.z = side * 0.5;
      }
    }
  } else {
    const hunter = entry.kind === 'hunter';
    orb(group, entry.color, 0, 0, 0, hunter ? [0.55, 0.4, 1.1] : [0.8, 0.75, 0.7]);
    eyes(group, 0.2, hunter ? 0.95 : 0.6);
    for (const x of [-0.5, 0.5]) {
      const horn = addShape(
        group,
        new Three.ConeGeometry(0.18, hunter ? 0.7 : 1.1, 5),
        hunter ? 0xa9b8da : 0xffdb9e,
        x,
        0.8,
        0,
      );
      horn.rotation.z = x * -0.7;
      for (const z of [-0.5, 0.5]) orb(group, entry.color, x, -0.5, z, [0.2, 0.35, 0.25]);
    }
    if (hunter) orb(group, 0x717a9d, 0, 0, -1.3, [0.15, 0.15, 0.8]);
  }
  const home = group.position.clone();
  const base = addShape(
    scene,
    new Three.CylinderGeometry(1.35, 1.45, 0.15, 32),
    entry.color,
    home.x,
    0.15,
    home.z,
  );
  base.material.transparent = true;
  base.material.opacity = 0.28;
  return { group, home, target: home.clone(), base, attack: null };
});

const crowd = new RustCrowdView(scene, { details: 1 });
const data = new Float32Array(32);
data[0] = 1;
data[2] = 1.3;
data[6] = 20;
data[14] = 1.8;
data[18] = 1;
data[25] = 36;
const shield = new Three.Mesh(
  new Three.SphereGeometry(1.3, 24, 16),
  new Three.MeshBasicMaterial({
    color: 0x91eced,
    wireframe: true,
    transparent: true,
    opacity: 0.16,
  }),
);
scene.add(shield);
shield.visible = false;
const gift = orb(scene, 0xffd080, 0, 0.45, 1.5, [0.2, 0.2, 0.2]);
gift.visible = false;
let selected = -1;
let isPaused = false;
let time = 0;
let last = performance.now();
let action = -1;
let actionTime = 0;
const playerTarget = new Three.Vector3(0, 1.3, 0);
const playerPosition = playerTarget.clone();
const scan = new EncounterScan(scene);
const behavior = new EncounterBehavior();
behavior.reset(null);
let pendingIntent = null;
const intentControl = document.querySelector('#intent');
const behaviorStatus = document.querySelector('#behaviorStatus');
const scanStatus = document.querySelector('#scanStatus');
if (new URLSearchParams(location.search).has('debug')) {
  window.encounterDebug = { scan, playerPosition, visitors, crowd, behavior, data, shield, gift };
}
function resetPlayerCloak() {
  data[13] = 0;
}
const materialDefaults = new WeakMap();
const detailCamera = new Three.PerspectiveCamera();
function renderPlayer() {
  const cloak = data[13];
  // Render at full physical size, then fade every material together in this scene.
  // The shared city renderer otherwise shrinks its distant cloak representation.
  data[13] = 0;
  // This scene has one demonstrator: keep its full model throughout the retreat.
  detailCamera.position.copy(playerPosition);
  crowd.update(data, detailCamera, time, 1);
  data[13] = cloak;
  const opacity = 1 - cloak;
  const seenMaterials = new Set();
  const fade = (root, isBatch) => {
    root.visible = opacity > 0;
    root.traverse((node) => {
      if (node.isLight) {
        node.intensity *= opacity;
        return;
      }
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      for (const material of materials) {
        if (!material || seenMaterials.has(material)) continue;
        seenMaterials.add(material);
        if (!materialDefaults.has(material))
          materialDefaults.set(material, {
            opacity: material.opacity,
            transparent: material.transparent,
            depthWrite: material.depthWrite,
          });
        const base = materialDefaults.get(material);
        if (!material.transparent) {
          material.transparent = true;
          material.needsUpdate = true;
        }
        material.depthWrite = opacity < 1 ? false : base.depthWrite;
        material.opacity = (isBatch ? base.opacity : material.opacity) * opacity;
      }
    });
  };
  fade(crowd.group, true);
  for (const root of crowd.roots()) fade(root, false);
}
function recordEncounter(message) {
  const item = document.createElement('li');
  item.textContent = message;
  const log = document.querySelector('#log');
  log.prepend(item);
  while (log.children.length > 5) log.lastElementChild.remove();
}
function showInvitation() {
  behaviorStatus.textContent = `${behavior.profile.name} · 璃泡獸主動邀請玩耍`;
  document.querySelector('#response').textContent =
    '對方沒有攻擊意圖，璃泡獸亮起柔光、輕輕擺動，邀請一起玩耍。';
  data[11] = 1;
  data[12] = 0.8;
  recordEncounter(`${species[selected].name} · 璃泡獸主動邀玩`);
}
function reactToAttack() {
  const wasScanning = scan.isActive;
  scan.cancel();
  action = -1;
  shield.visible = false;
  gift.visible = false;
  data[11] = 0;
  data[12] = 0;
  resetPlayerCloak();
  const visitor = visitors[selected];
  const away = playerPosition.clone().sub(visitor.group.position).setY(0);
  if (away.lengthSq() < 0.001) away.copy(visitor.home).negate().setY(0);
  playerTarget.copy(playerPosition).addScaledVector(away.normalize(), 6).setY(1.5);
  visitor.attack = {
    elapsed: 0,
    origin: visitor.group.position.clone(),
    lastSeen: playerPosition.clone().setY(1),
    maxTravel: 0,
  };
  if (wasScanning) scanStatus.textContent = '偵測到攻擊，已中止繞行與吐霧。';
  behaviorStatus.textContent = '對方嘗試攻擊 · 璃泡獸快速漸隱撤離';
  document.querySelector('#response').textContent =
    '對方突然前撲嘗試攻擊；璃泡獸立即開始快速漸隱，身體逐漸透明，同時撤往安全距離。';
  recordEncounter(`${species[selected].name} · 嘗試攻擊 → 璃泡獸快速漸隱`);
}
function changeIntent(intent) {
  if (selected < 0) return;
  const event = behavior.setIntent(intent);
  if (event === 'attack') reactToAttack();
  else if (behavior.phase === 'inviting') showInvitation();
}
intentControl.addEventListener('change', () => {
  if (isPaused) pendingIntent = intentControl.value;
  else changeIntent(intentControl.value);
});
const speciesButtons = [];
function resetPositions() {
  scan.cancel();
  visitors.forEach((visitor) => visitor.target.copy(visitor.home));
  playerTarget.set(0, 1.3, 0);
  action = -1;
  shield.visible = false;
  gift.visible = false;
  data[11] = 0;
  data[12] = 0;
}
function selectSpecies(index) {
  selected = index;
  resetPositions();
  pendingIntent = null;
  intentControl.value = 'natural';
  intentControl.disabled = index < 0;
  behavior.reset(index < 0 ? null : personalities[species[index].kind]);
  resetPlayerCloak();
  behaviorStatus.textContent =
    index < 0 ? '先觀察，再邀玩；遭攻擊立即隱形。' : `${behavior.profile.name} · 先繞行觀察`;
  visitors.forEach((visitor) => {
    visitor.group.position.copy(visitor.home);
    visitor.group.scale.setScalar(1);
    visitor.group.rotation.set(0, Math.atan2(-visitor.home.x, -visitor.home.z), 0);
    visitor.attack = null;
  });
  speciesButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(index === i)));
  document.querySelector('#overview').setAttribute('aria-pressed', String(index === -1));
  document.querySelector('#name').textContent = index < 0 ? '七種可能的相遇' : species[index].name;
  document.querySelector('#description').textContent =
    index < 0
      ? '中央是璃泡獸，七位訪客分別棲息在周邊。暮影獵手與赤棘螳會主動攻擊。'
      : species[index].description;
  document.querySelector('#response').textContent =
    index < 0
      ? '先選擇一位訪客，看看牠如何回應你。'
      : `你正在觀察${species[index].name}。可以打招呼，也可以保持距離。`;
  if (index < 0) {
    scanStatus.textContent = '選擇訪客後，璃泡獸會先繞行一圈，吐霧感知體型。';
    camera.position.set(13, 15, 20);
    controls.target.set(0, 0, 0);
  } else {
    scan.start(visitors[index].group, playerPosition);
    scanStatus.textContent = '正在靠近，準備繞行吐霧探測。';
    const home = visitors[index].home;
    controls.target.set(home.x, 1, home.z);
    camera.position.set(home.x + 7, 8, home.z + 12);
  }
  controls.update();
}
species.forEach((entry, index) => {
  const button = document.createElement('button');
  button.textContent = entry.name;
  const subtitle = document.createElement('small');
  subtitle.textContent = entry.trait;
  button.append(subtitle);
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => selectSpecies(index));
  document.querySelector('#species').append(button);
  speciesButtons.push(button);
});
const actionLabels = ['柔光打招呼', '分享果實', '警告與護身', '安全撤退'];
function interact(index) {
  if (selected < 0) {
    document.querySelector('#response').textContent = '請先選擇一位訪客，再試著互動。';
    return;
  }
  if (isPaused) {
    document.querySelector('#response').textContent = '動作已暫停，請先按「繼續動作」再互動。';
    return;
  }
  if (behavior.phase === 'cloaked') {
    document.querySelector('#response').textContent =
      '璃泡獸正在隱形撤離，抵達安全距離前不會解除保護或邀玩。';
    return;
  }
  if (scan.isActive) {
    document.querySelector('#response').textContent = '璃泡獸正在吐霧辨識體型，繞完一圈後再互動。';
    return;
  }
  resetPositions();
  behavior.phase = 'manual';
  action = index;
  actionTime = time;
  const entry = species[selected];
  const direction = visitors[selected].home.clone().setY(0).normalize();
  visitors[selected].target.copy(direction).multiplyScalar(entry.distances[index]).setY(1);
  if (index === 3) playerTarget.copy(direction).multiplyScalar(-2.4).setY(1.3);
  data[11] = index > 1 || (selected === 5 && index === 0) ? 2 : 1;
  data[12] = 1;
  shield.visible = index >= 2;
  gift.visible = index === 1;
  gift.position.copy(direction).multiplyScalar(1).setY(0.45);
  document.querySelector('#response').textContent = entry.responses[index];
  recordEncounter(`${entry.name} · ${actionLabels[index]}：${entry.responses[index]}`);
}
actionLabels.forEach((label, index) => {
  const button = document.createElement('button');
  button.textContent = label;
  button.addEventListener('click', () => interact(index));
  document.querySelector('#actions').append(button);
});
document.querySelector('#overview').addEventListener('click', () => selectSpecies(-1));
document.querySelector('#reset').addEventListener('click', () => {
  selectSpecies(selected);
  document.querySelector('#log').replaceChildren();
});
document.querySelector('#pause').addEventListener('click', (event) => {
  isPaused = !isPaused;
  event.currentTarget.textContent = isPaused ? '繼續動作' : '暫停動作';
  event.currentTarget.setAttribute('aria-pressed', String(isPaused));
});
new ResizeObserver(() => {
  const { width, height } = stage.getBoundingClientRect();
  renderer.setSize(width, height);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}).observe(stage);
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (!isPaused) {
    time += dt;
    if (pendingIntent !== null) {
      changeIntent(pendingIntent);
      pendingIntent = null;
    }
    if (selected >= 0) {
      const event = behavior.step(dt, playerPosition.distanceTo(visitors[selected].group.position));
      if (event === 'attack') reactToAttack();
      if (event === 'playing' || event === 'declined') {
        behaviorStatus.textContent = `${behavior.profile.name} · ${event === 'playing' ? '一起玩耍' : '婉拒邀請'}`;
        document.querySelector('#response').textContent = behavior.profile.reply;
        recordEncounter(`${species[selected].name} · ${behavior.profile.reply}`);
      }
      if (event === 'safe') {
        resetPlayerCloak();
        behaviorStatus.textContent = '已拉開安全距離 · 恢復現身，保持警戒';
        document.querySelector('#response').textContent =
          '璃泡獸已隱形至少三秒，並拉開安全距離，現在重新現身觀察。';
      }
      if (behavior.phase === 'playing') {
        const visitor = visitors[selected];
        const tangent = new Three.Vector3(-visitor.home.z, 0, visitor.home.x).normalize();
        visitor.target
          .copy(visitor.home)
          .addScaledVector(tangent, Math.sin(behavior.elapsed * 1.5) * 0.5);
        playerTarget
          .copy(scan.entry)
          .addScaledVector(tangent, Math.sin(behavior.elapsed * 1.5 + 0.5) * 0.65);
      }
    }
    visitors.forEach((visitor, index) => {
      if (visitor.attack && visitor.attack.elapsed < 2.6) {
        const attack = visitor.attack;
        attack.elapsed += dt;
        if (attack.elapsed < 0.3) {
          visitor.group.position.copy(attack.origin);
        } else if (attack.elapsed < 1.1) {
          const progress = Math.min(1, (attack.elapsed - 0.3) / 0.8);
          visitor.group.position.lerpVectors(attack.origin, attack.lastSeen, progress);
        } else {
          visitor.group.position.copy(attack.lastSeen);
        }
        attack.maxTravel = Math.max(
          attack.maxTravel,
          visitor.group.position.distanceTo(attack.origin),
        );
        visitor.target.copy(visitor.home);
      } else visitor.group.position.lerp(visitor.target, 1 - Math.exp(-dt * 1.6));
      visitor.group.position.y = visitor.target.y + Math.sin(time * 1.4 + index) * 0.12;
      visitor.group.rotation.y =
        selected === index && !scan.isActive
          ? Math.atan2(
              playerPosition.x - visitor.group.position.x,
              playerPosition.z - visitor.group.position.z,
            )
          : Math.atan2(-visitor.group.position.x, -visitor.group.position.z);
      if (visitor.attack && visitor.attack.elapsed < 2.6) {
        visitor.group.rotation.y =
          Math.atan2(
            visitor.attack.lastSeen.x - visitor.attack.origin.x,
            visitor.attack.lastSeen.z - visitor.attack.origin.z,
          ) +
          Math.sin(Math.max(0, visitor.attack.elapsed - 1.1) * 6) * 0.35;
      }
      visitor.group.rotation.x =
        selected === index && index === 3 && behavior.phase === 'declined' ? 0.12 : 0;
      const isCurled =
        selected === index &&
        index === 1 &&
        (action === 0 || action === 2 || behavior.phase === 'declined');
      visitor.group.scale.setScalar(isCurled ? 0.65 : 1);
      const isAttacking = visitor.attack && visitor.attack.elapsed < 2.6;
      if (isAttacking && visitor.attack.elapsed < 0.3) visitor.group.scale.y *= 0.75;
      visitor.group.traverse((node) => {
        if (node.material?.emissive) {
          node.material.emissive.setHex(isAttacking ? 0xb4200b : 0x000000);
          node.material.emissiveIntensity = isAttacking ? 0.8 : 0;
        }
      });
      visitor.group.children.forEach((child) => {
        if (child.name === 'wing')
          child.rotation.z = Math.sin(time * 2) * 0.16 * Math.sign(child.position.x);
        if (child.name === 'claw')
          child.rotation.x = isAttacking ? -0.8 : Math.sin(time * 1.4) * 0.1;
      });
    });
    const wasScanning = scan.isActive;
    scan.step(dt, playerPosition);
    if (wasScanning) {
      playerTarget.copy(playerPosition);
      scanStatus.textContent =
        scan.phase === 'approach'
          ? '正在靠近，準備繞行吐霧探測。'
          : `繞行吐霧探測中 · ${Math.round((scan.angle / (Math.PI * 2)) * 100)}%`;
      if (scan.phase === 'complete') {
        scanStatus.textContent = scan.result
          ? `探測完成 · 估計寬 ${scan.result[0].toFixed(1)}、高 ${scan.result[1].toFixed(1)}、深 ${scan.result[2].toFixed(1)} 公尺（霧氣接觸輪廓的近似值）`
          : '霧氣未取得足夠接觸，尚無法判斷體型。';
        behavior.scanned();
        if (behavior.phase === 'inviting') showInvitation();
        else behaviorStatus.textContent = `${behavior.profile.name} · 正在觀察對方意圖`;
      }
    } else playerPosition.lerp(playerTarget, 1 - Math.exp(-dt * 1.6));
    data[1] = playerPosition.x;
    data[2] = playerPosition.y + Math.sin(time * 1.4) * 0.08;
    data[3] = playerPosition.z;
    data[4] =
      selected < 0
        ? 0
        : Math.PI +
          Math.atan2(
            visitors[selected].group.position.x - playerPosition.x,
            visitors[selected].group.position.z - playerPosition.z,
          );
    if (action >= 0 && time - actionTime > 7) {
      shield.visible = false;
      data[12] = Math.max(0, 1 - (time - actionTime - 7));
    }
  }
  shield.position.set(data[1], data[2], data[3]);
  if (behavior.phase === 'cloaked') {
    const progress = Math.min(1, behavior.elapsed / cloakFadeSeconds);
    data[13] = progress * progress * (3 - 2 * progress);
  }
  renderPlayer();
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
document.querySelector('#predator').addEventListener('click', () => selectSpecies(6));
if (new URLSearchParams(location.search).get('species') === 'mantis') selectSpecies(6);
