import { BufferAttribute, MathUtils } from 'three';

export function prepareEyeTaper(eyes) {
  for (const [index, eye] of eyes.entries()) {
    const surface = eye.children[0];
    const positions = surface.geometry.attributes.position;
    const narrowed = new Float32Array(positions.array.length);
    const inward = index === 0 ? 1 : -1;
    for (let vertex = 0; vertex < positions.count; vertex++) {
      const x = positions.getX(vertex);
      const weight = (inward * x + 1) * 0.5;
      narrowed.set(
        [
          x,
          positions.getY(vertex) * (1 - 0.7 * weight) - 0.32 * weight ** 2,
          positions.getZ(vertex),
        ],
        vertex * 3,
      );
    }
    surface.geometry.morphAttributes.position = [new BufferAttribute(narrowed, 3)];
    surface.updateMorphTargets();
  }
}

export function createEyeMotion() {
  return { x: 0, y: 0, vx: 0, vy: 0, curious: 0, alert: 0, stretch: 0, rebound: 0 };
}

export function updateEyeMotion(eye, dt, x, y, curious, alert) {
  const rate = alert > 0 ? 29 : 19;
  const steps = Math.max(1, Math.ceil(dt / 0.006));
  const step = dt / steps;
  for (let index = 0; index < steps; index++) {
    eye.vx += ((x - eye.x) * rate ** 2 - rate * 1.09 * eye.vx) * step;
    eye.vy += ((y - eye.y) * rate ** 2 - rate * 1.09 * eye.vy) * step;
    eye.x += eye.vx * step;
    eye.y += eye.vy * step;
  }
  const blend = 1 - Math.exp(-dt * (alert ? 18 : 8));
  eye.curious = MathUtils.lerp(eye.curious, curious, blend);
  eye.alert = MathUtils.lerp(eye.alert, alert, blend);
  eye.stretch = Math.min(0.18, Math.abs(eye.vx) * 0.51);
  eye.rebound = Math.min(0.1, Math.abs(eye.x - x) * 2.6);
}

export function eyeWidth(eye) {
  return (1 + 0.32 * eye.curious + 0.19 * eye.alert) * (1 + eye.stretch - eye.rebound);
}

export function eyeHeight(eye) {
  return (1 + 0.15 * eye.curious - 0.47 * eye.alert) * (1 - 0.52 * eye.stretch + eye.rebound);
}

export function eyeTilt(eye, side) {
  return side * (0.04 * eye.curious + 0.46 * eye.alert);
}
