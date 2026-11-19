import { isStationOpening } from './water-network.js';
import * as T from 'three';
import { flowerSwayTraits, irregularFlowerOffset, FLOWER_SWAY_GLSL } from './flower-sway.js';
// Same bend on the CPU (mouth positions/sensing) and GPU (batched petals/stems).
export function snakeOffset(f, t, u = 1, target = new T.Vector3()) {
  return irregularFlowerOffset(f, t, u, target);
}
export function createFlowerMeadow(
  parent,
  materials,
  existing,
  buildings = [],
  waterNetwork = null,
) {
  let seed = 9147;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const flowers = [],
    group = new T.Group();
  group.name = 'DenseSnakeFlowerMeadow';
  parent.add(group);
  const safe = (x, z) => {
    if (waterNetwork && isStationOpening(x, z, waterNetwork, 1.2)) return false;
    if (x > -0.9 && x < 9.4) {
      const slab = x > 0.9 && x < 7.6 && Math.abs(z) > 5 && Math.abs(z) < 25;
      const passage = x > 2.7 && x < 5.3;
      if (!slab || passage) return false;
    } // Plant only on solid slabs; keep the breach and a central flight lane open.
    if (
      buildings.some(
        (b) => x > b.minX - 1.7 && x < b.maxX + 1.7 && z > b.minZ - 1.7 && z < b.maxZ + 1.7,
      )
    )
      return false;
    if (x > -11.2 && x < -3.2 && Math.abs(z) < 3.6) return false; // Central rest-room entry.
    if (existing.some((f) => Math.hypot(x - f.plant.position.x, z - f.plant.position.z) < 1.6))
      return false;
    if ([-3.5, 11].some((tx) => [-8, 9, 22].some((tz) => Math.hypot(x - tx, z - tz) < 1.5)))
      return false;
    return true;
  };
  for (let x = -77; x <= 85; x += 2.0)
    for (let z = -42; z <= 42; z += 2.0) {
      const px = x + (random() - 0.5) * 0.8,
        pz = z + (random() - 0.5) * 1.3;
      if (!safe(px, pz)) continue;
      const size = 0.55 + Math.pow(random(), 1.4) * 1.15,
        height = 1.2 + random() * 0.55;
      const plant = new T.Group();
      plant.position.set(px, 1.65, pz);
      plant.scale.setScalar(size);
      group.add(plant);
      const head = new T.Group();
      head.position.y = height;
      plant.add(head);
      const f = {
        plant,
        head,
        lobes: [],
        pos: new T.Vector3(px, 1.65 + height * size, pz),
        height,
        size,
        phase: random() * Math.PI * 2,
        closed: 0,
        cooldown: 0,
        prey: null,
        stage: 'open',
        bounds: new T.Box3(),
        batched: true,
        lastClosed: NaN,
      };
      for (let i = 0; i < 5; i++) {
        const radial = new T.Group();
        radial.rotation.y = (i * Math.PI * 2) / 5;
        head.add(radial);
        const hinge = new T.Group();
        radial.add(hinge);
        f.lobes.push(hinge);
      }
      flowers.push(f);
    }
  const time = { value: 0 },
    batches = [],
    dummy = new T.Object3D(),
    matrix = new T.Matrix4(),
    local = new T.Matrix4();
  function batch(geometry, material, perFlower, distantGeometry) {
    const count = flowers.length * perFlower,
      geo = geometry.clone(),
      root = new Float32Array(count * 4),
      phase = new Float32Array(count),
      sizes = new Float32Array(count),
      motion = new Float32Array(count * 4);
    flowers.forEach((f, i) => {
      for (let j = 0; j < perFlower; j++) {
        const k = i * perFlower + j;
        root.set([f.plant.position.x, 1.65, f.plant.position.z, f.height * f.size], k * 4);
        phase[k] = f.phase;
        sizes[k] = f.size;
        const traits = flowerSwayTraits(f);
        motion.set([traits.seed, traits.rate, traits.amplitude, traits.delay], k * 4);
      }
    });
    geo.setAttribute('flowerRoot', new T.InstancedBufferAttribute(root, 4));
    geo.setAttribute('flowerPhase', new T.InstancedBufferAttribute(phase, 1));
    geo.setAttribute('flowerSize', new T.InstancedBufferAttribute(sizes, 1));
    geo.setAttribute('flowerMotion', new T.InstancedBufferAttribute(motion, 4));
    for (const [name, attribute] of Object.entries(geo.attributes)) {
      if (attribute.isInstancedBufferAttribute) distantGeometry.setAttribute(name, attribute);
    }
    const mat = material.clone();
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.flowerTime = time;
      shader.vertexShader =
        FLOWER_SWAY_GLSL +
        '\nattribute vec4 flowerMotion;attribute vec4 flowerRoot;attribute float flowerPhase;attribute float flowerSize;uniform float flowerTime;\n' +
        shader.vertexShader;
      const project = T.ShaderChunk.project_vertex.replace(
        'mvPosition = instanceMatrix * mvPosition;',
        `mvPosition = instanceMatrix * mvPosition;
   float fu=clamp((mvPosition.y-flowerRoot.y)/flowerRoot.w,0.,1.);mvPosition.xz+=flowerSize*fu*fu*irregularFlowerSway(flowerTime,fu,flowerMotion);`,
      );
      shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', project);
    };
    mat.customProgramCacheKey = () => 'snake-flower-meadow-irregular-v2';
    const mesh = new T.InstancedMesh(geo, mat, count);
    mesh.name = 'BatchedSnakeFlowers';
    mesh.castShadow = false;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.userData.detailGeometries = { near: geo, far: distantGeometry };
    group.add(mesh);
    batches.push(mesh);
    return mesh;
  }
  const stems = batch(
    new T.CylinderGeometry(0.07, 0.09, 1, 7, 10),
    materials.green,
    1,
    new T.CylinderGeometry(0.07, 0.09, 1, 5, 3),
  );
  const leaves = batch(
    new T.SphereGeometry(1, 10, 6),
    materials.green,
    4,
    new T.SphereGeometry(1, 6, 4),
  );
  const mouths = batch(
    new T.SphereGeometry(1, 12, 8),
    materials.mouth,
    1,
    new T.SphereGeometry(1, 6, 4),
  );
  const petals = batch(
    new T.SphereGeometry(1, 14, 8),
    materials.petal,
    5,
    new T.SphereGeometry(1, 6, 4),
  );
  const teeth = batch(
    new T.ConeGeometry(0.023, 0.1, 5),
    materials.tooth,
    15,
    new T.ConeGeometry(0.023, 0.1, 3),
  );
  function set(mesh, index, f, position, scale, rotation = null) {
    dummy.position.set(...position);
    dummy.scale.set(...scale);
    dummy.rotation.set(...(rotation || [0, 0, 0]));
    dummy.updateMatrix();
    matrix.compose(f.plant.position, new T.Quaternion(), new T.Vector3(f.size, f.size, f.size));
    matrix.multiply(dummy.matrix);
    mesh.setMatrixAt(index, matrix);
  }
  const petalRoot = new T.Matrix4(),
    petalBase = new T.Matrix4(),
    petalBend = new T.Matrix4(),
    petalOffset = new T.Matrix4(),
    petalScale = new T.Vector3(),
    noRotation = new T.Quaternion(),
    petalRadials = Array.from({ length: 5 }, (_, j) =>
      new T.Matrix4().makeRotationY((j * Math.PI * 2) / 5),
    );
  function posePetals(f, index) {
    petalRoot.compose(f.plant.position, noRotation, petalScale.setScalar(f.size));
    petalRoot.multiply(petalOffset.makeTranslation(0, f.height, 0));
    for (let j = 0; j < 5; j++) {
      const hinge = f.lobes[j];
      hinge.rotation.x = -f.closed * 1.38;
      const base = petalBase
        .copy(petalRoot)
        .multiply(petalRadials[j])
        .multiply(petalBend.makeRotationX(hinge.rotation.x));
      dummy.position.set(0, 0.08, 0.24);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.17, 0.055, 0.34);
      dummy.updateMatrix();
      petals.setMatrixAt(index * 5 + j, local.copy(base).multiply(dummy.matrix));
      for (let k = -1; k <= 1; k++) {
        dummy.position.set(k * 0.075, 0.13, 0.38);
        dummy.rotation.set(0.3, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        teeth.setMatrixAt(index * 15 + j * 3 + k + 1, local.copy(base).multiply(dummy.matrix));
      }
    }
    f.lastClosed = f.closed;
  }
  flowers.forEach((f, i) => {
    set(stems, i, f, [0, f.height / 2, 0], [1, f.height, 1]);
    set(mouths, i, f, [0, f.height, 0], [0.21, 0.126, 0.21]);
    for (let j = 0; j < 4; j++)
      set(
        leaves,
        i * 4 + j,
        f,
        [Math.cos(j * 1.57) * 0.28, 0.2, Math.sin(j * 1.57) * 0.28],
        [0.45, 0.045, 0.16],
        [0, -j * 1.57, 0],
      );
    posePetals(f, i);
  });
  const offsetScratch = new T.Vector3();
  function update(t, poseOnly = false) {
    time.value = t;
    let dirty = false;
    flowers.forEach((f, i) => {
      if (!poseOnly) {
        const offset = snakeOffset(f, t, 1, offsetScratch);
        f.pos.set(
          f.plant.position.x + offset.x,
          1.65 + f.height * f.size,
          f.plant.position.z + offset.z,
        );
        f.head.position.set(offset.x / f.size, f.height, offset.z / f.size);
        const r = 0.65 * f.size;
        f.bounds.min.set(
          Math.min(f.plant.position.x - 0.45 * f.size, f.pos.x - r),
          1.65,
          Math.min(f.plant.position.z - 0.45 * f.size, f.pos.z - r),
        );
        f.bounds.max.set(
          Math.max(f.plant.position.x + 0.45 * f.size, f.pos.x + r),
          f.pos.y + 0.65 * f.size,
          Math.max(f.plant.position.z + 0.45 * f.size, f.pos.z + r),
        );
      }
      if (f.closed !== f.lastClosed) {
        posePetals(f, i);
        dirty = true;
      }
    });
    if (dirty) {
      petals.instanceMatrix.needsUpdate = true;
      teeth.instanceMatrix.needsUpdate = true;
    }
  }
  update(0);
  const cameraPosition = new T.Vector3();
  let lowDetail = false;
  function setDetail(camera) {
    camera.getWorldPosition(cameraPosition);
    group.worldToLocal(cameraPosition);
    const dx = Math.max(-78 - cameraPosition.x, 0, cameraPosition.x - 86),
      dy = Math.max(1.65 - cameraPosition.y, 0, cameraPosition.y - 5.5),
      dz = Math.max(-43 - cameraPosition.z, 0, cameraPosition.z - 43);
    const distance = Math.hypot(dx, dy, dz);
    const next = lowDetail ? distance >= 28 : distance > 35;
    if (next === lowDetail) return;
    lowDetail = next;
    for (const mesh of batches)
      mesh.geometry = mesh.userData.detailGeometries[next ? 'far' : 'near'];
  }
  return { flowers, group, batches, update, setDetail };
}
