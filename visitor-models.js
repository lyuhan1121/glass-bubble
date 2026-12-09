import * as Three from 'three';

export const species = [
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

export function addShape(parent, geometry, color, x, y, z, scale = [1, 1, 1]) {
  const mesh = new Three.Mesh(geometry, new Three.MeshStandardMaterial({ color, roughness: 0.65 }));
  mesh.position.set(x, y, z);
  mesh.scale.set(...scale);
  parent.add(mesh);
  return mesh;
}
export function orb(parent, color, x, y, z, scale) {
  return addShape(parent, new Three.SphereGeometry(1, 20, 14), color, x, y, z, scale);
}
function eyes(parent, y = 0.3, z = 0.62) {
  for (const x of [-0.23, 0.23]) {
    orb(parent, 0xf5fff1, x, y, z, [0.15, 0.18, 0.1]);
    orb(parent, 0x172e3a, x, y, z + 0.08, [0.065, 0.1, 0.04]);
  }
}

export function createVisitorModel(entry) {
  const group = new Three.Group();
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
  return group;
}
