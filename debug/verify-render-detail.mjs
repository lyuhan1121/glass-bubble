import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as T from 'three';
import { createHabitat } from '../habitat.js';
import { createEcology } from '../ecology.js';
import { rustConfiguration } from '../rust-configuration.js';
import { RustEnvironmentView } from '../rust-environment-view.js';
const city = createHabitat(new T.Scene(), { railway: true });
const ecology = createEcology(city.group, {
  buildingBounds: city.buildingBounds,
  waterNetwork: city.waterNetwork,
});
const meadow = ecology.meadow,
  camera = new T.PerspectiveCamera();
const hash = (a) =>
  createHash('sha256')
    .update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength))
    .digest('hex');
const original = meadow.batches.map((m) => ({
  geometry: m.geometry,
  count: m.count,
  matrices: hash(m.instanceMatrix.array),
  material: m.material,
}));
const triangles = () =>
  meadow.batches.reduce((sum, m) => sum + (m.geometry.index.count / 3) * m.count, 0);
const nearTriangles = triangles();
camera.position.set(4, 100, 125);
meadow.setDetail(camera);
assert.ok(triangles() < nearTriangles * 0.4, 'Far plants use substantially less geometry');
for (const [i, m] of meadow.batches.entries()) {
  assert.equal(m.count, original[i].count);
  assert.equal(hash(m.instanceMatrix.array), original[i].matrices);
  assert.equal(m.material, original[i].material);
  for (const name of ['flowerRoot', 'flowerPhase', 'flowerSize', 'flowerMotion'])
    assert.equal(m.geometry.getAttribute(name), original[i].geometry.getAttribute(name));
}
camera.position.set(4, 36, 0);
meadow.setDetail(camera);
assert.ok(triangles() < nearTriangles * 0.4);
camera.position.set(4, 4, 0);
meadow.setDetail(camera);
assert.equal(triangles(), nearTriangles);
const configuration = rustConfiguration(ecology, city);
const environment = new RustEnvironmentView(ecology, configuration.leafObjects);
const arrays = Array.from({ length: 13 }, () => new Float32Array());
arrays[5] = Float32Array.of(4, -1, 0, 0.047, 0, 1, 1);
environment.update(arrays, 0);
camera.position.set(4, 100, 125);
environment.setDetail(camera);
assert.equal(environment.eggs.material.transmission, 0);
camera.position.set(4, 2, 0);
environment.setDetail(camera);
assert.equal(environment.eggs.material.transmission, 0.35);
arrays[5] = new Float32Array();
environment.update(arrays, 1);
assert.equal(environment.eggs.mesh.visible, false);
console.log(
  JSON.stringify({
    plants: meadow.flowers.length,
    nearTriangles,
    farTriangles: original.reduce(
      (sum, { count }, i) =>
        sum + (meadow.batches[i].userData.detailGeometries.far.index.count / 3) * count,
      0,
    ),
    samePlantsAndMatrices: true,
    nearDetailRestored: true,
    nearRefractionRestored: true,
    emptyBatchHidden: true,
  }),
);
