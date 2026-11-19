// The same geometry is sent to Rust: one authoritative layout for visible tunnels and navigation.
const nodes = [],
  edges = [],
  stations = [],
  portals = [];
const names = ['西北站', '北站', '東北站', '西站', '中央站', '東站', '西南站', '南站', '東南站'];
for (const z of [-28, 0, 28])
  for (const x of [-56, 4, 64]) {
    const id = stations.length,
      node = nodes.length;
    nodes.push({ x, y: -1.5, z });
    stations.push({ id, name: names[id], x, z, node, halfX: 6, halfZ: 7 });
    for (const side of [-1, 1])
      portals.push({ station: id, node, x: x + side * 3, z, halfX: 1.25, halfZ: 2.2 });
  }
function connect(a, b, vertical, index) {
  const from = nodes[a],
    to = nodes[b],
    offset = index % 2 ? 5 : -5,
    mid = vertical ? (from.z + to.z) / 2 : (from.x + to.x) / 2;
  const bends = vertical
    ? [
        [from.x, mid - 5],
        [from.x + offset, mid - 5],
        [from.x + offset, mid + 5],
        [to.x, mid + 5],
      ]
    : [
        [mid - 6, from.z],
        [mid - 6, from.z + offset],
        [mid + 6, from.z + offset],
        [mid + 6, to.z],
      ];
  let previous = a;
  for (const [x, z] of bends) {
    const node = nodes.length;
    nodes.push({ x, y: -1.5, z });
    edges.push({ a: previous, b: node, halfWidth: 3.2 });
    previous = node;
  }
  edges.push({ a: previous, b, halfWidth: 3.2 });
}
for (let row = 0; row < 3; row++)
  for (let col = 0; col < 2; col++) connect(row * 3 + col, row * 3 + col + 1, false, row + col);
for (let col = 0; col < 3; col++)
  for (let row = 0; row < 2; row++) connect(row * 3 + col, (row + 1) * 3 + col, true, row + col);
export const WATER_NETWORK = {
  nodes,
  edges,
  stations,
  portals,
  waterLevel: 0,
  floor: -4.1,
  ceiling: 0.95,
  ground: 1.65,
};
export function waterRectangles(network = WATER_NETWORK) {
  return [
    ...network.edges.map((e) => {
      const a = network.nodes[e.a],
        b = network.nodes[e.b];
      return {
        minX: Math.min(a.x, b.x) - e.halfWidth,
        maxX: Math.max(a.x, b.x) + e.halfWidth,
        minZ: Math.min(a.z, b.z) - e.halfWidth,
        maxZ: Math.max(a.z, b.z) + e.halfWidth,
      };
    }),
    ...network.stations.map((s) => ({
      minX: s.x - s.halfX,
      maxX: s.x + s.halfX,
      minZ: s.z - s.halfZ,
      maxZ: s.z + s.halfZ,
    })),
  ];
}
export function containsWater(x, z, network = WATER_NETWORK, margin = 0) {
  return waterRectangles(network).some(
    (r) =>
      x >= r.minX + margin && x <= r.maxX - margin && z >= r.minZ + margin && z <= r.maxZ - margin,
  );
}
export function isStationOpening(x, z, network = WATER_NETWORK, margin = 0) {
  return network.portals.some(
    (p) => Math.abs(x - p.x) < p.halfX + margin && Math.abs(z - p.z) < p.halfZ + margin,
  );
}
export function foodOrigin(index, random, network = WATER_NETWORK) {
  const s = network.stations[index % network.stations.length];
  return {
    x: s.x + (random() - 0.5) * 7.2,
    y: -0.7 - random() * 2.2,
    z: s.z + (random() - 0.5) * 9,
  };
}
