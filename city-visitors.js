import * as T from 'three';
import { EncounterScan } from './encounter-scan.js';
import { createVisitorModel, species } from './visitor-models.js';

const ORBIT_CLEARANCE = 1.3;
const MIST_REACH = 1.25;

function modelRadius(model) {
  const point = new T.Vector3();
  let radiusSquared = 0;
  model.updateMatrixWorld(true);
  model.traverse((part) => {
    const vertices = part.geometry?.getAttribute('position');
    if (!vertices) return;
    for (let i = 0; i < vertices.count; i++) {
      point.fromBufferAttribute(vertices, i).applyMatrix4(part.matrixWorld);
      radiusSquared = Math.max(radiusSquared, point.lengthSq());
    }
  });
  return Math.sqrt(radiusSquared);
}

const moods = [
  { name: '平靜', pace: 0.8, bob: 0.13 },
  { name: '喜悅', pace: 1.65, bob: 0.32 },
  { name: '好奇', pace: 1.35, bob: 0.21 },
  { name: '害羞', pace: 1.25, bob: 0.11 },
  { name: '不安', pace: 1.9, bob: 0.24 },
  { name: '警戒', pace: 1.55, bob: 0.08 },
];

export class CityVisitors {
  constructor(
    scene,
    buildings,
    { random = Math.random, minimumHeight = 5, onMist, onChange, onTarget, onProgress },
  ) {
    this.scene = scene;
    this.buildings = buildings;
    this.random = random;
    this.minimumHeight = minimumHeight;
    this.onMist = onMist;
    this.onChange = onChange;
    this.onTarget = onTarget;
    this.onProgress = onProgress;
    this.models = new Map();
    this.candidate = new T.Vector3();
    this.creature = new T.Vector3();
    this.motion = new T.Vector3();
    this.ringPoint = new T.Vector3();
    this.reset();
  }

  reset() {
    if (this.current) {
      this.current.model.visible = false;
      this.onTarget(null);
    }
    this.current = null;
    this.lastTime = null;
    this.nextArrival = 8;
    this.scan?.cancel();
    this.onChange(null);
  }

  isClear(position, radius) {
    return (
      position.y - radius > 0.7 &&
      Math.abs(position.x) + radius < 24 &&
      Math.abs(position.z) + radius < 41 &&
      this.buildings.every(
        ({ minX, maxX, minZ, maxZ, top }) =>
          position.y - radius > top ||
          position.x + radius < minX ||
          position.x - radius > maxX ||
          position.z + radius < minZ ||
          position.z - radius > maxZ,
      )
    );
  }

