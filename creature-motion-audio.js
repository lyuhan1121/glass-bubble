import { individualMotion } from './individual-motion.js';
import { juvenileDevelopment } from './juvenile-development.js';

const STRIDE = 32;
const RANGE = 19;
const EAR_RANGE = 16;
const EVAPORATION_RANGE = 13;
const SAMPLE_SECONDS = 0.12;
const MAX_STARTS = 3;

export class CreatureMotionAudio {
  previous = new Map();
  lastTime = null;

  reset() {
    this.previous.clear();
    this.lastTime = null;
  }

  update(actors, time, camera, play) {
    const elapsed = this.lastTime === null ? Infinity : time - this.lastTime;
    if (elapsed >= 0 && elapsed < SAMPLE_SECONDS) return;
    if (elapsed < 0 || elapsed > 0.8) this.reset();
    this.lastTime = time;
    const current = new Map();
    const events = [];
    for (let i = 0; i < actors.length; i += STRIDE) {
      if (actors[i + 17] !== 0 || actors[i + 13] > 0.25) continue;
      const id = actors[i];
      const x = actors[i + 1];
      const y = actors[i + 2];
      const z = actors[i + 3];
      const distance = Math.hypot(x - camera.x, y - camera.y, z - camera.z);
      if (distance >= RANGE) continue;
      const previous = this.previous.get(id);
      const motion = previous?.motion ?? individualMotion(id);
      const isInflated = actors[i + 11] === 2 && actors[i + 12] >= 0.08;
      const isSubmerged = y < 0;
      current.set(id, { x, y, z, motion, isInflated, isSubmerged });
      const add = (type, strength = (1 - distance / RANGE) ** 2) =>
        events.push({
          type,
          id,
          distance,
          strength,
          rate: motion.rate,
        });
      if (previous && !previous.isInflated && isInflated) add('inflate');
      if (!previous) continue;

      const localTime = time * motion.rate + motion.phase;
      const previousLocalTime = localTime - elapsed * motion.rate;
      const crossesBeat = (frequency, offset) =>
        Math.floor(localTime * frequency + offset) !==
        Math.floor(previousLocalTime * frequency + offset);
      if (distance < EVAPORATION_RANGE && isSubmerged) {
        const strength = 1 - distance / EVAPORATION_RANGE;
        if (!previous.isSubmerged) add('warm', strength);
        else if (crossesBeat(0.58, 0.21)) add('evaporate', strength);
      }
      const growth = juvenileDevelopment(actors[i + 25]);
      // The rendered ear tilt follows sin(localTime), crossing the middle every half cycle.
      if (distance < EAR_RANGE && growth.head > 0.15 && crossesBeat(1 / Math.PI, 0))
        add('jelly', growth.head * (1 - distance / EAR_RANGE));
      if (
        actors[i + 10] > 1 ||
        Math.hypot(x - previous.x, y - previous.y, z - previous.z) < 0.15 * elapsed
      )
        continue;
      if (crossesBeat(0.94, 0)) add('flow');
      if (crossesBeat(1.5 / Math.PI, 0.5) && growth.tail > 0.15) add('bamboo');
      if (actors[i + 10] === 1 && y < -0.35 && previous.y < -0.35 && crossesBeat(0.68, 0.37))
        add('boil');
    }
    this.previous = current;
    events.sort(
      (a, b) =>
        Number(b.type === 'inflate') - Number(a.type === 'inflate') ||
        Number(a.type === 'evaporate') - Number(b.type === 'evaporate') ||
        a.distance - b.distance,
    );
    let started = 0;
    for (const event of events) {
      if (!play(event.type, event.strength, event.rate, event.id)) continue;
      if (++started >= MAX_STARTS) break;
    }
  }
}
