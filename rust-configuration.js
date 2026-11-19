import { flowerSwayTraits } from './flower-sway.js';
export function rustConfiguration(ecology, city) {
  ecology.group.updateWorldMatrix(true, true);
  const flowers = [];
  for (const f of ecology.flowers) {
    const s = flowerSwayTraits(f),
      p = f.plant.position;
    flowers.push(
      p.x,
      p.y,
      p.z,
      f.height,
      f.size ?? 1,
      f.phase ?? 0,
      s.seed,
      s.rate,
      s.amplitude,
      s.delay,
    );
  }
  const leaves = [],
    leafObjects = [];
  ecology.trees.forEach((tree, index) =>
    tree.leaves.forEach((l) => {
      const p = l.mesh.getWorldPosition(l.mesh.position.clone());
      leaves.push(p.x, p.y, p.z, index);
      leafObjects.push(l.mesh);
    }),
  );
  const foods = [];
  for (const f of ecology.foods) {
    const p = f.origin;
    foods.push(p.x, p.y, p.z, f.nutrition);
  }
  const insects = [];
  for (const b of ecology.insects) {
    const p = b.fly.position;
    insects.push(
      p.x,
      p.y,
      p.z,
      Math.max(0, ecology.flowers.indexOf(b.flower)),
      b.roaming ? 1 : 0,
      b.phase ?? b.timer ?? 0,
    );
  }
  const slots = [];
  city.roosts.forEach((room, index) =>
    room.slots.forEach((p) => {
      const row = new Float32Array(56);
      row.set([
        p.x,
        p.y,
        p.z,
        room.face,
        Math.min(8, room.restRoute.length),
        Math.min(8, room.exitRoute.length),
        index,
        0,
      ]);
      const rest = room.restRoute.slice(0, 8).map((p) => p.clone());
      rest[rest.length - 1] = p;
      rest.forEach((p, i) => row.set([p.x, p.y, p.z], 8 + i * 3));
      room.exitRoute.slice(0, 8).forEach((p, i) => row.set([p.x, p.y, p.z], 32 + i * 3));
      slots.push(...row);
    }),
  );
  const buildings = [];
  for (const b of city.buildingBounds) buildings.push(b.minX, 1.65, b.minZ, b.maxX, b.top, b.maxZ);
  // The central resting apartment is separate from the two rows of towers.
  buildings.push(-9.4, 1.65, -1.8, -5, 22.65, 1.8);
  return {
    leafObjects,
    configuration: [
      { kind: 1, data: Float32Array.from(flowers), stride: 10 },
      { kind: 2, data: Float32Array.from(leaves), stride: 4 },
      { kind: 3, data: Float32Array.from(foods), stride: 4 },
      { kind: 4, data: Float32Array.from(insects), stride: 6 },
      { kind: 5, data: Float32Array.from(slots), stride: 56 },
      { kind: 6, data: Float32Array.from(buildings), stride: 6 },
      ...(city.waterNetwork
        ? [
            {
              kind: 7,
              data: Float32Array.from(city.waterNetwork.nodes.flatMap((n) => [n.x, n.y, n.z])),
              stride: 3,
            },
            {
              kind: 8,
              data: Float32Array.from(
                city.waterNetwork.edges.flatMap((e) => [e.a, e.b, e.halfWidth]),
              ),
              stride: 3,
            },
            {
              kind: 9,
              data: Float32Array.from(
                city.waterNetwork.stations.flatMap((s) => [s.x, 0, s.z, s.node, s.halfX, s.halfZ]),
              ),
              stride: 6,
            },
            {
              kind: 10,
              data: Float32Array.from(
                city.waterNetwork.portals.flatMap((p) => [
                  p.x,
                  0,
                  p.z,
                  p.station,
                  p.halfX,
                  p.halfZ,
                ]),
              ),
              stride: 6,
            },
          ]
        : []),
    ],
  };
}
