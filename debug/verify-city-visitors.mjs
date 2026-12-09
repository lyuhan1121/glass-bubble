import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:4173/rust-preview.html?view=city&seed=42');
  await page.waitForFunction(() => window.windDiver?.arrays?.[0]?.length);
  await page.evaluate(async () => {
    const { CreatureSound } = await import('/creature-sound.js');
    const { EncounterScan } = await import('/encounter-scan.js');
    const { CityVisitors } = await import('/city-visitors.js');
    const arrive = CityVisitors.prototype.arrive;
    const play = CreatureSound.prototype.play;
    const spray = EncounterScan.prototype.spray;
    window.mistPlayback = 0;
    window.cityScan = null;
    CityVisitors.prototype.arrive = function (...args) {
      if (this.scene === window.windDiver.city.group) this.random = () => 0.2;
      return arrive.apply(this, args);
    };
    CreatureSound.prototype.play = function (type, strength) {
      if (type === 'mist' && strength >= 0.34) window.mistPlayback++;
      return play.call(this, type, strength);
    };
    EncounterScan.prototype.spray = function (...args) {
      window.cityScan = this;
      return spray.apply(this, args);
    };
  });
  const watch = page.locator('#watchVisitor');
  await watch.waitFor();
  assert.equal(await watch.isDisabled(), true);
  await page.locator('#soundToggle').click();
  await page.locator('#speed').fill('3');
  await page.waitForFunction(() => !document.getElementById('watchVisitor').disabled);
  assert.match(await page.locator('#visitorStatus').textContent(), /體型/);
  await page.waitForFunction(
    () =>
      window.mistPlayback >= 1 &&
      !document.getElementById('mistNotice').hidden &&
      window.cityScan?.snapshot().visiblePuffs > 0,
    null,
    { timeout: 50000 },
  );
  assert.ok(
    await page.evaluate(() => windDiver.camera.position.y > 90),
    'Works in the default city overview',
  );
  await watch.click();
  assert.ok(
    await page.evaluate(() => windDiver.camera.position.distanceTo(windDiver.controls.target) < 10),
  );
  await page.waitForFunction(() => window.windDiver.arrays[13][0] === 4, null, { timeout: 50000 });
  await page.getByText('已完成環繞探測', { exact: false }).waitFor();
  assert.ok(await page.evaluate(() => window.cityScan.snapshot().hitCount > 0));
  await page.locator('#reset').click();
  await page.waitForFunction(() => document.getElementById('watchVisitor').disabled);
  await page.locator('#intruder').click();
  assert.equal(await watch.isEnabled(), true);
  await page.locator('#intruder').click();
  assert.equal(await watch.isDisabled(), true);

  const result = await page.evaluate(async () => {
    const { Scene, Vector3 } = await import('three');
    const { CityVisitors } = await import('/city-visitors.js');
    const randomValues = [0, 0.02, 0, 0, 0, 0, 0.8, 0.95, 0.92, 0.5, 0.99];
    const actors = new Float32Array(32 * 5);
    const focus = new Vector3(0, 5, 0);
    for (let i = 0; i < 5; i++) {
      actors[i * 32] = i + 1;
      actors[i * 32 + 1] = i;
      actors[i * 32 + 2] = 5;
      actors[i * 32 + 14] = 1;
      actors[i * 32 + 25] = 36;
    }
    const changes = [];
    const mists = [];
    const visitors = new CityVisitors(new Scene(), [], {
      random: () => randomValues.shift() ?? 0.5,
      onMist: (position) => mists.push([position.x, visitors.lastTime]),
      onTarget: () => {},
      onProgress: () => {},
      onChange: (current) =>
        changes.push(current && [current.entry.kind, current.mood.name, current.scale]),
    });
    visitors.update(0, actors, focus);
    visitors.update(7.9, actors, focus);
    const beforeArrival = visitors.current === null;
    visitors.update(8, actors, focus);
    await Promise.resolve();
    const first = visitors.current;
    const initialPosition = first.model.position.toArray();
    for (let i = 0; i < 10; i++) visitors.update(8, actors, focus);
    const stableAtPause = first.model.position
      .toArray()
      .every((value, i) => value === initialPosition[i]);
    const center = first.model.position;
    actors[4] = Math.atan2(-center.x, -center.z);
    visitors.update(8.1, actors, focus, Float32Array.of(2, 1, 0));
    const earlyMist = mists.length === 1;
    const inspecting = Float32Array.from([3, 1, 0, 3, 2, 0, 3, 3, 0, 3, 4, 0, 3, 5, 0]);
    for (let time = 8.2; time < 17; time += 0.1) visitors.update(time, actors, focus, inspecting);
    const spray = visitors.scan?.snapshot();
    visitors.update(26.1, actors, focus);
    const departed = visitors.current === null && !first.model.visible;
    visitors.update(46.2, actors, focus);
    await Promise.resolve();
    const second = visitors.current;
    const visibleCount = [...visitors.models.values()].filter((model) => model.visible).length;
    visitors.update(0, actors, focus);
    return {
      earlyMist,
      beforeArrival,
      stableAtPause,
      departed,
      changes,
      spray,
      mists,
      visibleCount,
      reset: visitors.current === null && !second.model.visible,
    };
  });
  assert.equal(result.beforeArrival, true);
  assert.equal(result.earlyMist, true, 'A facing inspector sprays before entering the orbit');
  assert.equal(result.stableAtPause, true);
  assert.equal(result.departed, true);
  assert.equal(result.visibleCount, 1);
  assert.equal(result.reset, true);
  assert.deepEqual(
    result.mists.map(([position]) => position),
    [0, 1, 2, 3, 4],
  );
  assert.ok(result.mists.every(([, time], i) => i === 0 || time - result.mists[i - 1][1] >= 0.75));
  assert.ok(result.spray.emittedCount >= 5);
  assert.notEqual(result.changes[1][0], result.changes[3][0]);
  assert.notEqual(result.changes[1][1], result.changes[3][1]);
  assert.ok(result.changes[1][2] < result.changes[3][2]);
  assert.deepEqual(errors, []);
  console.log(
    'PASS: city controls, periodic visitors, varied shape and mood, visible mist, pause and reset.',
  );
} finally {
  await browser.close();
}
