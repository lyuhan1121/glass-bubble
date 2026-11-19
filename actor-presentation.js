// Keep timestamped poses so delayed frames follow the received path instead
// of drawing one fast straight line between the two newest snapshots.
const TAU = Math.PI * 2;
const turn = (a, b, t) => a + (((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI) * t;
function advanceFacing(state, axis, target, dt, speedLimit, accelerationLimit) {
  const error =
    axis === 0
      ? Math.atan2(Math.sin(target - state[axis]), Math.cos(target - state[axis]))
      : target - state[axis];
  const acceleration = Math.max(
    -accelerationLimit,
    Math.min(accelerationLimit, 36 * error - 12 * state[axis + 2]),
  );
  const velocity = Math.max(-speedLimit, Math.min(speedLimit, state[axis + 2] + acceleration * dt));
  state[axis] += velocity * dt;
  state[axis + 2] = velocity;
}
export class ActorPresentation {
  constructor() {
    this.queue = [];
    this.lastNow = null;
    this.time = null;
    this.positions = new Map();
    this.rotations = new Map();
    this.actors = new Float32Array(0);
  }
  push(arrays) {
    const actors = arrays[0],
      time = arrays[7][0];
    if (this.queue.length && time < this.queue.at(-1).time) {
      this.queue = [];
      this.time = null;
      this.positions.clear();
      this.rotations.clear();
    }
    const offsets = new Map();
    for (let j = 0; j < actors.length; j += 32) offsets.set(actors[j], j);
    const entry = { actors, time, offsets };
    if (this.queue.at(-1)?.time === time) this.queue[this.queue.length - 1] = entry;
    else this.queue.push(entry);
    if (this.queue.length > 120) this.queue.splice(0, this.queue.length - 120);
  }
  sample(now, paused = false, speed = 1) {
    const latest = this.queue.at(-1);
    if (!latest) return { actors: this.actors, time: 0 };
    const dt = this.lastNow === null ? 0 : Math.max(0, Math.min(0.05, (now - this.lastNow) / 1000));
    this.lastNow = now;
    const reset = this.time === null;
    if (reset || paused) this.time = latest.time;
    else {
      const backlog = Math.max(0, latest.time - this.time - 0.12 * speed);
      this.time = Math.min(
        latest.time,
        this.time + dt * speed * Math.min(1.6, 1 + (backlog * 0.5) / Math.max(0.25, speed)),
      );
    }
    while (this.queue.length > 2 && this.queue[1].time <= this.time) this.queue.shift();
    const a = this.queue[0],
      b = this.queue[1] || a;
    const alpha =
      b.time > a.time ? Math.max(0, Math.min(1, (this.time - a.time) / (b.time - a.time))) : 1;
    if (this.actors.length !== latest.actors.length)
      this.actors = new Float32Array(latest.actors.length);
    this.actors.set(latest.actors);
    const alive = new Set();
    for (let j = 0; j < this.actors.length; j += 32) {
      const id = this.actors[j];
      alive.add(id);
      const aj = a.offsets.get(id),
        bj = b.offsets.get(id);
      if (!paused && aj !== undefined && bj !== undefined) {
        this.actors[j + 11] = b.actors[bj + 11];
        for (const k of [1, 2, 3, 5, 12, 13, 14, 18, 25]) {
          const before = k === 12 && a.actors[aj + 11] !== b.actors[bj + 11] ? 0 : a.actors[aj + k];
          this.actors[j + k] = before + (b.actors[bj + k] - before) * alpha;
        }
        this.actors[j + 4] = turn(a.actors[aj + 4], b.actors[bj + 4], alpha);
      }
      const old = this.positions.get(id),
        p = [this.actors[j + 1], this.actors[j + 2], this.actors[j + 3]];
      if (old && !paused && !reset) {
        const delta = p.map((x, k) => x - old[k]),
          distance = Math.hypot(...delta),
          maximum = 6 * speed * dt;
        if (distance > maximum && distance > 0)
          for (let k = 0; k < 3; k++) p[k] = old[k] + (delta[k] * maximum) / distance;
      }
      for (let k = 0; k < 3; k++) this.actors[j + 1 + k] = p[k];
      this.positions.set(id, p);
      let rotation = this.rotations.get(id);
      if (!rotation) {
        rotation = new Float64Array(4);
        this.rotations.set(id, rotation);
        rotation[0] = this.actors[j + 4];
        rotation[1] = this.actors[j + 5];
      } else if (paused || reset) {
        rotation[0] = this.actors[j + 4];
        rotation[1] = this.actors[j + 5];
        rotation[2] = rotation[3] = 0;
      } else {
        // Facing follows actual travel, but raw steering or tiny collision
        // corrections must not flip the visible body in a single snapshot.
        advanceFacing(rotation, 0, this.actors[j + 4], dt, 3 * speed, 12 * speed * speed);
        advanceFacing(rotation, 1, this.actors[j + 5], dt, 1.5 * speed, 8 * speed * speed);
      }
      this.actors[j + 4] = rotation[0];
      this.actors[j + 5] = rotation[1];
    }
    for (const id of this.positions.keys()) if (!alive.has(id)) this.positions.delete(id);
    for (const id of this.rotations.keys()) if (!alive.has(id)) this.rotations.delete(id);
    if (paused) this.queue = [latest];
    return { actors: this.actors, time: this.time };
  }
}
