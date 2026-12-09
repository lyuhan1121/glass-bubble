import * as Three from 'three';

// A single encounter scan. Dimensions are estimated from mist-ray surface hits.
export class EncounterScan {
  constructor(scene, { prominent = false } = {}) {
    this.prominent = prominent;
    this.cloud = new Three.Group();
    scene.add(this.cloud);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d');
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(208,255,246,0.65)');
    gradient.addColorStop(0.4, 'rgba(174,235,230,0.3)');
    gradient.addColorStop(1, 'rgba(174,235,230,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
    const map = new Three.CanvasTexture(canvas);
    this.puffs = Array.from({ length: 160 }, () => {
      const sprite = new Three.Sprite(
        new Three.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: !prominent }),
      );
      sprite.visible = false;
      this.cloud.add(sprite);
      return { sprite, age: 2, start: new Three.Vector3(), end: new Three.Vector3() };
    });
    this.ray = new Three.Raycaster();
    this.cancel();
  }

  cancel() {
    this.phase = 'idle';
    this.angle = 0;
    this.hitCount = 0;
    this.emittedCount = 0;
    this.elapsed = 0;
    this.sampleTime = 0;
    this.cursor = 0;
    this.measured = new Three.Box3();
    this.result = null;
    this.puffs.forEach((puff) => {
      puff.age = Infinity;
      puff.sprite.visible = false;
    });
  }

  start(target, player) {
    this.cancel();
    this.aimAt(target);
    const size = this.bounds.getSize(new Three.Vector3());
    this.radius = Math.hypot(size.x, size.z) / 2 + 1.7;
    this.startAngle = Math.atan2(player.z - this.center.z, player.x - this.center.x);
    this.entry = new Three.Vector3(
      this.center.x + Math.cos(this.startAngle) * this.radius,
      this.center.y + 0.25,
      this.center.z + Math.sin(this.startAngle) * this.radius,
    );
    this.phase = 'approach';
  }

  spray(target, player) {
    this.aimAt(target);
    this.sample(player);
  }

  aimAt(target) {
    this.target = target;
    target.updateWorldMatrix(true, true);
    this.bounds = new Three.Box3().setFromObject(target);
    this.center = this.bounds.getCenter(new Three.Vector3());
  }

  get isActive() {
    return this.phase === 'approach' || this.phase === 'orbit';
  }

  step(dt, player) {
    const lifetime = this.prominent ? 2.8 : 1.8;
    this.puffs.forEach((puff) => {
      puff.age += dt;
      puff.sprite.visible = puff.age < lifetime;
      if (!puff.sprite.visible) return;
      puff.sprite.position.lerpVectors(puff.start, puff.end, Math.min(1, puff.age / 0.7));
      puff.sprite.position.y += Math.max(0, puff.age - 0.7) * 0.18;
      puff.sprite.scale.setScalar(this.prominent ? 0.42 + puff.age * 0.88 : 0.13 + puff.age * 0.48);
      puff.sprite.material.opacity =
        Math.min(1, puff.age * 8) * (1 - puff.age / lifetime) * (this.prominent ? 0.95 : 0.6);
    });
    if (!this.isActive) return;
    if (this.phase === 'approach') {
      const delta = this.entry.clone().sub(player);
      player.addScaledVector(delta, Math.min(1, (dt * 2.2) / Math.max(delta.length(), 0.001)));
      if (player.distanceTo(this.entry) < 0.01) this.phase = 'orbit';
      return;
    }
    this.elapsed += dt;
    this.angle = Math.min(Math.PI * 2, (this.elapsed * Math.PI) / 5);
    const angle = this.startAngle + this.angle;
    player.set(
      this.center.x + Math.cos(angle) * this.radius,
      this.entry.y,
      this.center.z + Math.sin(angle) * this.radius,
    );
    this.sampleTime += dt;
    if (this.sampleTime >= 0.1) {
      this.sampleTime %= 0.1;
      this.sample(player);
    }
    if (this.angle >= Math.PI * 2) {
      this.phase = 'complete';
      if (this.hitCount) this.result = this.measured.getSize(new Three.Vector3()).toArray();
    }
  }

  sample(player) {
    this.target.updateWorldMatrix(true, true);
    const forward = this.center.clone().sub(player).setY(0).normalize();
    const mouth = player.clone().addScaledVector(forward, 0.65);
    const side = new Three.Vector3(-forward.z, 0, forward.x);
    const size = this.bounds.getSize(new Three.Vector3());
    for (let row = 0; row < 5; row++) {
      for (let column = -1; column <= 1; column++) {
        const aim = this.center
          .clone()
          .addScaledVector(side, column * Math.max(size.x, size.z) * 0.22);
        aim.y = this.bounds.min.y + (size.y * (row + 0.5)) / 5;
        this.ray.set(mouth, aim.clone().sub(mouth).normalize());
        const hit = this.ray.intersectObject(this.target, true)[0];
        if (hit) {
          this.measured.expandByPoint(hit.point);
          this.hitCount++;
        }
        // Keep the visible spray sparse; all rays still contribute to sensing.
        if (column !== 0 && !this.prominent) continue;
        const puff = this.puffs[this.cursor++ % this.puffs.length];
        puff.age = 0;
        puff.start.copy(mouth);
        puff.end.copy(hit ? hit.point : aim);
        this.emittedCount++;
      }
    }
  }

  snapshot() {
    return {
      phase: this.phase,
      angle: this.angle,
      hitCount: this.hitCount,
      emittedCount: this.emittedCount,
      result: this.result,
      visiblePuffs: this.puffs.filter((puff) => puff.sprite.visible).length,
    };
  }
}
