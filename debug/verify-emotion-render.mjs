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
  await page.route('**/emotion-test.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>',
    }),
  );
  await page.goto('http://127.0.0.1:4173/emotion-test.html');
  const result = await page.evaluate(async () => {
    const T = await import('three'),
      { RustCrowdView } = await import('/rust-crowd-view.js');
    const scene = new T.Scene();
    scene.background = new T.Color(0);
    const camera = new T.PerspectiveCamera(45, 4 / 3, 0.01, 100);
    camera.position.set(0, 0, 2);
    camera.lookAt(0, 0, 0);
    const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true });
    renderer.setSize(480, 360);
    document.body.append(renderer.domElement);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    const results = {};
    for (const [name, details] of [
      ['instanced', 0],
      ['detailed', 1],
    ]) {
      const crowd = new RustCrowdView(scene, { details }),
        data = new Float32Array(32);
      data[0] = 42;
      data[6] = 20;
      data[14] = 1;
      data[18] = 1;
      data[25] = 36;
      const read = (mood) => {
        data[11] = mood;
        data[12] = mood ? 1 : 0;
        crowd.update(data, camera, 2, 42);
        for (const part of ['eyes', 'wings', 'ears', 'tails', 'cores'])
          crowd[part].mesh.visible = false;
        for (const pool of crowd.pool)
          pool.model.root.traverse((o) => {
            if (o.isMesh || o.isSprite) o.visible = o === pool.model.body;
          });
        renderer.render(scene, camera);
        const gl = renderer.getContext(),
          pixels = new Uint8Array(480 * 360 * 4);
        gl.readPixels(0, 0, 480, 360, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        let colored = 0,
          lit = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i],
            g = pixels[i + 1],
            b = pixels[i + 2];
          if (Math.max(r, g, b) > 45) lit++;
          if (
            mood === 1
              ? r > 70 && g > 70 && Math.min(r, g) > b * 1.4
              : mood === 2
                ? r > 70 && r > g * 1.4 && r > b * 1.4
                : mood === 3
                  ? b > 70 && b > r * 1.4 && b > g * 1.2
                  : false
          )
            colored++;
        }
        return { colored, lit };
      };
      results[name] = { joy: read(1), anger: read(2), sadness: read(3), normal: read(0) };
      data[13] = 1;
      results[name].cloaked = read(2);
      data[13] = 0;
      data[18] = 0;
      results[name].dissolved = read(2);
      data[18] = 1;
      read(2);
      if (details === 0) crowd.group.visible = false;
    }
    return results;
  });
  console.log(JSON.stringify(result));
  await page.screenshot({ path: path.join(directory, 'emotion-render.png') });
  for (const name of ['instanced', 'detailed']) {
    for (const mood of ['joy', 'anger', 'sadness'])
      assert.ok(
        result[name][mood].colored > 100,
        `${name} ${mood} visibly glows with the correct color in shadow`,
      );
    assert.equal(result[name].normal.lit, 0, `${name} returns to normal`);
    assert.equal(result[name].cloaked.lit, 0, `${name} cloaking suppresses emotion glow`);
    assert.equal(result[name].dissolved.lit, 0, `${name} dissolution suppresses glow`);
  }
  assert.deepEqual(errors, []);
} finally {
  await context.tracing.stop({ path: path.join(directory, 'emotion-render.trace.zip') });
  await browser.close();
}
