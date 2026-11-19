import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { root, loadIssues } from './tracker.mjs';
const expectedIssues = (await loadIssues()).issues.length;
const nativeGPU = process.argv.includes('--native-gpu');
const directory = path.join(root, process.env.ECOLOGY_DEBUG_RUN || 'debug/artifacts');
await mkdir(directory, { recursive: true });
const base = 'http://127.0.0.1:4173';
let server, browser, context;
let stage = 'startup';
const mark = (value) => {
  stage = value;
  console.log('BROWSER ' + value);
};
const watchdog = setTimeout(() => {
  console.error('BROWSER TIMEOUT at ' + stage);
  browser?.close().catch(() => {});
}, 240000);
watchdog.unref();
try {
  try {
    const response = await fetch(base + '/rust-preview.html', {
      signal: AbortSignal.timeout(1500),
    });
    assert.ok((await response.text()).includes('rust-app.js'), 'Port 4173 belongs to this project');
  } catch (error) {
    if (error.code === 'ERR_ASSERTION') throw error;
    server = spawn(process.execPath, ['server.mjs'], { cwd: root, stdio: 'ignore' });
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      setTimeout(resolve, 800);
    });
  }
  browser = await chromium.launch({
    channel: 'msedge',
    headless: !process.argv.includes('--headed'),
    args: nativeGPU
      ? ['--use-angle=d3d11']
      : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  context = await browser.newContext({
    viewport: { width: 800, height: 600 },
    deviceScaleFactor: 0.5,
  });
  await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
  const page = await context.newPage(),
    errors = [];
  const softwareResolution = () =>
    nativeGPU
      ? Promise.resolve()
      : page.evaluate(() => {
          const renderer = windDiver.renderer,
            setRatio = renderer.setPixelRatio.bind(renderer);
          // Functional CPU-rendered regression, not a GPU/FPS benchmark. Preserve
          // every actor/mesh and bound only pixel fill/readback cost in this test.
          renderer.setPixelRatio = (ratio) => setRatio(Math.min(0.35, ratio));
          renderer.setPixelRatio(0.35);
        });
  const activate = async (selector) => {
    const button = page.locator(selector);
    assert.ok(await button.isVisible(), `${selector} is visible`);
    // Keyboard activation remains a real user input and scrolls an offscreen
    // sidebar control into view without waiting on software-WebGL frame stability.
    if (nativeGPU) await button.click();
    else {
      await button.focus();
      await page.keyboard.press('Enter');
    }
  };
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push({ message: m.text(), location: m.location() });
  });
  await page.goto(base + '/rust-preview.html?view=city&seed=72&update=debug-workflow');
  await page.waitForFunction(
    () => window.windDiver?.arrays?.[0]?.length > 0,
    {},
    { timeout: 90000 },
  );
  mark('Rust loaded');
  await softwareResolution();
  if (process.argv.includes('--inspect')) await page.pause();
  const metrics = await page.evaluate(async () => {
    const w = window.windDiver;
    await w.benchmarkPopulation(1000);
    for (let i = 0; i < 8; i++) await w.rust.advance(5);
    const a = w.arrays[0],
      groups = new Map();
    let anger = 0;
    for (let j = 0; j < a.length; j += 32) {
      if (a[j + 11] === 2) anger++;
      if (a[j + 22]) groups.set(a[j + 22], (groups.get(a[j + 22]) || 0) + 1);
    }
    return {
      renderer: (() => {
        const gl = w.renderer.getContext(),
          ext = gl.getExtension('WEBGL_debug_renderer_info');
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
      })(),
      backend: w.backend,
      population: a.length / 32,
      arguments: w.arrays[7][12],
      anger,
      largestGroup: Math.max(0, ...groups.values()),
      xRange: Array.from({ length: a.length / 32 }, (_, i) => a[i * 32 + 1]).reduce(
        (r, x) => [Math.min(r[0], x), Math.max(r[1], x)],
        [Infinity, -Infinity],
      ),
      error: document.getElementById('error').textContent,
    };
  });
  assert.equal(metrics.backend, 'rust-wasm');
  assert.equal(metrics.population, 1000);
  assert.ok(metrics.arguments > 0);
  assert.ok(metrics.largestGroup >= 3 && metrics.largestGroup <= 5);
  assert.ok(metrics.xRange[0] < -25 && metrics.xRange[1] > 30);
  assert.equal(metrics.error, '');
  await page.waitForFunction(() => document.getElementById('emotionExplanation').textContent.includes('情緒已啟用'));
  mark('1000 creatures and social events verified');
  await page.click('#reset');
  await page.waitForFunction(() => window.windDiver.arrays[0].length === 32);
  await page.waitForFunction(() => document.getElementById('emotionExplanation').textContent.includes('情緒尚未啟用'));
  // Reset starts a spring brood. Test display mode in summer so its single
  // explicit tick is not correctly overridden by the pending laying task.
  await page.selectOption('#season', 'summer');
  await page.selectOption('#mode', 'model');
  await page.evaluate(() => window.windDiver.rust.advance(0.05));
  await page.waitForFunction(() => window.windDiver.arrays[0][10] === 3).catch(async error => {
    console.log('MODEL_DIAGNOSTIC', JSON.stringify(await page.evaluate(() => ({mode:document.getElementById('mode').value, row:Array.from(windDiver.arrays[0].slice(0,32)),stats:Array.from(windDiver.arrays[7]),error:document.getElementById('error').textContent})))); throw error;
  });
  await page.screenshot({ path: path.join(directory, 'browser.png'), timeout: 60000 });
  mark('reset and model control verified');
  // Start the independent interaction scenario in a fresh document instead of
  // carrying the 1000-actor graphics stress state into later click stability.
  await page.goto(base + '/rust-preview.html?view=city&seed=72&update=interaction-regression');
  await page.waitForFunction(
    () => window.windDiver?.arrays?.[0]?.length > 0,
    {},
    { timeout: 90000 },
  );
  assert.equal(await page.evaluate(() => windDiver.city.roof.visible), true);
  await softwareResolution();
  assert.equal(await page.locator('#cutaway').isChecked(), false);
  await page.click('#pause');
  await page.evaluate(async () => {
    await windDiver.rust.command(2, 0);
    await windDiver.rust.command(1, 0);
  });
  await page.evaluate(() => {
    document.getElementById('mode').value = 'auto';
    document.getElementById('mode').dispatchEvent(new Event('change'));
  });
  await page.locator('#waterNetworkPanel').evaluate((node) => (node.open = true));
  await page.selectOption('#brood', 'compare');
  await page.click('#reproduce');
  await page.waitForFunction(
    () =>
      Array.from({ length: 9 }, (_, i) => windDiver.arrays[11][i * 9 + 6]).filter((n) => n > 0)
        .length >= 3,
  );
  await page.evaluate(() => windDiver.rust.advance(9));
  assert.ok(
    await page.evaluate(() => windDiver.arrays[5].length > 0),
    'Manual reproduction is visible in distributed station areas',
  );
  await activate('#waterNetworkView');
  assert.equal(await page.evaluate(() => windDiver.city.roof.visible), false);
  assert.ok(
    await page.evaluate(() => windDiver.scene.fog.density < 0.005),
    'Water overview remains visible through distant fog',
  );
  assert.equal(await page.locator('#waterStation option').count(), 9);
  await page.selectOption('#waterStation', '0');
  await activate('#waterStationView');
  assert.ok(
    Math.abs((await page.evaluate(() => windDiver.controls.target.x)) + 56) < 1e-6,
    'First station camera targets x=-56',
  );
  await page.selectOption('#waterStation', '8');
  await activate('#waterStationView');
  assert.ok(
    Math.abs((await page.evaluate(() => windDiver.controls.target.x)) - 64) < 1e-6,
    'Last station camera targets x=64',
  );
  await activate('#waterNetworkView');
  await page.screenshot({ path: path.join(directory, 'railway-network.png'), timeout: 60000 });
  mark('nine stations, selected station cameras and water overview verified');
  await page.goto(base + '/debug/index.html');
  await page.waitForFunction(
    (count) => document.querySelectorAll('article[data-issue]').length === count,
    expectedIssues,
  );
  await page.click('[data-status="yellow"]');
  assert.equal(await page.locator('article.red, article.green').count(), 0);
  await page.click('[data-status="all"]');
  await page.screenshot({ path: path.join(directory, 'dashboard.png') });
  mark('dashboard verified');
  assert.deepEqual(errors, []);
  console.log(
    JSON.stringify({
      ...metrics,
      reset: true,
      modelControl: true,
      trace: path.relative(root, path.join(directory, 'browser.trace.zip')),
    }),
  );
} finally {
  clearTimeout(watchdog);
  if (context)
    try {
      await context.tracing.stop({ path: path.join(directory, 'browser.trace.zip') });
    } catch (error) {
      console.error('Trace could not finish: ' + error.message);
    }
  if (browser) await browser.close();
  if (server) server.kill();
}
