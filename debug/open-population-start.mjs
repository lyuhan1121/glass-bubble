import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
const show = process.argv.includes('--show');
const browser = await chromium.launch({
  channel: 'msedge',
  headless: !show,
  args: ['--use-angle=d3d11'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
try {
  await page.goto(
    'http://127.0.0.1:4173/rust-preview.html?view=city&seed=72&update=20261105-high-flight-300',
  );
  await page.waitForFunction(() => window.windDiver?.arrays?.[0]?.length > 0);
  const button = page.getByRole('button', { name: '從 300 隻開始模擬', exact: true });
  await button.focus();
  await button.press('Enter');
  await page.waitForFunction(
    () =>
      !document.getElementById('startPopulation300').disabled &&
      windDiver.arrays[0].length === 300 * 32,
  );
  await page.locator('#pause').click();
  await button.scrollIntoViewIfNeeded();
  const result = await page.evaluate(() => {
    const a = windDiver.arrays[0],
      bands = [0, 0, 0];
    for (let j = 0; j < a.length; j += 32) bands[a[j + 2] < 15 ? 0 : a[j + 2] < 30 ? 1 : 2]++;
    return {
      population: a.length / 32,
      bands,
      roofVisible: windDiver.city.roof.visible,
      message: document.getElementById('message').textContent,
    };
  });
  assert.equal(result.population, 300);
  assert.ok(result.bands.every((n) => n > 30));
  assert.equal(result.roofVisible, true);
  await mkdir('debug/artifacts', { recursive: true });
  await page.screenshot({ path: 'debug/artifacts/population-start-preview.png' });
  await writeFile('debug/artifacts/population-start-preview.json', JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
  if (show) {
    await page.locator('#pause').click();
    await button.scrollIntoViewIfNeeded();
    await new Promise((resolve) => browser.on('disconnected', resolve));
  }
} finally {
  await browser.close();
}
