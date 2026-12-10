import * as T from 'three';
import { createCreature, animateBubble } from './glass-bubble.js';
import { enableGPUWater } from './gpu-water.js';
import { RenderBatch } from './rust-environment-view.js';
import { enableCrowdWater } from './crowd-water.js';
import { individualMotion } from './individual-motion.js';
import { createEyeMotion, eyeHeight, eyeTilt, eyeWidth, prepareEyeTaper, updateEyeMotion } from './eye-expression.js';
import { juvenileDevelopment } from './juvenile-development.js';
const MOOD = [0xb9e8f0, 0xffd21c, 0xff2636, 0x297eff, 0xa9d4ed, 0xaff2ad];
const PALETTE = MOOD.map((c) => new T.Color(c)),
  NORMAL = new T.Color(0xb9e8f0);
export class RustCrowdView {
  constructor(scene, { details = 6 } = {}) {
    this.scene = scene;
    this.group = new T.Group();
    this.group.name = 'RustInstancedPopulation';
    scene.add(this.group);
    this.selectedModel = null;
    const jelly = new T.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.08,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const fins = jelly.clone();
    fins.side = T.DoubleSide;
    fins.opacity = 0.58;
    this.body = new RenderBatch(this.group, new T.SphereGeometry(1, 12, 8), jelly, 1024);
    this.eyes = new RenderBatch(
      this.group,
      new T.SphereGeometry(1, 8, 6),
      new T.MeshStandardMaterial({ color: 0xe7e3ed, roughness: 0.86 }),
      2048,
    );
    // Subdivide the existing five-point outline so waves bend the membrane
    // rather than simply rotating a rigid three-triangle sheet.
    const vertices = [
      [0, 0, -0.2],
      [0, 0, 0.2],
      [0.56, 0.025, 0.055],
      [0.25, 0.05, -0.17],
      [0.44, 0.035, -0.08],
    ];
    const positions = [];
    const subdivide = (a, b, c, depth) => {
      if (!depth) {
        positions.push(...a, ...b, ...c);
        return;
      }
      const mid = (p, q) => p.map((x, i) => (x + q[i]) / 2);
      const ab = mid(a, b),
        bc = mid(b, c),
        ca = mid(c, a);
      subdivide(a, ab, ca, depth - 1);
      subdivide(ab, b, bc, depth - 1);
      subdivide(ca, bc, c, depth - 1);
      subdivide(ab, bc, ca, depth - 1);
    };
    for (const ids of [
      [0, 1, 2],
      [0, 2, 3],
      [3, 2, 4],
    ])
      subdivide(...ids.map((i) => vertices[i]), 3);
    const wing = new T.BufferGeometry();
    wing.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    wing.computeVertexNormals();
    this.wings = new RenderBatch(this.group, wing, fins, 2048);
    this.ears = new RenderBatch(this.group, new T.SphereGeometry(1, 8, 6), jelly.clone(), 2048);
    this.tails = new RenderBatch(this.group, new T.ConeGeometry(1, 1, 5, 8), fins.clone(), 4096);
    this.waterClocks = [
      enableCrowdWater(this.body.material, 'body'),
      enableCrowdWater(this.wings.material, 'wing'),
      enableCrowdWater(this.ears.material, 'ear'),
      enableCrowdWater(this.tails.material, 'tail'),
    ];
    this.waterBatches = [this.body, this.wings, this.ears, this.tails];
    this.cores = new RenderBatch(
      this.group,
      new T.IcosahedronGeometry(1, 0),
      new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
      1024,
    );
    this.pool = Array.from({ length: details }, () => {
      const model = createCreature();
      prepareEyeTaper(model.eyes);
      enableGPUWater(model);
      scene.add(model.root);
      model.root.visible = false;
      const materials = new Map();
      for (const m of model.fadeMaterials)
        materials.set(m, { color: m.color.clone(), emissive: m.emissive?.clone() });
      const parts = new Map();
      for (const name of [
        'EyeLeft',
        'EyeRight',
        'RibbonLeft',
        'RibbonRight',
        'Feeler-1',
        'Feeler1',
        'Tendril0',
        'Tendril1',
        'Tendril2',
      ]) {
        const node = model.root.getObjectByName(name);
        parts.set(node, node.position.clone());
      }
      const scales = new Map([...parts.keys(), ...model.ears.map(ear => ear.mesh)]
        .map(node => [node, node.scale.clone()]));
      return { model, materials, parts, scales, id: 0 };
    });
    this.rootMatrix = new T.Matrix4();
    this.local = new T.Object3D();
    this.rotation = new T.Quaternion();
    this.position = new T.Vector3();
    this.scale = new T.Vector3();
    this.color = new T.Color();
    this.white = new T.Color(0xf3f5f4);
    this.euler = new T.Euler();
    this.idToOffset = new Map();
    this.frameCount = 0;
    this.eyeMotions = new Map();
    this.inspectors = new Set();
    this.eyeTarget = new T.Vector3();
    this.eyeOrientation = new T.Quaternion();
    this.neutralEyes = createEyeMotion();
    this.eyeTime = null;
  }
  part(batch, index, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, color = null) {
    const d = this.local;
    d.position.set(x, y, z);
    d.scale.set(sx, sy, sz);
    d.rotation.set(rx, ry, rz);
    d.updateMatrix();
    batch.matrix.copy(this.rootMatrix).multiply(d.matrix);
    batch.mesh.setMatrixAt(index, batch.matrix);
    batch.geometry.getAttribute('crowdMotion')?.setXY(index, this.motion.phase, this.motion.rate);
    batch.geometry
      .getAttribute('crowdEmotion')
      ?.setXYZW(
        index,
        this.emotionColor.r,
        this.emotionColor.g,
        this.emotionColor.b,
        this.emotionStrength,
      );
    if (color) batch.mesh.setColorAt(index, color);
  }
  eyeMotion(data, j, dt, visitor) {
    const id = data[j];
    let eye = this.eyeMotions.get(id);
    let curious = 0, alert = 0, x = 0, y = 0;
    if (data[j + 17] === 0 && data[j + 10] !== 2) {
      if (data[j + 11] === 2) alert = data[j + 12];
      if (visitor && this.inspectors.has(id)) {
        const target = this.eyeTarget.copy(visitor.model.position)
          .sub(this.position.fromArray(data, j + 1));
        const clearance = target.length() - visitor.radius;
        alert = Math.max(alert, 1 - T.MathUtils.smoothstep(clearance, 1.2, 2.1));
        curious = 1 - alert;
        this.euler.set(data[j + 5], data[j + 4], 0, 'YXZ');
        target.applyQuaternion(this.eyeOrientation.setFromEuler(this.euler).invert()).normalize();
        x = 0.043 * T.MathUtils.clamp(target.x, -1, 1);
        y = 0.028 * target.y - 0.008 * alert;
      }
    }
    if (!eye && !curious && !alert) return this.neutralEyes;
    if (!eye) {
      eye = createEyeMotion();
      this.eyeMotions.set(id, eye);
    }
    updateEyeMotion(eye, dt, x, y, curious, alert);
    if (!curious && !alert && Math.abs(eye.x) + Math.abs(eye.y) +
        Math.abs(eye.vx) + Math.abs(eye.vy) + eye.curious + eye.alert < 0.001) {
      this.eyeMotions.delete(id);
      return this.neutralEyes;
    }
    return eye;
  }
  update(data, camera, time, selected, { glow = false, visitor, inspection } = {}) {
    if (this.eyeTime === null || time < this.eyeTime) this.eyeMotions.clear();
    const eyeDelta = this.eyeTime === null || time < this.eyeTime ? 1 / 60 : Math.min(0.05, time - this.eyeTime);
    this.eyeTime = time;
    this.inspectors.clear();
    if (visitor && inspection) {
      for (let index = 0; index < inspection.length; index += 3) {
        const stage = inspection[index];
        const id = inspection[index + 1];
        if (id && stage >= 1 && stage < 4) this.inspectors.add(id);
      }
    }
    for (const clock of this.waterClocks) clock.value = time;
    const count = data.length / 32;
    for (const b of [this.body, this.cores]) b.ensure(count);
    for (const b of [this.eyes, this.wings, this.ears]) b.ensure(count * 2);
    this.tails.ensure(count * 3);
    for (const batch of this.waterBatches) {
      if ((batch.geometry.getAttribute('crowdMotion')?.count ?? 0) < batch.capacity) {
        const attribute = new T.InstancedBufferAttribute(new Float32Array(batch.capacity * 2), 2);
        attribute.setUsage(T.DynamicDrawUsage);
        batch.geometry.setAttribute('crowdMotion', attribute);
      }
      if ((batch.geometry.getAttribute('crowdEmotion')?.count ?? 0) < batch.capacity) {
        const attribute = new T.InstancedBufferAttribute(new Float32Array(batch.capacity * 4), 4);
        attribute.setUsage(T.DynamicDrawUsage);
        batch.geometry.setAttribute('crowdEmotion', attribute);
      }
    }
    this.idToOffset.clear();
    const candidates = [];
    for (let j = 0; j < data.length; j += 32) {
      this.idToOffset.set(data[j], j);
      const d =
        (data[j + 1] - camera.position.x) ** 2 +
        (data[j + 2] - camera.position.y) ** 2 +
        (data[j + 3] - camera.position.z) ** 2;
      if (d < 49 || (data[j] === selected && d < 400))
        candidates.push({ j, d, selected: data[j] === selected });
    }
    for (const id of this.eyeMotions.keys()) {
      if (!this.idToOffset.has(id)) this.eyeMotions.delete(id);
    }
    candidates.sort((a, b) => Number(b.selected) - Number(a.selected) || a.d - b.d);
    const detailed = new Map(candidates.slice(0, this.pool.length).map((c, i) => [data[c.j], i]));
    for (const p of this.pool) {
      p.id = 0;
      p.model.root.visible = false;
    }
    let n = 0, eyes = 0, ears = 0, wings = 0, tails = 0;
    for (let j = 0; j < data.length; j += 32) {
      const id = data[j],
        detail = detailed.get(id);
      this.motion = individualMotion(id);
      const moodIndex = data[j + 11];
      this.emotionColor = PALETTE[moodIndex] || NORMAL;
      this.emotionStrength =
        moodIndex >= 1 && moodIndex <= 3 && data[j + 17] === 0
          ? data[j + 12] * data[j + 18] * (data[j + 13] > 0.02 ? 0 : 1)
          : 0;
      const localTime = time * this.motion.rate + this.motion.phase;
      const eye = this.eyeMotion(data, j, eyeDelta, visitor);
      if (detail !== undefined) {
        const p = this.pool[detail];
        p.id = id;
        this.detail(p, data, j, time, glow, eye);
        if (id === selected) this.selectedModel = p.model;
        continue;
      }
      const life = data[j + 17],
        fade = data[j + 18],
        cloak = data[j + 13];
      if (fade <= 0.001 || cloak > 0.99) continue;
      const strength = data[j + 12],
        mood = data[j + 11],
        size = data[j + 14] * (1 - (1 - fade) * 0.35) * Math.max(0.01, 1 - cloak),
        age = data[j + 6];
      this.position.set(data[j + 1], data[j + 2], data[j + 3]);
      this.euler.set(data[j + 5], data[j + 4], 0, 'YXZ');
      this.rotation.setFromEuler(this.euler);
      this.scale.setScalar(size);
      this.rootMatrix.compose(this.position, this.rotation, this.scale);
      this.color
        .copy(NORMAL)
        .lerp(PALETTE[mood] || PALETTE[0], strength * 0.75)
        .lerp(this.white, Math.max(0, (age - 40) / 20) * 0.88);
      const angry = mood === 2 ? strength : 0,
        ix = 1 + 0.7 * angry,
        iy = 1 + 0.8 * angry,
        iz = 1 + 0.25 * angry;
      const growth = juvenileDevelopment(data[j + 25]);
      this.part(this.body, n, 0, 0, 0, 0.285 * ix, 0.25 * iy * growth.y, 0.38 * iz * growth.z, 0, 0, 0, this.color);
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? -1 : 1;
        if (growth.head > 0) this.part(
          this.eyes,
          eyes++,
          side * 0.103 * ix + eye.x * growth.head,
          0.045 * iy * growth.y + eye.y * growth.head,
          -0.322 * iz * growth.z + Math.abs(eye.x) * 0.30 * growth.head,
          0.066 * growth.head * eyeWidth(eye),
          0.079 * growth.head * eyeHeight(eye),
          0.033 * growth.head,
          0,
          0,
          eyeTilt(eye, side),
        );
        if (growth.fin > 0) this.part(
          this.wings,
          wings++,
          side * (0.285 - 0.085 * growth.fin) * ix,
          0.005,
          0,
          side * growth.fin,
          growth.fin,
          growth.fin,
          0,
          -side * (data[j + 10] === 1 ? 0.5 : data[j + 10] === 2 ? 1.1 : 0),
          side * (0.035 + Math.sin(localTime * 0.57) * 0.08),
          this.color,
        );
        if (growth.head > 0) this.part(
          this.ears,
          ears++,
          side * 0.115 * ix,
          0.25 * iy * growth.y,
          -0.04 * growth.z,
          0.04 * growth.head,
          0.08 * growth.head,
          0.035 * growth.head,
          0,
          0,
          side * 0.1 * Math.sin(localTime),
          this.color,
        );
      }
      for (let i = 0; i < 3 && growth.tail > 0; i++)
        this.part(
          this.tails,
          tails++,
          (i - 1) * 0.095,
          -0.08 * growth.y,
          (0.38 + 0.02 * growth.tail) * iz * growth.z,
          0.012 * growth.tail,
          0.3 * growth.tail,
          0.012 * growth.tail,
          Math.PI / 2,
          0,
          (i - 1) * 0.1,
          this.color,
        );
      this.color.set(mood > 0 ? MOOD[mood] : data[j + 2] < 0 || glow ? 0x8dffe5 : 0x8df5e3);
      this.part(this.cores, n, 0, 0.012, 0, 0.055, 0.055, 0.055, 0, localTime * 0.4, 0, this.color);
      n++;
    }
    this.body.finish(n);
    this.cores.finish(n);
    this.eyes.finish(eyes);
    this.wings.finish(wings);
    this.ears.finish(ears);
    this.tails.finish(tails);
    for (const batch of this.waterBatches) {
      batch.geometry.getAttribute('crowdMotion').needsUpdate = true;
      batch.geometry.getAttribute('crowdEmotion').needsUpdate = true;
    }
    this.frameCount++;
    return { population: count, instanced: n, detailed: detailed.size, drawCalls: 6 };
  }
  detail(pool, data, j, time, glow, eye = this.neutralEyes) {
    const individual = individualMotion(data[j]);
    time = time * individual.rate + individual.phase;
    const m = pool.model;
    for (const [mat, base] of pool.materials) {
      mat.color.copy(base.color);
      if (base.emissive) mat.emissive.copy(base.emissive);
    }
    for (const [node, position] of pool.parts) {
      node.position.copy(position);
      node.visible = true;
    }
    // Ear growth scales child meshes, while their placement uses Feeler parents.
    // Restore both before applying this frame's development stage.
    for (const [node, scale] of pool.scales) node.scale.copy(scale);
    const position = new T.Vector3(data[j + 1], data[j + 2], data[j + 3]),
      rotation = new T.Quaternion().setFromEuler(new T.Euler(data[j + 5], data[j + 4], 0, 'YXZ'));
    const state = ['fly', 'dive', 'rest', 'model'][data[j + 10]] || 'fly';
    m.cloak = data[j + 13];
    animateBubble(m, { position, rotation, time, beat: time * 8, turn: 0 }, 0, state, {
      glow,
      deform: true,
    });
    const growth = juvenileDevelopment(data[j + 25]);
    const shape = new T.Vector3(1, growth.y, growth.z);
    m.body.scale.multiply(shape);
    for (const node of pool.parts.keys()) node.position.multiply(shape);
    const develop = (nodes, amount) => {
      for (const node of nodes) {
        node.visible = amount > 0;
        node.scale.multiplyScalar(amount);
      }
    };
    const earSwing = 0.1 * Math.sin(time);
    for (const { mesh, side } of m.ears) mesh.parent.rotation.z = side * earSwing;
    develop([...m.eyes, ...m.ears.map(ear => ear.mesh)], growth.head);
    m.eyes.forEach((node, index) => {
      node.position.x += eye.x * growth.head;
      node.position.y += eye.y * growth.head;
      node.position.z += Math.abs(eye.x) * 0.30 * growth.head;
      node.scale.x *= eyeWidth(eye);
      node.scale.y *= eyeHeight(eye);
      node.rotation.z = eyeTilt(eye, index === 0 ? -1 : 1);
      node.children[0].morphTargetInfluences[0] = eye.alert;
    });
    develop(m.tendrils, growth.tail);
    develop(m.wings, growth.fin);
    for (const node of m.wings) {
      const base = pool.parts.get(node);
      node.position.x += Math.sign(base.x) * (0.285 - Math.abs(base.x)) * (1 - growth.fin);
    }
    const mood = data[j + 11],
      strength = data[j + 12],
      color = new T.Color(MOOD[mood] || MOOD[0]),
      fade = data[j + 18],
      size = data[j + 14] * (1 - (1 - fade) * 0.35),
      visible = data[j + 13] > 0.02 ? 0 : 1;
    for (const [mat, base] of pool.materials) {
      mat.color.lerp(this.white, Math.max(0, (data[j + 6] - 40) / 20) * 0.88);
      mat.opacity = (m.baseOpacity.get(mat) ?? 1) * (1 - data[j + 13] * 0.997) * fade;
      if (mood > 0) mat.color.lerp(color, strength * 0.7);
      if (
        mood >= 1 &&
        mood <= 3 &&
        mat.emissive &&
        (mat === m.glowMaterial || m.glowSurfaces.includes(mat))
      ) {
        mat.emissive.lerp(color, strength);
        mat.emissiveIntensity = (mat === m.glowMaterial ? 5 : 0.7) * strength * visible;
      }
    }
    if (mood === 2) {
      const inflation = new T.Vector3(1 + 0.7 * strength, 1 + 0.8 * strength, 1 + 0.25 * strength);
      m.body.scale.multiply(inflation);
      for (const node of pool.parts.keys()) node.position.multiply(inflation);
    }
    if (mood >= 1 && mood <= 3) {
      m.auraLight.color.copy(color);
      m.auraLight.intensity = Math.max(m.auraLight.intensity, 2.5 * strength) * visible;
      for (const halo of m.halos) {
        halo.material.color.copy(color);
        halo.material.opacity = 0.48 * strength * visible;
      }
    } else {
      m.auraLight.color.set(0x74ffeb);
      for (const halo of m.halos) halo.material.color.set(0xffffff);
    }
    m.root.scale.setScalar(size);
    m.root.visible = fade > 0;
    m.root.position.copy(position);
    m.root.quaternion.copy(rotation);
  }
  roots() {
    return this.pool.filter((p) => p.id).map((p) => p.model.root);
  }
}