  isInspectionClear(position, radius, orbitRadius) {
    if (!this.isClear(position, radius)) return false;
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8;
      this.ringPoint.set(
        position.x + Math.cos(angle) * orbitRadius,
        position.y + 0.25,
        position.z + Math.sin(angle) * orbitRadius,
      );
      if (!this.isClear(this.ringPoint, 1.55)) return false;
    }
    return true;
  }

  findCreature(actors, position) {
    let nearest = Infinity;
    let found = false;
    for (let i = 0; i < actors.length; i += 32) {
      if (
        actors[i + 17] !== 0 ||
        actors[i + 13] > 0.25 ||
        actors[i + 10] !== 0 ||
        actors[i + 25] < 36 ||
        actors[i + 23] !== 0 ||
        actors[i + 2] < 2.8
      )
        continue;
      this.candidate.set(actors[i + 1], actors[i + 2], actors[i + 3]);
      const distance = this.candidate.distanceToSquared(position);
      if (distance >= nearest || !this.isClear(this.candidate, 0.35)) continue;
      nearest = distance;
      found = true;
      this.creature.copy(this.candidate);
    }
    return found;
  }

  arrive(time, actors, focus) {
    const random = this.random;
    const entry = species[Math.floor(random() * species.length)];
    const mood = moods[Math.floor(random() * moods.length)];
    const scale = 0.55 + random() * 1.6;
    const angle = random() * Math.PI * 2;
    let model = this.models.get(entry.kind);
    if (!model) {
      model = createVisitorModel(entry);
      model.name = 'CityVisitor';
      model.userData.radius = modelRadius(model);
      model.visible = false;
      this.scene.add(model);
      this.models.set(entry.kind, model);
    }
    const radius = Math.max(0.6, model.userData.radius * scale + 0.25 + mood.bob);
    const orbitRadius = radius + ORBIT_CLEARANCE;
    this.creature.set(3, this.minimumHeight, 0);
    this.findCreature(actors, focus);
    const origin = this.creature;
    const arrivalDistance = orbitRadius + 0.8;
    let placed = false;
    for (let i = 0; i < 9; i++) {
      const direction = angle + (i * Math.PI) / 4;
      this.candidate.set(
        i === 8 ? 3 : origin.x + Math.cos(direction) * arrivalDistance,
        Math.max(origin.y, this.minimumHeight, radius + 1.1),
        i === 8 ? 0 : origin.z + Math.sin(direction) * arrivalDistance,
      );
      if (!this.isInspectionClear(this.candidate, radius, orbitRadius)) continue;
      this.candidate.y += 0.25;
      const overlaps = actors.some((id, index) => {
        if (index % 32 !== 0 || actors[index + 17] === 3) return false;
        const dx = actors[index + 1] - this.candidate.x;
        const dy = actors[index + 2] - this.candidate.y;
        const dz = actors[index + 3] - this.candidate.z;
        return dx * dx + dy * dy + dz * dz < (radius + 0.68 * actors[index + 14]) ** 2;
      });
      this.candidate.y -= 0.25;
      if (overlaps) continue;
      this.motion.copy(this.candidate);
      placed = true;
      break;
    }
    if (!placed) {
      this.nextArrival = time + 1;
      return;
    }

    model.position.copy(this.motion);
    model.scale.setScalar(scale);
    model.rotation.y = angle;
    model.visible = true;
    this.current = {
      model,
      entry,
      mood,
      scale,
      radius,
      orbitRadius,
      angle,
      baseHeight: model.position.y,
      phase: 0,
      arrival: time,
      departure: time + 18 + random() * 9,
      nextMistTime: time,
      mistByInspector: new Map(),
      ready: false,
    };
    this.onChange(this.current);
    this.startInspection(this.current);
  }

  startInspection(visit) {
    visit.ready = false;
    visit.nextMistTime = this.lastTime ?? visit.arrival;
    visit.mistByInspector.clear();
    visit.phase = 0;
    const center = visit.model.position.clone();
    center.y += 0.25;
    Promise.resolve(this.onTarget(center, visit.orbitRadius)).then(() => {
      if (this.current === visit) visit.ready = true;
    });
  }

  requestMist() {
    if (this.current?.phase === 4) this.startInspection(this.current);
  }

  depart(time) {
    if (!this.current) return;
    this.current.model.visible = false;
    this.current = null;
    this.onTarget(null);
    this.nextArrival = time + 20 + this.random() * 22;
    this.onChange(null);
  }

  update(time, actors, focus, inspection) {
    if (this.lastTime !== null && time < this.lastTime) this.reset();
    const dt = this.lastTime === null ? 0 : Math.min(0.12, time - this.lastTime);
    this.lastTime = time;
    if (dt <= 0) return;
    this.scan?.step(dt);
    if (!this.current) {
      if (time >= this.nextArrival) this.arrive(time, actors, focus);
      return;
    }

    const visit = this.current;
    const hasInspectors = inspection?.some(
      (stage, i) => i % 3 === 0 && stage < 4 && inspection[i + 1] !== 0,
    );
    if (time >= visit.departure && (!hasInspectors || time >= visit.departure + 8)) {
      this.depart(time);
      return;
    }
    if (!visit.ready || !inspection?.length) return;
    let phase = 1;
    let complete = true;
    for (let i = 0; i < inspection.length; i += 3) {
      const stage = inspection[i];
      if (stage !== 4) complete = false;
      if (stage < 4) phase = Math.max(phase, stage);
    }
    if (complete) phase = 4;
    if (phase !== visit.phase) {
      visit.phase = phase;
      this.onProgress(visit, phase);
    }
    if (phase === 4) {
      visit.model.position.y =
        visit.baseHeight + Math.sin((time - visit.arrival) * visit.mood.pace) * visit.mood.bob;
      visit.model.rotation.y = visit.angle + Math.sin(time * visit.mood.pace) * 0.35;
      return;
    }
    for (let i = 0; i < inspection.length; i += 3) {
      const stage = inspection[i];
      const inspector = inspection[i + 1];
      if (stage !== 2 && stage !== 3) continue;
      this.sprayFromInspector(visit, actors, inspector, time, stage === 2);
    }
  }

  sprayFromInspector(visit, actors, inspector, time, approaching) {
    const nextPuff = visit.mistByInspector.get(inspector);
    if (time < (nextPuff ?? visit.nextMistTime)) return;
    for (let i = 0; i < actors.length; i += 32) {
      if (actors[i] !== inspector || actors[i + 17] !== 0 || actors[i + 13] > 0.25) continue;
      this.creature.set(actors[i + 1], actors[i + 2], actors[i + 3]);
      if (approaching) {
        const center = visit.model.position;
        const dx = this.creature.x - center.x;
        const dy = this.creature.y - center.y - 0.25;
        const dz = this.creature.z - center.z;
        const yaw = actors[i + 4];
        const facing = Math.sin(yaw) * dx + Math.cos(yaw) * dz;
        if (
          Math.hypot(dx, dy, dz) > visit.orbitRadius + MIST_REACH ||
          facing < 0.55 * Math.hypot(dx, dz)
        )
          return;
      }
      if (nextPuff === undefined) {
        visit.nextMistTime = time + 0.75;
        this.scan ??= new EncounterScan(this.scene, { prominent: true });
        this.onMist(this.creature, visit);
      }
      visit.mistByInspector.set(inspector, time + 0.22);
      this.scan.spray(visit.model, this.creature);
      break;
    }
  }
}
