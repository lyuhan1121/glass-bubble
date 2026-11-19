import { foodOrigin } from './water-network.js';
import { flowerAnimation } from './flower-animation.js';
import * as T from 'three';
import { createFlowerMeadow, snakeOffset } from './flower-meadow.js';
export function createEcology(parent, { buildingBounds = [], waterNetwork = null } = {}) {
  const group = new T.Group();
  group.name = 'LivingEcology';
  parent.add(group);
  let seed = 431;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const green = new T.MeshStandardMaterial({ color: 0x44603a, roughness: 0.85 }),
    petal = new T.MeshStandardMaterial({ color: 0x9d4260, roughness: 0.65 }),
    mouth = new T.MeshStandardMaterial({ color: 0x41243a, roughness: 0.8 }),
    tooth = new T.MeshStandardMaterial({ color: 0xe8d4a3, roughness: 0.6 }),
    metal = new T.MeshStandardMaterial({ color: 0x93adb5, metalness: 0.85, roughness: 0.25 });
  const stats = { insectsEaten: 0, leavesDropped: 0, nutrients: 0 };
  function mesh(parent, geo, mat, pos = [0, 0, 0]) {
    const m = new T.Mesh(geo, mat);
    m.position.set(...pos);
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  function tube(parent, points, r, mat) {
    return mesh(
      parent,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
        16,
        r,
        7,
        false,
      ),
      mat,
    );
  }
  const flowers = [];
  for (const x of [-2.5, 10])
    for (const z of [-13, 0, 13]) {
      const plant = new T.Group();
      plant.position.set(x, 1.65, z);
      group.add(plant);
      const h = 1.2 + random() * 0.55;
      const stem = tube(
        plant,
        [
          [0, 0, 0],
          [0.12, h * 0.5, 0],
          [0, h, 0],
        ],
        0.07,
        green,
      );
      stem.userData.rest = Float32Array.from(stem.geometry.attributes.position.array);
      for (let j = 0; j < 4; j++) {
        const leaf = mesh(plant, new T.SphereGeometry(1, 16, 10), green, [
          Math.cos(j * 1.57) * 0.28,
          0.2,
          Math.sin(j * 1.57) * 0.28,
        ]);
        leaf.scale.set(0.45, 0.045, 0.16);
        leaf.rotation.y = -j * 1.57;
      }
      const head = new T.Group();
      head.position.y = h;
      plant.add(head);
      mesh(head, new T.SphereGeometry(0.21, 20, 12), mouth).scale.set(1, 0.6, 1);
      const lobes = [];
      for (let i = 0; i < 5; i++) {
        const radial = new T.Group();
        radial.rotation.y = (i * Math.PI * 2) / 5;
        head.add(radial);
        const hinge = new T.Group();
        radial.add(hinge);
        const lobe = mesh(hinge, new T.SphereGeometry(1, 20, 12), petal, [0, 0.08, 0.24]);
        lobe.scale.set(0.17, 0.055, 0.34);
        for (let k = -1; k <= 1; k++) {
          const t = mesh(hinge, new T.ConeGeometry(0.023, 0.1, 5), tooth, [k * 0.075, 0.13, 0.38]);
          t.rotation.x = 0.3;
        }
        lobes.push(hinge);
      }
      flowers.push({
        plant,
        head,
        lobes,
        stem,
        height: h,
        size: 1,
        phase: flowers.length * 1.7,
        pos: new T.Vector3(x, 1.65 + h, z),
        closed: 0,
        cooldown: 0,
        prey: null,
        stage: 'open',
      });
    }
  const meadow = createFlowerMeadow(
    group,
    { green, petal, mouth, tooth },
    flowers,
    buildingBounds,
    waterNetwork,
  );
  flowers.push(...meadow.flowers);
  const insects = [];
  const insectMat = new T.MeshStandardMaterial({ color: 0xc6a46a, roughness: 0.6 }),
    wingMat = new T.MeshStandardMaterial({
      color: 0xc6e6e2,
      transparent: true,
      opacity: 0.6,
      side: T.DoubleSide,
    });
  for (let i = 0; i < 138; i++) {
    const fly = new T.Group();
    mesh(fly, new T.SphereGeometry(0.032, 10, 7), insectMat).scale.set(1, 1, 1.8);
    const wings = [];
    for (const s of [-1, 1]) {
      const w = mesh(fly, new T.SphereGeometry(1, 10, 6), wingMat, [s * 0.04, 0.01, 0]);
      w.scale.set(0.055, 0.007, 0.028);
      wings.push(w);
    }
    group.add(fly);
    const flower = flowers[i < 18 ? i % 6 : (i * 97) % flowers.length];
    fly.position
      .copy(flower.pos)
      .add(new T.Vector3((random() - 0.5) * 2, random() * 0.9, (random() - 0.5) * 2));
    insects.push({
      fly,
      wings,
      flower,
      timer: 1 + random() * 6,
      hidden: 0,
      target: fly.position.clone(),
    });
  }
  for (let i = 0; i < 6; i++) {
    const fly = insects[0].fly.clone(true);
    fly.visible = false;
    group.add(fly);
    insects.push({
      fly,
      wings: fly.children.slice(1),
      roaming: true,
      hidden: 8 + random() * 20,
      timer: 0,
      life: 0,
      target: new T.Vector3(),
    });
  }
  const trees = [],
    falling = [],
    leafGeo = new T.SphereGeometry(1, 12, 7);
  for (const x of [-3.5, 11])
    for (const z of [-8, 9, 22]) {
      const tree = new T.Group();
      tree.position.set(x, 1.65, z);
      tree.scale.setScalar(2);
      group.add(tree);
      const h = 3.6 + random() * 1.2;
      tube(
        tree,
        [
          [0, 0, 0],
          [0.12, h * 0.5, 0.05],
          [0, h, 0],
        ],
        0.09,
        metal,
      );
      const leaves = [];
      for (let j = 0; j < 6; j++) {
        const a = (j * Math.PI * 2) / 6,
          tip = [Math.cos(a) * 1.2, h * 0.7 + random() * 0.9, Math.sin(a) * 1.2];
        tube(tree, [[0, h * 0.45, 0], [tip[0] * 0.45, h * 0.72, tip[2] * 0.45], tip], 0.04, metal);
        for (let k = 0; k < 7; k++) {
          const l = mesh(tree, leafGeo, metal, [
            tip[0] + (random() - 0.5) * 0.9,
            tip[1] + (random() - 0.5) * 0.7,
            tip[2] + (random() - 0.5) * 0.9,
          ]);
          l.scale.set(0.24, 0.015, 0.11);
          l.rotation.set(random() * 0.8, random() * 6, random());
          leaves.push({ mesh: l, regrow: 0 });
        }
      }
      trees.push({ tree, leaves, timer: 1 + random() * 5 });
    }
  const foods = [],
    coreMat = new T.MeshStandardMaterial({
      color: 0xb7fff0,
      emissive: 0x50eac9,
      emissiveIntensity: 2.5,
      roughness: 0.35,
    }),
    shellMat = new T.MeshPhysicalMaterial({
      color: 0x83bbff,
      transparent: true,
      opacity: 0.32,
      roughness: 0.2,
      depthWrite: false,
    });
  for (let i = 0; i < 100; i++) {
    const organism = new T.Group();
    const core = mesh(organism, new T.SphereGeometry(0.045, 12, 8), coreMat);
    core.castShadow = false;
    const shell = mesh(organism, new T.SphereGeometry(0.073, 14, 10), shellMat);
    shell.castShadow = false;
    group.add(organism);
    if (waterNetwork) {
      const p = foodOrigin(i, random, waterNetwork);
      organism.position.set(p.x, p.y, p.z);
    } else organism.position.set(1.6 + random() * 5.1, -0.6 - random() * 2, (random() - 0.5) * 15);
    foods.push({
      fish: organism,
      hidden: 0,
      nutrition: 3,
      kind: 'plankton',
      phase: random() * 6,
      origin: organism.position.clone(),
    });
  }
  function update(dt, t, wind = 3) {
    if (dt <= 0) return;
    for (const f of flowers) {
      if (f.batched) continue;
      const offset = snakeOffset(f, t);
      const vertices = f.stem.geometry.attributes.position,
        rest = f.stem.userData.rest;
      for (let i = 0; i < vertices.count; i++) {
        const u = T.MathUtils.clamp(rest[i * 3 + 1] / f.height, 0, 1),
          bend = snakeOffset(f, t, u);
        vertices.setXYZ(i, rest[i * 3] + bend.x, rest[i * 3 + 1], rest[i * 3 + 2] + bend.z);
      }
      vertices.needsUpdate = true;
      f.stem.geometry.computeBoundingSphere();
      f.head.position.set(offset.x, f.height, offset.z);
      f.pos.copy(f.plant.position).add(f.head.position);
    }
    meadow.update(t);
    const flowerCells = new Map();
    for (const f of flowers) {
      if (f.cooldown > 0) continue;
      const key = [Math.floor(f.pos.x / 3), Math.floor(f.pos.z / 3)].join();
      if (!flowerCells.has(key)) flowerCells.set(key, []);
      flowerCells.get(key).push(f);
    }
    function hunt(fly) {
      if (fly.hidden > 0 || fly.capturedBy || !fly.fly.visible) return;
      const p = fly.fly.position,
        cx = Math.floor(p.x / 3),
        cz = Math.floor(p.z / 3);
      let best = null,
        distance = Infinity;
      for (let x = -1; x <= 1; x++)
        for (let z = -1; z <= 1; z++)
          for (const f of flowerCells.get([cx + x, cz + z].join()) || []) {
            if (f.cooldown > 0 || f.closed > 0.15) continue;
            const d = p.distanceToSquared(f.pos),
              reach = 0.62 * (f.size || 1);
            if (d < reach * reach && d < distance) {
              best = f;
              distance = d;
            }
          }
      if (best) {
        best.cooldown = 3.3;
        best.stage = 'closing';
        best.prey = fly;
        fly.capturedBy = best;
      }
    }

    for (const f of flowers) {
      f.cooldown = Math.max(0, f.cooldown - dt);
      const age = 3.3 - f.cooldown;
      const animation = flowerAnimation(f.cooldown, t, f.phase);
      f.stage = animation.stage;
      f.closed = animation.closed;
      if (!f.batched) {
        for (const h of f.lobes) h.rotation.x = -f.closed * 1.38;
        f.head.rotation.z = Math.sin(t * 0.6 + f.pos.z) * 0.055;
      }
      if (f.prey) {
        const prey = f.prey;
        if (age < 0.65) {
          prey.fly.position.lerp(
            f.pos.clone().add(new T.Vector3(0, 0.1, 0)),
            1 - Math.exp(-dt * 8),
          );
          for (let i = 0; i < 2; i++)
            prey.wings[i].rotation.z = Math.sin(t * 85) * (i === 0 ? -1 : 1) * 0.9;
        } else {
          stats.insectsEaten++;
          prey.capturedBy = null;
          prey.hidden = 5 + random() * 8;
          prey.fly.visible = false;
          prey.fly.position
            .copy(f.pos)
            .add(new T.Vector3((random() - 0.5) * 3, 1 + random(), (random() - 0.5) * 3));
          prey.target.copy(prey.fly.position);
          prey.timer = 1 + random() * 5;
          f.prey = null;
        }
      }
    }
    for (const fly of insects) {
      if (fly.capturedBy) continue;
      if (fly.roaming) {
        fly.hidden = Math.max(0, fly.hidden - dt);
        fly.fly.visible = fly.hidden === 0;
        if (fly.hidden > 0) continue;
        if (fly.life <= 0) {
          fly.life = 8 + random() * 15;
          fly.fly.position.set(-4 + random() * 16, 2 + random() * 12, -23 + random() * 46);
          fly.timer = 0;
        }
        fly.life -= dt;
        fly.timer -= dt;
        if (fly.timer <= 0) {
          fly.target.set(-4 + random() * 16, 2 + random() * 12, -23 + random() * 46);
          fly.timer = 2 + random() * 4;
        }
        fly.fly.position.add(
          fly.target
            .clone()
            .sub(fly.fly.position)
            .clampLength(0, dt * 1.2),
        );
        for (let i = 0; i < 2; i++)
          fly.wings[i].rotation.z = Math.sin(t * 65) * (i === 0 ? -1 : 1) * 0.7;
        if (fly.life <= 0) {
          fly.hidden = 10 + random() * 25;
          fly.fly.visible = false;
        } else hunt(fly);
        continue;
      }
      fly.hidden = Math.max(0, fly.hidden - dt);
      fly.fly.visible = fly.hidden === 0;
      if (fly.hidden > 0) continue;
      fly.timer -= dt;
      if (fly.timer <= 0) {
        fly.target.copy(fly.flower.pos);
        fly.timer = 2 + random() * 6;
      }
      const step = fly.target.clone().sub(fly.fly.position);
      step.clampLength(0, 0.65 * dt);
      fly.fly.position.add(step);
      for (let i = 0; i < 2; i++)
        fly.wings[i].rotation.z = Math.sin(t * 65 + fly.timer) * (i === 0 ? -1 : 1) * 0.7;
      hunt(fly);
    }
    meadow.update(t, true);
    for (const tree of trees) {
      tree.timer -= dt;
      for (const l of tree.leaves) {
        l.regrow = Math.max(0, l.regrow - dt);
        l.mesh.visible = l.regrow === 0;
      }
      if (tree.timer <= 0) {
        const available = tree.leaves.filter((l) => l.regrow === 0);
        if (available.length) {
          const source = available[Math.floor(random() * available.length)];
          source.regrow = 14 + random() * 10;
          source.mesh.visible = false;
          let fallingLeaf = falling.find((l) => l.life <= 0);
          if (!fallingLeaf) {
            if (falling.length < 60) {
              const m = mesh(group, leafGeo, metal);
              m.scale.copy(source.mesh.scale);
              fallingLeaf = { mesh: m, life: 0, velocity: new T.Vector3(), phase: 0 };
              falling.push(fallingLeaf);
            }
          }
          if (fallingLeaf) {
            fallingLeaf.mesh.scale.copy(source.mesh.scale).multiply(tree.tree.scale);
            tree.tree.updateMatrixWorld(true);
            source.mesh.getWorldPosition(fallingLeaf.mesh.position);
            group.worldToLocal(fallingLeaf.mesh.position);
            fallingLeaf.mesh.rotation.copy(source.mesh.rotation);
            fallingLeaf.mesh.visible = true;
            fallingLeaf.life = 15;
            fallingLeaf.phase = random() * 6;
            fallingLeaf.velocity.set((random() - 0.5) * 0.25, -0.15, (random() - 0.5) * 0.2);
            stats.leavesDropped++;
          }
        }
        tree.timer = 2 + random() * 7;
      }
    }
    for (const l of falling) {
      if (l.life <= 0) continue;
      l.life -= dt;
      if (l.mesh.position.y > 1.72) {
        l.velocity.y = Math.max(-1.0, l.velocity.y - dt * 0.28);
        l.mesh.position.addScaledVector(l.velocity, dt);
        l.mesh.position.x += Math.sin(t * 2 + l.phase) * dt * 0.06 * wind;
        l.mesh.rotation.x += dt * 0.7;
        l.mesh.rotation.z += dt * 0.9;
      } else l.mesh.position.y = 1.72;
      if (l.life <= 0) l.mesh.visible = false;
    }
    for (const f of foods) {
      f.hidden = Math.max(0, f.hidden - dt);
      f.fish.visible = f.hidden === 0;
      f.fish.position.set(
        f.origin.x + Math.sin(t * 0.17 + f.phase) * 0.2,
        f.origin.y + Math.sin(t * 0.29 + f.phase) * 0.1,
        f.origin.z + Math.cos(t * 0.15 + f.phase) * 0.24,
      );
      f.growthBoost = Math.max(0, (f.growthBoost || 0) - dt * 0.001);
      f.fish.scale.setScalar((1 + Math.sin(t * 1.3 + f.phase) * 0.08) * (1 + (f.growthBoost || 0)));
    }
  }
  function reset() {
    stats.insectsEaten = 0;
    stats.leavesDropped = 0;
    for (const f of foods) {
      f.hidden = 0;
      f.fish.visible = true;
    }
    for (const f of flowers) {
      f.cooldown = 0;
      f.closed = 0;
      f.prey = null;
      f.stage = 'open';
      for (const h of f.lobes) h.rotation.x = 0;
    }
    meadow.update(0);
    for (const fly of insects) {
      fly.capturedBy = null;
      fly.hidden = fly.roaming ? 8 + random() * 20 : 0;
      fly.life = 0;
      fly.timer = 1 + random() * 6;
    }
    for (const l of falling) {
      l.life = 0;
      l.mesh.visible = false;
    }
    for (const tree of trees) {
      tree.timer = 1 + random() * 5;
      for (const l of tree.leaves) l.regrow = 0;
    }
  }
  function addNutrients(amount, position) {
    stats.nutrients += amount;
    const near = foods
      .slice()
      .sort(
        (a, b) =>
          a.fish.position.distanceToSquared(position) - b.fish.position.distanceToSquared(position),
      )
      .slice(0, 12);
    for (const f of near) {
      f.growthBoost = Math.min(0.8, (f.growthBoost || 0) + amount * 0.12);
      f.hidden = Math.max(0, f.hidden - amount * 2);
    }
  }
  return {
    group,
    foods,
    flowers,
    insects,
    trees,
    falling,
    stats,
    meadow,
    update,
    reset,
    addNutrients,
  };
}
