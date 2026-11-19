import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
const browser = await chromium.launch({
  channel: 'msedge',
  headless: true,
  args: ['--use-angle=d3d11'],
});
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
try {
  await page.goto(
    'http://127.0.0.1:4173/rust-preview.html?view=city&seed=72&update=altitude-start',
  );
  await page.waitForFunction(() => window.windDiver?.arrays?.[0]?.length > 0);
  const button = page.getByRole('button', { name: '從 300 隻開始模擬', exact: true });
  assert.equal(await button.count(), 1, 'A real population start button is available');
  await page.evaluate(async () => {
    await windDiver.benchmarkPopulation(9);
    await windDiver.rust.advance(8);
    await windDiver.rust.command(3, 4);
  });
  const samples = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    await button.focus();
    await button.press('Enter');
    await page.waitForFunction(
      () =>
        windDiver.arrays[0].length === 300 * 32 &&
        windDiver.arrays[7][0] < 3 &&
        document.getElementById('message').textContent.includes('300') &&
        !document.getElementById('startPopulation300').disabled,
    );
    await page.locator('#pause').click();
    const result = await page.evaluate(() => {
      const w = windDiver,
        a = w.arrays[0],
        s = w.arrays[7],
        bands = [0, 0, 0];
      let collisions = 0;
      for (let j = 0; j < a.length; j += 32) {
        const x = a[j + 1],
          y = a[j + 2],
          z = a[j + 3];
        bands[y < 15 ? 0 : y < 30 ? 1 : 2]++;
        for (const b of [
          ...w.city.buildingBounds,
          { minX: -9.4, maxX: -5, minZ: -1.8, maxZ: 1.8, top: 22.65 },
        ])
          if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && y > 1.65 && y < b.top)
            collisions++;
      }
      return {
        population: a.length / 32,
        time: s[0],
        automatic: s[21],
        mode: s[20],
        bands,
        collisions,
        roof: w.city.roof.visible,
        springDecisions: w.arrays[8].length / 5,
      };
    });
    assert.equal(result.population, 300);
    assert.equal(result.automatic, 1);
    assert.equal(result.mode, 0);
    assert.equal(result.collisions, 0);
    assert.equal(result.roof, true);
    assert.equal(
      result.springDecisions,
      300,
      'Every initial animal participates in natural reproduction decisions',
    );
    assert.ok(
      result.bands.every((n) => n >= 30),
      'Start visibly covers low, middle and high air',
    );
    const oldTime = result.time;
    await page.locator('#pause').click();
    await page.waitForFunction((time) => windDiver.arrays[7][0] > time + 0.3, oldTime);
    await page.locator('#pause').click();
    result.flight = await page.evaluate(async () => {
      const high = new Set();
      let highSamples = 0,
        total = 0,
        maxHeight = 0;
      for (let step = 0; step < 12; step++) {
        await windDiver.rust.advance(5);
        const a = windDiver.arrays[0];
        for (let j = 0; j < a.length; j += 32) {
          if (a[j + 17] !== 0) continue;
          total++;
          maxHeight = Math.max(maxHeight, a[j + 2]);
          if (a[j + 2] > 30) {
            highSamples++;
            high.add(a[j]);
          }
        }
      }
      return { highShare: highSamples / total, highAnimals: high.size, maxHeight };
    });
    assert.ok(result.flight.highShare > 0.1, 'High air remains occupied during actual flight');
    assert.ok(result.flight.highAnimals >= 30 && result.flight.maxHeight > 40);
    samples.push(result);
  }
  await mkdir('debug/artifacts', { recursive: true });
  await page.screenshot({ path: 'debug/artifacts/altitude-start-button.png' });
  await writeFile(
    'debug/artifacts/altitude-start.json',
    JSON.stringify({ samples, errors }, null, 2),
  );
  assert.equal(errors.length, 0);
  console.log(JSON.stringify({ samples, errors }));
} finally {
  await browser.close();
}
