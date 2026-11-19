import * as T from 'three';
import { WATER_NETWORK, waterRectangles, isStationOpening } from './water-network.js';

export function createRailwayWater(group, roof, materials) {
  const network = WATER_NETWORK,
    rectangles = waterRectangles(network),
    { concrete, dark, rust, moss } = materials;
  const positions = { ground: [], roof: [], walls: [], floor: [], water: [] };
  function quad(out, a, b, c, d) {
    out.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  function horizontal(out, x0, x1, z0, z1, y, up = true) {
    const points = [
      [x0, y, z0],
      [x0, y, z1],
      [x1, y, z1],
      [x1, y, z0],
    ];
    if (!up) points.reverse();
    quad(out, ...points);
  }
  const xs = [-80, 88.5],
    zs = [-45, 45];
  for (const r of rectangles) {
    xs.push(r.minX, r.maxX);
    zs.push(r.minZ, r.maxZ);
  }
  for (const p of network.portals) {
    xs.push(p.x - p.halfX, p.x + p.halfX);
    zs.push(p.z - p.halfZ, p.z + p.halfZ);
  }
  const axis = (v) => [...new Set(v.map((n) => +n.toFixed(4)))].sort((a, b) => a - b),
    xx = axis(xs),
    zz = axis(zs),
    nx = xx.length - 1,
    nz = zz.length - 1;
  const wet = new Uint8Array(nx * nz);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const x = (xx[i] + xx[i + 1]) / 2,
        z = (zz[j] + zz[j + 1]) / 2;
      wet[i * nz + j] = rectangles.some((r) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ)
        ? 1
        : 0;
    }
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const x0 = xx[i],
        x1 = xx[i + 1],
        z0 = zz[j],
        z1 = zz[j + 1],
        inside = wet[i * nz + j],
        opening = isStationOpening((x0 + x1) / 2, (z0 + z1) / 2, network);
      if (!inside) {
        horizontal(positions.ground, x0, x1, z0, z1, 1.65);
        continue;
      }
      horizontal(positions.water, x0, x1, z0, z1, 0);
      horizontal(positions.floor, x0, x1, z0, z1, -4.1);
      if (!opening) {
        horizontal(positions.roof, x0, x1, z0, z1, 1.65);
        horizontal(positions.roof, x0, x1, z0, z1, 0.95, false);
      }
      const wall = (a, b) =>
        quad(
          positions.walls,
          [a[0], -4.1, a[1]],
          [b[0], -4.1, b[1]],
          [b[0], 0.95, b[1]],
          [a[0], 0.95, a[1]],
        );
      if (i === 0 || !wet[(i - 1) * nz + j]) wall([x0, z0], [x0, z1]);
      if (i === nx - 1 || !wet[(i + 1) * nz + j]) wall([x1, z1], [x1, z0]);
      if (j === 0 || !wet[i * nz + j - 1]) wall([x1, z0], [x0, z0]);
      if (j === nz - 1 || !wet[i * nz + j + 1]) wall([x0, z1], [x1, z1]);
    }
  function surface(name, parent, mat) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions[name], 3));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const mesh = new T.Mesh(geometry, mat);
    mesh.name = 'Railway-' + name;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const double = concrete.clone();
  double.side = T.DoubleSide;
  surface('ground', group, concrete);
  surface('roof', roof, double);
  surface('walls', group, double);
  surface('floor', group, dark);
  const water = surface(
    'water',
    group,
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
  const boxes = [];
  function box(size, pos, material = concrete, parent = group) {
    boxes.push({ size, pos, material, parent });
  }
  for (const p of network.portals) {
    // Open shafts have a concrete lip, an unobstructed swimming lane and stairs along one edge.
    for (const side of [-1, 1])
      box(
        [0.16, 0.7, p.halfZ * 2 + 0.2],
        [p.x + side * (p.halfX + 0.08), 1.3, p.z],
        concrete,
        roof,
      );
    for (let k = 0; k < 8; k++)
      box(
        [0.52, 0.2, 0.48],
        [p.x + p.halfX - 0.32, 1.65 - k * 0.32, p.z - 1.9 + k * 0.48],
        concrete,
      );
    for (const dz of [-p.halfZ, p.halfZ])
      box([p.halfX * 2 + 0.32, 0.7, 0.16], [p.x, 1.3, p.z + dz], concrete, roof);
    box([0.09, 1.8, 0.09], [p.x - p.halfX - 0.3, 2.55, p.z - p.halfZ], rust);
  }
  const railBoxes = [],
    sleepers = [];
  for (const edge of network.edges) {
    const a = network.nodes[edge.a],
      b = network.nodes[edge.b],
      dx = b.x - a.x,
      dz = b.z - a.z,
      length = Math.hypot(dx, dz),
      vertical = Math.abs(dz) > 0;
    for (const side of [-1, 1])
      railBoxes.push({
        size: vertical ? [0.07, 0.12, length] : [length, 0.12, 0.07],
        pos: [
          (a.x + b.x) / 2 + (vertical ? side * 0.75 : 0),
          -3.96,
          (a.z + b.z) / 2 + (vertical ? 0 : side * 0.75),
        ],
      });
    for (let d = 0.6; d < length; d += 1.8)
      sleepers.push({
        size: vertical ? [2.2, 0.1, 0.2] : [0.2, 0.1, 2.2],
        pos: [a.x + (dx * d) / length, -4.02, a.z + (dz * d) / length],
      });
  }
  for (const s of network.stations) {
    for (const side of [-1, 1]) {
      box([11, 0.65, 1.0], [s.x, -0.75, s.z + side * 6], concrete);
      for (const dx of [-5, 5])
        box([0.28, 4.7, 0.28], [s.x + dx, -1.4, s.z + side * 5.9], concrete);
    }
    const glow = new T.MeshBasicMaterial({ color: s.id % 2 ? 0x82b3aa : 0xa8c1a0 });
    box([3, 0.08, 0.08], [s.x, 0.65, s.z + 5.4], glow);
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#243b3d';
      ctx.fillRect(0, 0, 256, 64);
      ctx.fillStyle = '#d5e8dc';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${String(s.id + 1).padStart(2, '0')} ${s.name}`, 128, 43);
      const sign = new T.Mesh(
        new T.PlaneGeometry(2.8, 0.7),
        new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), side: T.DoubleSide }),
      );
      sign.position.set(s.x, 3.2, s.z);
      group.add(sign);
    }
  }
  // Batch repeated architecture instead of adding hundreds of individual draw calls.
  function batch(items, material, parent = group) {
    if (!items.length) return;
    const mesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), material, items.length),
      dummy = new T.Object3D();
    items.forEach((b, i) => {
      dummy.position.set(...b.pos);
      dummy.scale.set(...b.size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  for (const material of new Set(boxes.map((b) => b.material)))
    for (const parent of [group, roof])
      batch(
        boxes.filter((b) => b.material === material && b.parent === parent),
        material,
        parent,
      );
  batch(railBoxes, rust);
  batch(sleepers, dark);
  return { water, waterGeo: water.geometry, network };
}
