import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { root } from './tracker.mjs';
const directory = path.join(root, process.env.ECOLOGY_DEBUG_RUN || 'debug/artifacts');
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({
  channel: 'msedge',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const context = await browser.newContext({ viewport: { width: 480, height: 360 } });
await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
const page = await context.newPage(),
  errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
try {
  await page.route('**/motion-test.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<html><head><link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script></head><body></body></html>',
    }),
  );
  await page.goto('http://127.0.0.1:4173/motion-test.html');
  const results = await page.evaluate(async () => {
    const T = await import('three'),
      { RustCrowdView } = await import('/rust-crowd-view.js');
    const scene = new T.Scene();
    scene.background = new T.Color(0x293a43);
    scene.add(new T.HemisphereLight(0xffffff, 0x334455, 3));
    const camera = new T.PerspectiveCamera(45, 4 / 3, 0.01, 100);
    camera.position.set(0, 0.1, 2);
    camera.lookAt(0, 0, 0);
    const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true });
    renderer.setSize(480, 360);
    document.body.append(renderer.domElement);
    const crowd = new RustCrowdView(scene, { details: 0 }),
      data = new Float32Array(32);
    data[0] = 42;
    data[14] = 1;
    data[18] = 1;
    data[25] = 36;
    const parts = ['body', 'wings', 'ears', 'tails', 'eyes', 'cores'],
      out = {};
    for (const name of ['body', 'wings', 'ears', 'tails']) {
      for (const part of parts) crowd[part].mesh.visible = part === name;
      const frame = (t, id = 42) => {
        data[0] = id;
        crowd.update(data, camera, t, 0);
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL();
      };
      const a = frame(0),
        b = frame(1.7),
        paused = frame(1.7);
      const other = frame(1.7, 43);
      out[name] = {
        animated: a !== b,
        paused: b === paused,
        independent: b !== other,
        count: crowd[name].mesh.count,
      };
    }
    for (const part of parts) crowd[part].mesh.visible = true;
    crowd.update(data, camera, 1.7, 0);
    renderer.render(scene, camera);
    out.programs = renderer.info.programs.map((p) => ({
      runnable: p.diagnostics?.runnable !== false,
    }));
    const two = new Float32Array(64);
    two.set(data);
    two.set(data, 32);
    two[0] = 42;
    two[32] = 43;
    crowd.update(two, camera, 1.7, 0);
    const motion = crowd.body.geometry.getAttribute('crowdMotion');
    const first = [motion.getX(0), motion.getY(0)],
      second = [motion.getX(1), motion.getY(1)];
    two[0] = 43;
    two[32] = 42;
    crowd.update(two, camera, 1.7, 0);
    out.stableIdentity =
      motion.getX(1) === first[0] &&
      motion.getY(1) === first[1] &&
      motion.getX(0) === second[0] &&
      motion.getY(0) === second[1];
    out.independentRates = first[1] !== second[1];
    crowd.group.visible = false;
    const detailed = new RustCrowdView(scene, { details: 1 });
    const detailFrame = (id, t) => {
      data[0] = id;
      detailed.update(data, camera, t, id);
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL();
    };
    const detailA = detailFrame(42, 1.7),
      detailPaused = detailFrame(42, 1.7),
      detailB = detailFrame(43, 1.7);
    out.detailedIndependent = detailA !== detailB;
    out.detailedPaused = detailA === detailPaused;
    const { individualMotion } = await import('/individual-motion.js');
    const trait = individualMotion(43);
    out.sameClockAcrossModels =
      Math.abs(
        detailed.pool[0].model.gpuWater[0].waterTime.value - (1.7 * trait.rate + trait.phase),
      ) < 1e-8;
    const resize = new Float32Array(1025 * 32);
    for (let i = 0; i < 1025; i++) {
      resize.set(data, i * 32);
      resize[i * 32] = i + 1;
    }
    crowd.update(resize, camera, 1.7, 0);
    out.resizedAttributes = crowd.waterBatches.every(
      (b) =>
        b.geometry.getAttribute('crowdMotion').count >= b.capacity &&
        b.geometry.getAttribute('crowdEmotion').count >= b.capacity,
    );
    return out;
  });
  for (const part of ['body', 'wings', 'ears', 'tails']) {
    assert.ok(results[part].animated, `${part} visibly deforms`);
    assert.ok(results[part].paused, `${part} freezes at paused simulation time`);
    assert.ok(
      results[part].independent,
      `${part} differs between identities at the same position and time`,
    );
  }
  for (const name of [
    'stableIdentity',
    'independentRates',
    'detailedIndependent',
    'detailedPaused',
    'sameClockAcrossModels',
    'resizedAttributes',
  ])
    assert.ok(results[name], name);
  assert.ok(
    results.programs.every((p) => p.runnable),
    'Shaders compiled',
  );
  assert.deepEqual(errors, []);
  await page.screenshot({ path: path.join(directory, 'motion-view.png') });
  console.log(JSON.stringify(results));
} finally {
  await context.tracing.stop({ path: path.join(directory, 'motion-view.trace.zip') });
  await browser.close();
}
