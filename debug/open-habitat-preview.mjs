import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const show = process.argv.includes('--show');
const browser = await chromium.launch({
  channel: 'msedge',
  headless: !show,
  args: ['--use-angle=d3d11'],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
try {
  await page.goto(
    'http://127.0.0.1:4173/rust-preview.html?view=city&seed=72&update=20261105-habitat-moods',
  );
  await page.waitForFunction(() => window.windDiver?.arrays?.[0]?.length > 0);
  const result = await page.evaluate(async () => {
    const w = window.windDiver;
    await w.benchmarkPopulation(320);
    for (let i = 0; i < 4; i++) await w.rust.advance(5);
    document.getElementById('emotionPanel').open = true;
    const a = w.arrays[0];
    const visible = [0, 0, 0, 0];
    let position = null;
    for (let j = 0; j < a.length; j += 32) {
      if (a[j + 11] >= 1 && a[j + 11] <= 3 && a[j + 12] > 0.5 && a[j + 13] < 0.05) {
        visible[a[j + 11]]++;
        if (!position && Math.abs(a[j + 1]) < 6 && a[j + 2] > 4) {
          position = Array.from(a.slice(j + 1, j + 4));
        }
      }
    }
    const gl = w.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      population: a.length / 32,
      visible,
      position,
      renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown',
      roofVisible: w.city.roof.visible,
    };
  });
  await page.waitForFunction(() =>
    document.getElementById('emotionExplanation').textContent.includes('目前喜'),
  );
  await mkdir('debug/artifacts', { recursive: true });
  await page.screenshot({ path: 'debug/artifacts/habitat-moods-city.png' });
  if (result.position) {
    await page.evaluate((p) => {
      const w = window.windDiver;
      w.camera.position.set(p[0] + 3, p[1] + 1.5, p[2] + 3);
      w.controls.target.set(...p);
      w.controls.update();
    }, result.position);
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    await page.screenshot({ path: 'debug/artifacts/habitat-moods-natural-emotion.png' });
  }
  assert.equal(errors.length, 0);
  assert.equal(result.population, 320);
  assert.equal(result.roofVisible, true);
  assert.ok(
    result.visible.slice(1).every((count) => count > 0),
    'Real scene has visible joy, anger and sadness',
  );
  await writeFile(
    'debug/artifacts/habitat-moods-preview.json',
    JSON.stringify({ ...result, errors }, null, 2),
  );
  console.log(JSON.stringify(result));
  if (show) {
    await page.locator('#cityView').click();
    await page.locator('#pause').click();
    await new Promise((resolve) => browser.on('disconnected', resolve));
  }
} finally {
  await browser.close();
}
