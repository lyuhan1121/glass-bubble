import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { snakeOffset } from './flower-meadow.js';
export class RenderBatch {
  constructor(parent, geometry, material, capacity = 64) {
    this.parent = parent;
    this.geometry = geometry;
    this.material = material;
    this.capacity = 0;
    this.ensure(capacity);
    this.matrix = new T.Matrix4();
    this.dummy = new T.Object3D();
  }
  ensure(n) {
    if (n <= this.capacity) return;
    let size = Math.max(64, this.capacity);
    while (size < n) size *= 2;
    if (this.mesh) {
      this.parent.remove(this.mesh);
      this.mesh.dispose();
    }
    this.mesh = new T.InstancedMesh(this.geometry, this.material, size);
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.parent.add(this.mesh);
    this.capacity = size;
  }
  item(i, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, color = null) {
    const d = this.dummy;
    d.position.set(x, y, z);
    d.scale.set(sx, sy, sz);
    d.rotation.set(rx, ry, rz);
    d.updateMatrix();
    this.mesh.setMatrixAt(i, d.matrix);
    if (color) this.mesh.setColorAt(i, color);
  }
  finish(n) {
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
export class RustEnvironmentView {
  constructor(ecology, leafObjects) {
    this.ecology = ecology;
    this.leaves = leafObjects;
    this.group = new T.Group();
    this.group.name = 'RustEcologyPresentation';
    ecology.group.add(this.group);
    this.falling = new RenderBatch(
      this.group,
      new T.SphereGeometry(1, 10, 6),
      ecology.trees[0].leaves[0].mesh.material,
      64,
    );
    this.eggs = new RenderBatch(
      this.group,
      new T.SphereGeometry(1, 10, 6),
      new T.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.7,
        roughness: 0.16,
        transmission: 0.35,
        depthWrite: false,
      }),
      256,
    );
    this.balls = new RenderBatch(
      this.group,
      new T.SphereGeometry(0.12, 12, 8),
      new T.MeshPhysicalMaterial({
        color: 0xa7f5ff,
        transparent: true,
        opacity: 0.4,
        roughness: 0.1,
        clearcoat: 1,
        depthWrite: false,
      }),
      64,
    );
    this.colors = [new T.Color(0xffd387), new T.Color(0xaab9ff), new T.Color(0x82ffe0)];
    // Logical flower joints are metadata, not thousands of independently rendered scene nodes.
    for (const f of ecology.meadow.flowers) f.plant.removeFromParent();
    const metal = ecology.trees[0].leaves[0].mesh.material,
      leafSet = new Set(leafObjects),
      branches = [];
    this.leafMatrices = leafObjects.map((leaf) => leaf.matrixWorld.clone());
    for (const tree of ecology.trees) {
      tree.tree.traverse((o) => {
        if (o.isMesh && !leafSet.has(o))
          branches.push(o.geometry.clone().applyMatrix4(o.matrixWorld));
      });
      tree.tree.visible = false;
    }
    if (branches.length) {
      const geometry = mergeGeometries(branches);
      for (const g of branches) g.dispose();
      const mesh = new T.Mesh(geometry, metal);
      mesh.castShadow = true;
      this.group.add(mesh);
    }
    this.treeLeaves = new RenderBatch(this.group, leafObjects[0].geometry, metal, 512);
    this.bugBodies = new RenderBatch(
      this.group,
      ecology.insects[0].fly.children[0].geometry,
      ecology.insects[0].fly.children[0].material,
      256,
    );
    this.bugWings = new RenderBatch(
      this.group,
      ecology.insects[0].wings[0].geometry,
      ecology.insects[0].wings[0].material,
      512,
    );
    this.foodCores = new RenderBatch(
      this.group,
      ecology.foods[0].fish.children[0].geometry,
      ecology.foods[0].fish.children[0].material,
      128,
    );
    this.foodShells = new RenderBatch(
      this.group,
      ecology.foods[0].fish.children[1].geometry,
      ecology.foods[0].fish.children[1].material,
      128,
    );
    for (const b of ecology.insects) b.fly.removeFromParent();
    for (const f of ecology.foods) f.fish.removeFromParent();
    this.zeroMatrix = new T.Matrix4().makeScale(0, 0, 0);
    this.eggBounds = new T.Box3();
    this.cameraPosition = new T.Vector3();
  }
  setDetail(camera) {
    camera.getWorldPosition(this.cameraPosition);
    const distance = this.eggBounds.distanceToPoint(this.cameraPosition);
    const refracting = this.eggs.material.transmission > 0;
    const near = refracting ? distance <= 24 : distance < 18;
    if (near === refracting) return;
    this.eggs.material.transmission = near ? 0.35 : 0;
    this.eggs.material.needsUpdate = true;
  }
  update(arrays, time) {
    const e = this.ecology,
      flo = arrays[1];
    for (let i = 0; i < e.flowers.length; i++) {
      const f = e.flowers[i],
        j = i * 8;
      if (j >= flo.length) break;
      f.pos.set(flo[j], flo[j + 1], flo[j + 2]);
      f.closed = flo[j + 3];
      f.cooldown = flo[j + 4];
      if (!f.batched) {
        const p = f.stem.geometry.attributes.position,
          rest = f.stem.userData.rest;
        for (let k = 0; k < p.count; k++) {
          const u = T.MathUtils.clamp(rest[k * 3 + 1] / f.height, 0, 1),
            offset = snakeOffset(f, time, u);
          p.setXYZ(k, rest[k * 3] + offset.x, rest[k * 3 + 1], rest[k * 3 + 2] + offset.z);
        }
        p.needsUpdate = true;
        f.head.position.copy(f.pos).sub(f.plant.position);
        for (const h of f.lobes) h.rotation.x = -f.closed * 1.38;
      }
    }
    e.meadow.update(time, true);
    const bugs = arrays[2];
    let nb = 0;
    for (let i = 0; i < e.insects.length; i++) {
      const b = e.insects[i],
        j = i * 5;
      if (j >= bugs.length) break;
      b.fly.visible = bugs[j + 3] > 0;
      b.fly.position.set(bugs[j], bugs[j + 1], bugs[j + 2]);
      if (!b.fly.visible) continue;
      this.bugBodies.item(nb, bugs[j], bugs[j + 1], bugs[j + 2], 1, 1, 1.8);
      for (let w = 0; w < 2; w++)
        this.bugWings.item(
          nb * 2 + w,
          bugs[j] + (w === 0 ? -0.04 : 0.04),
          bugs[j + 1] + 0.01,
          bugs[j + 2],
          0.055,
          0.007,
          0.028,
          0,
          0,
          Math.sin(time * 65 + bugs[j + 4]) * (w === 0 ? -1 : 1) * 0.7,
        );
      nb++;
    }
    this.bugBodies.finish(nb);
    this.bugWings.finish(nb * 2);
    const foods = arrays[3];
    let nf = 0;
    for (let i = 0; i < e.foods.length; i++) {
      const f = e.foods[i],
        j = i * 5;
      if (j >= foods.length) break;
      f.fish.visible = foods[j + 3] > 0;
      f.fish.position.set(foods[j], foods[j + 1], foods[j + 2]);
      f.fish.scale.setScalar(foods[j + 4]);
      if (!f.fish.visible) continue;
      this.foodCores.item(nf, foods[j], foods[j + 1], foods[j + 2], foods[j + 4]);
      this.foodShells.item(nf, foods[j], foods[j + 1], foods[j + 2], foods[j + 4]);
      nf++;
    }
    this.foodCores.finish(nf);
    this.foodShells.finish(nf);
    const visible = arrays[9];
    for (let i = 0; i < this.leaves.length; i++)
      this.treeLeaves.mesh.setMatrixAt(i, visible[i] > 0 ? this.leafMatrices[i] : this.zeroMatrix);
    this.treeLeaves.finish(this.leaves.length);
    const fall = arrays[4];
    this.falling.ensure(fall.length / 8);
    for (let i = 0, j = 0; j < fall.length; i++, j += 8)
      this.falling.item(
        i,
        fall[j],
        fall[j + 1],
        fall[j + 2],
        0.48,
        0.03,
        0.22,
        fall[j + 3],
        0,
        fall[j + 4],
      );
    this.falling.finish(fall.length / 8);
    const eggs = arrays[5];
    this.eggs.ensure(eggs.length / 7);
    this.eggBounds.makeEmpty();
    for (let i = 0, j = 0; j < eggs.length; i++, j += 7) {
      const bounds = this.eggBounds;
      bounds.min.x = Math.min(bounds.min.x, eggs[j]);
      bounds.min.y = Math.min(bounds.min.y, eggs[j + 1]);
      bounds.min.z = Math.min(bounds.min.z, eggs[j + 2]);
      bounds.max.x = Math.max(bounds.max.x, eggs[j]);
      bounds.max.y = Math.max(bounds.max.y, eggs[j + 1]);
      bounds.max.z = Math.max(bounds.max.z, eggs[j + 2]);
      this.eggs.item(
        i,
        eggs[j],
        eggs[j + 1],
        eggs[j + 2],
        eggs[j + 3],
        eggs[j + 3],
        eggs[j + 3],
        0,
        0,
        0,
        this.colors[Math.max(0, Math.min(2, eggs[j + 5] - 1))],
      );
    }
    this.eggs.finish(eggs.length / 7);
    const games = arrays[6];
    this.balls.ensure(games.length / 5);
    for (let i = 0, j = 0; j < games.length; i++, j += 5)
      this.balls.item(i, games[j], games[j + 1], games[j + 2], games[j + 3]);
    this.balls.finish(games.length / 5);
  }
}
