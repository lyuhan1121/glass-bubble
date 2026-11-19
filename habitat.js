import * as T from 'three';
import { createRailwayWater } from './railway-water.js';
import { createCityRooms } from './city-rooms.js';
export const CITY = {
  waterLevel: 0,
  groundLevel: 1.65,
  nest: new T.Vector3(-7.4, 7.88, 0),
  entrance: new T.Vector3(4, 3, 0),
  restRoute: [
    new T.Vector3(-3, 8.6, 0),
    new T.Vector3(-4.5, 8.6, 0),
    new T.Vector3(-6.4, 8.6, 0),
    new T.Vector3(-7.4, 7.88, 0),
  ],
  exitRoute: [new T.Vector3(-6.4, 8.6, 0), new T.Vector3(-4.5, 8.6, 0), new T.Vector3(-3, 8.6, 0)],
};
export function createHabitat(scene, { railway = false } = {}) {
  const group = new T.Group();
  group.name = 'VineCity';
  scene.add(group);
  const roof = new T.Group();
  roof.name = 'SubwayRoof';
  group.add(roof);
  let seed = 2027;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const concrete = new T.MeshStandardMaterial({ color: 0x67706a, roughness: 0.96 }),
    dark = new T.MeshStandardMaterial({ color: 0x313f40, roughness: 0.8 }),
    moss = new T.MeshStandardMaterial({ color: 0x425d37, roughness: 1 }),
    glass = new T.MeshStandardMaterial({ color: 0x344d54, roughness: 0.48, metalness: 0.25 }),
    rust = new T.MeshStandardMaterial({ color: 0x745744, roughness: 0.94 });
  function box(parent, size, pos, mat = concrete) {
    const m = new T.Mesh(new T.BoxGeometry(...size), mat);
    m.position.set(...pos);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function curve(parent, points, r, mat) {
    const m = new T.Mesh(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
        30,
        r,
        5,
        false,
      ),
      mat,
    );
    parent.add(m);
    return m;
  }
  let water,
    waterGeo,
    waterNetwork = null;
  if (railway) {
    const built = createRailwayWater(group, roof, { concrete, dark, moss, rust });
    water = built.water;
    waterGeo = built.waterGeo;
    waterNetwork = built.network;
  } else {
    // Ground surrounds an actual access breach; the river is contained below it.
    box(group, [80, 0.8, 90], [-40, 1.25, 0]);
    box(group, [80, 0.8, 90], [48.5, 1.25, 0]);
    for (const z of [-14.5, 14.5]) box(roof, [8.5, 0.65, 23], [4.25, 1.32, z]);
    box(roof, [2, 0.65, 6], [1, 1.32, 0]);
    box(roof, [2.5, 0.65, 6], [7.25, 1.32, 0]);
    box(group, [9, 0.6, 54], [4.25, -3.65, 0], dark);
    box(group, [0.5, 5, 54], [-0.25, -1, 0]);
    box(group, [0.5, 5, 54], [8.75, -1, 0]);
    for (const z of [-27, 27]) box(group, [9, 5, 0.5], [4.25, -1, z], dark);
    for (let z = -24; z <= 24; z += 6) {
      box(group, [0.3, 4.8, 0.45], [0.1, -1, z], dark);
      box(group, [0.3, 4.8, 0.45], [8.35, -1, z], dark);
      box(roof, [8.5, 0.3, 0.4], [4.25, 0.9, z], dark);
    }
    for (const x of [0.6, 7.9])
      curve(
        group,
        [
          [x, -2.5, -26],
          [x, -2.5, -9],
          [x, -2.5, 9],
          [x, -2.5, 26],
        ],
        0.09,
        rust,
      );
    waterGeo = new T.PlaneGeometry(8.4, 53, 24, 95);
    waterGeo.rotateX(-Math.PI / 2);
    waterGeo.translate(4.25, 0, 0);
    water = new T.Mesh(
      waterGeo,
      new T.MeshPhysicalMaterial({
        color: 0x245b57,
        transparent: true,
        opacity: 0.61,
        roughness: 0.22,
        metalness: 0.28,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    water.renderOrder = 2;
    group.add(water);
  }
  // Wet wall bands and small groundwater seepage streams.
  const seepMat = new T.MeshBasicMaterial({ color: 0x77ada4, transparent: true, opacity: 0.4 });
  const drips = [];
  if (!railway)
    for (let i = 0; i < 18; i++) {
      const side = i % 2 ? 8.44 : 0.04,
        z = -24 + random() * 48;
      box(group, [0.025, 1.7, 0.22 + random() * 0.45], [side, 0.2, z], moss);
      const drop = new T.Mesh(new T.SphereGeometry(0.025, 6, 5), seepMat);
      drop.position.set(side, 0.6, z);
      drop.scale.y = 3;
      group.add(drop);
      drips.push({ drop, phase: random() * 10 });
      curve(
        group,
        [
          [side, 1, z],
          [side, 0.45, z + 0.025],
          [side, 0.03, z + 0.04],
        ],
        0.01,
        seepMat,
      );
    }
  const foliage = new T.Group();
  group.add(foliage);
  const leafGeo = new T.SphereGeometry(1, 6, 4),
    leaves = new T.InstancedMesh(
      leafGeo,
      new T.MeshStandardMaterial({ color: 0x42633a, roughness: 0.95 }),
      42000,
    );
  leaves.castShadow = true;
  foliage.add(leaves);
  let leafCount = 0;
  const dummy = new T.Object3D();
  function vine(x, z, height, width, face) {
    const points = [];
    for (let k = 0; k <= 12; k++) {
      const y = 1.7 + (k / 12) * height;
      points.push([x + Math.sin(k * 0.8 + z) * 0.38, y, z + Math.cos(k * 0.53 + x) * 0.25]);
    }
    curve(foliage, points, 0.035, moss);
    for (let j = 0; j < 220; j++) {
      if (leafCount >= leaves.count) break;
      const f = random(),
        y = 1.7 + f * height;
      dummy.position.set(
        x + Math.sin(f * 12 * 0.8 + z) * 0.38 + (random() - 0.5) * width * 2,
        y,
        z + Math.cos(f * 12 * 0.53 + x) * 0.25 + (random() - 0.5) * 0.65,
      );
      dummy.scale.set(0.2 + random() * 0.14, 0.032, 0.14 + random() * 0.15);
      dummy.rotation.set(random() * 2, random() * 6, face + random());
      dummy.updateMatrix();
      leaves.setMatrixAt(leafCount++, dummy.matrix);
    }
  }
  const buildingBounds = [],
    buildingSpecs = [];
  for (const side of [-1, 1])
    for (let j = 0; j < 6; j++) {
      const height = 16 + random() * 27,
        width = 6 + random() * 4,
        depth = 7 + random() * 3,
        x = side < 0 ? -11.5 : 17,
        z = (j - 2.5) * 14;
      buildingSpecs.push({ side, j, height, width, depth, x, z });
      buildingBounds.push({
        minX: x - width / 2,
        maxX: x + width / 2,
        minZ: z - depth / 2,
        maxZ: z + depth / 2,
        top: 1.65 + Math.floor(height / 3) * 3,
      });
      for (let v = 0; v < 6; v++) {
        const front = side < 0 ? x + width / 2 + 0.12 : x - width / 2 - 0.12;
        vine(front, z - depth / 2 + (v / 5) * depth, height * (0.65 + random() * 0.4), 0.7, 0);
      }
      for (let v = 0; v < 3; v++)
        vine(x - width / 2 + (v / 2) * width, z + depth / 2 + 0.12, height, 0.8, 1);
    }
  buildingSpecs.push({ side: -1, height: 21, width: 4.4, depth: 3.6, x: -7.2, z: 0 });
  const apartments = createCityRooms(
    group,
    buildingSpecs,
    { wall: concrete, floor: dark, moss },
    (p, a) => {
      if (leafCount >= leaves.count) return;
      dummy.position.copy(p);
      dummy.scale.set(0.16, 0.035, 0.1);
      dummy.rotation.set(0.4, a, 0.2);
      dummy.updateMatrix();
      leaves.setMatrixAt(leafCount++, dummy.matrix);
    },
  );
  CITY.roosts = apartments.roosts;
  const room = apartments.group;
  room.name = 'IndoorRestRoom';
  for (let i = 0; i < 45; i++) {
    const rubble = new T.Mesh(
      new T.DodecahedronGeometry(0.12 + random() * 0.32),
      i % 3 ? concrete : moss,
    );
    rubble.position.set(i % 2 ? -1 - random() * 3 : 9.5 + random() * 3, 1.9, (random() - 0.5) * 50);
    rubble.rotation.set(random(), random(), random());
    group.add(rubble);
  }
  leaves.count = leafCount;
  leaves.instanceMatrix.needsUpdate = true;
  const tunnelLights = new T.Group();
  group.add(tunnelLights);
  for (const z of [-18, -8, 8, 18]) {
    const light = new T.PointLight(0x779b80, 9, 12, 2);
    light.position.set(4.25, 0.6, z);
    tunnelLights.add(light);
  }
  const shaftLight = new T.PointLight(0xb9d6c6, 18, 17, 2);
  shaftLight.position.set(4, 1, 0);
  group.add(shaftLight);
  function update(t, focus) {
    if (railway && focus) {
      const nearest = [...waterNetwork.stations].sort(
        (a, b) =>
          (a.x - focus.x) ** 2 +
          (a.z - focus.z) ** 2 -
          ((b.x - focus.x) ** 2 + (b.z - focus.z) ** 2),
      );
      [...tunnelLights.children, shaftLight].forEach((light, i) => {
        const station = nearest[i];
        light.position.set(station.x, 0.6, station.z);
      });
    }
    const pos = waterGeo.attributes.position;
    for (let i = 0; i < pos.count; i++)
      pos.setY(
        i,
        Math.sin(pos.getZ(i) * 1.1 - t * 0.9) * 0.018 +
          Math.cos(pos.getX(i) * 1.8 + t * 0.7) * 0.012,
      );
    pos.needsUpdate = true;
    waterGeo.computeVertexNormals();
    for (const d of drips) d.drop.position.y = 0.9 - ((t * 1.3 + d.phase) % 1) * 0.9;
  }
  return {
    group,
    roof,
    water,
    waterGeo,
    waterNetwork,
    room,
    leaves,
    roosts: apartments.roosts,
    apartments: apartments.group,
    buildingBounds,
    update,
    leafCount,
  };
}
