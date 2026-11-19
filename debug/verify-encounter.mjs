import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

await mkdir('debug/artifacts', { recursive: true });
const browser = await chromium.launch({
  channel: 'msedge',
  headless: true,
  args: ['--use-angle=d3d11'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:4173/encounter.html?debug=1');
  await page.locator('canvas').waitFor();
  assert.equal(await page.locator('#species button').count(), 7);
  for (let i = 0; i < 7; i++) {
    await page.locator('#species button').nth(i).click();
    await page.locator('#intent').selectOption('peaceful');
    assert.equal(await page.locator('#species button[aria-pressed=true]').count(), 1);
    await page.waitForFunction(() => window.encounterDebug.scan.phase === 'orbit');
    await page.evaluate(() => {
      window.encounterPath = [];
      const sample = () => {
        const { scan, playerPosition } = window.encounterDebug;
        if (scan.phase !== 'orbit') return;
        window.encounterPath.push([
          playerPosition.x - scan.center.x,
          playerPosition.z - scan.center.z,
        ]);
        requestAnimationFrame(sample);
      };
      sample();
    });
    await page.waitForFunction(() => window.encounterDebug.scan.angle > 1);
    assert.ok(
      await page.evaluate(() => {
        const { crowd, scan, playerPosition } = window.encounterDebug;
        const forward = crowd.roots()[0].getWorldDirection(playerPosition.clone()).negate();
        const towardTarget = scan.center.clone().sub(playerPosition).setY(0).normalize();
        return forward.dot(towardTarget) > 0.98;
      }),
      'creature faces the target while exhaling',
    );
    if (i === 0) {
      await page.locator('#pause').click();
      const frozen = await page.evaluate(() => ({
        scan: window.encounterDebug.scan.snapshot(),
        position: window.encounterDebug.playerPosition.toArray(),
      }));
      await page.waitForTimeout(350);
      assert.deepEqual(
        await page.evaluate(() => ({
          scan: window.encounterDebug.scan.snapshot(),
          position: window.encounterDebug.playerPosition.toArray(),
        })),
        frozen,
      );
      await page.screenshot({ path: 'debug/artifacts/encounter-mist.png' });
      await page.locator('#pause').click();
    }
    await page.waitForFunction(() => window.encounterDebug.scan.phase === 'complete', null, {
      timeout: 25000,
    });
    const scan = await page.evaluate(() => window.encounterDebug.scan.snapshot());
    const path = await page.evaluate(() => window.encounterPath);
    let sweptAngle = 0;
    for (let point = 1; point < path.length; point++) {
      const previous = Math.atan2(path[point - 1][1], path[point - 1][0]);
      const current = Math.atan2(path[point][1], path[point][0]);
      sweptAngle += Math.atan2(Math.sin(current - previous), Math.cos(current - previous));
    }
    assert.ok(sweptAngle > 6.1 && sweptAngle <= Math.PI * 2, `actual orbit ${sweptAngle}`);
    assert.equal(scan.angle, Math.PI * 2);
    assert.ok(scan.hitCount > 30 && scan.emittedCount > 100);
    assert.ok(scan.result.every((size) => size > 0.1 && size < 6));
    assert.match(await page.locator('#scanStatus').textContent(), /探測完成.*估計寬/);
    await page.waitForFunction(() =>
      ['playing', 'declined'].includes(window.encounterDebug.behavior.phase),
    );
    const social = await page.evaluate(() => ({
      phase: window.encounterDebug.behavior.phase,
      invitationCount: window.encounterDebug.behavior.invitationCount,
      cloak: window.encounterDebug.data[13],
    }));
    assert.equal(social.invitationCount, 1);
    assert.equal(social.cloak, 0);
    assert.equal(social.phase, i === 1 || i === 3 ? 'declined' : 'playing');
    if (i === 0) {
      const before = await page.evaluate(() => window.encounterDebug.playerPosition.toArray());
      await page.waitForTimeout(500);
      const after = await page.evaluate(() => window.encounterDebug.playerPosition.toArray());
      assert.notDeepEqual(after, before, 'accepted invitation animates actual play');
      await page.screenshot({ path: 'debug/artifacts/encounter-playing.png' });
      await page.locator('#intent').selectOption('attack');
      assert.equal(await page.evaluate(() => window.encounterDebug.behavior.phase), 'cloaked');
      assert.equal(
        await page.evaluate(() => window.encounterDebug.crowd.roots().some((root) => root.visible)),
        true,
      );
      await page.waitForFunction(() => window.encounterDebug.data[13] > 0.25);
      await page.locator('#pause').click();
      const partialCloak = await page.evaluate(() => window.encounterDebug.data[13]);
      assert.ok(partialCloak > 0 && partialCloak < 1);
      await page.screenshot({ path: 'debug/artifacts/encounter-cloak-half.png' });
      await page.waitForTimeout(200);
      assert.equal(await page.evaluate(() => window.encounterDebug.data[13]), partialCloak);
      await page.locator('#pause').click();
      const fadeFrames = await page.evaluate(async () => {
        const frames = [];
        while (frames.length < 120) {
          await new Promise(requestAnimationFrame);
          const { data, behavior, crowd, playerPosition } = window.encounterDebug;
          frames.push({
            elapsed: behavior.elapsed,
            cloak: data[13],
            opacity: crowd.selectedModel.body.material.opacity,
            visible: crowd.roots().some((root) => root.visible),
            scale: crowd.selectedModel.root.scale.x,
            position: playerPosition.toArray(),
          });
          if (data[13] >= 1) break;
        }
        return frames;
      });
      const partial = fadeFrames.filter((sample) => sample.cloak > 0 && sample.cloak < 1);
      await writeFile(
        'debug/artifacts/encounter-cloak-frames.json',
        JSON.stringify(fadeFrames, null, 2),
      );
      assert.ok(partial.length >= 3, 'fade must have several visible intermediate frames');
      assert.ok(partial.every((sample) => sample.visible && sample.opacity > 0));
      for (let frame = 1; frame < fadeFrames.length; frame++) {
        assert.ok(fadeFrames[frame].cloak >= fadeFrames[frame - 1].cloak);
        assert.ok(fadeFrames[frame].opacity <= fadeFrames[frame - 1].opacity + 0.00001);
        assert.equal(fadeFrames[frame].scale, fadeFrames[0].scale, 'fade does not shrink the body');
      }
      assert.equal(fadeFrames.at(-1).cloak, 1);
      assert.equal(fadeFrames.at(-1).visible, false);
      assert.notDeepEqual(
        fadeFrames.at(-1).position,
        fadeFrames[0].position,
        'retreat starts during fade',
      );
      await page.screenshot({ path: 'debug/artifacts/encounter-attack-desktop.png' });
      await page.waitForTimeout(300);
      const elapsedBefore = await page.evaluate(() => window.encounterDebug.behavior.elapsed);
      await page.locator('#intent').selectOption('attack');
      assert.ok(
        (await page.evaluate(() => window.encounterDebug.behavior.elapsed)) >= elapsedBefore,
        'same attack does not renew cloak time',
      );
      await page.waitForFunction(() => window.encounterDebug.behavior.phase === 'safe', null, {
        timeout: 10000,
      });
    }
    const responses = new Set();
    for (let action = 0; action < 4; action++) {
      await page.locator('#actions button').nth(action).click();
      responses.add(await page.locator('#response').textContent());
    }
    assert.equal(responses.size, 4);
  }
  await page.locator('#pause').click();
  await page.locator('#actions button').first().click();
  assert.match(await page.locator('#response').textContent(), /已暫停/);
  await page.locator('#pause').click();
  await page.locator('#reset').click();
  assert.equal(await page.locator('#log li').count(), 0);
  assert.equal(await page.evaluate(() => window.encounterDebug.scan.phase), 'approach');
  await page.locator('#overview').click();
  assert.equal(await page.evaluate(() => window.encounterDebug.scan.phase), 'idle');
  assert.equal(await page.evaluate(() => window.encounterDebug.scan.snapshot().visiblePuffs), 0);
  assert.equal(await page.locator('#overview').getAttribute('aria-pressed'), 'true');
  await page.screenshot({ path: 'debug/artifacts/encounter-overview.png' });
  await page.locator('#species button').last().click();
  await page.locator('#intent').selectOption('peaceful');
  await page.waitForFunction(() => window.encounterDebug.scan.phase === 'complete', null, {
    timeout: 25000,
  });
  await page.locator('#actions button').nth(2).click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'debug/artifacts/encounter-defense.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => document.querySelector('canvas').width <= 600);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.locator('#actions button').nth(3).click();
  await page.screenshot({ path: 'debug/artifacts/encounter-mobile.png', fullPage: true });
  // Scale the actual mesh, then scan again: measurements must follow geometry.
  const sizeComparison = await page.evaluate(() => {
    const { scan, visitors, playerPosition } = window.encounterDebug;
    const target = visitors[0].group;
    target.scale.setScalar(1);
    scan.start(target, playerPosition);
    for (let i = 0; i < 500 && scan.isActive; i++) scan.step(0.05, playerPosition);
    const normal = scan.result;
    target.scale.setScalar(2);
    scan.start(target, playerPosition);
    for (let i = 0; i < 700 && scan.isActive; i++) scan.step(0.05, playerPosition);
    const large = scan.result;
    target.scale.setScalar(1);
    return { normal, large };
  });
  sizeComparison.normal.forEach((size, i) => assert.ok(sizeComparison.large[i] > size * 1.7));
  await page.locator('#species button').first().click();
  await page.waitForFunction(() => window.encounterDebug.scan.phase === 'orbit');
  await page.locator('#species button').nth(2).click();
  const switched = await page.evaluate(() => window.encounterDebug.scan.snapshot());
  assert.equal(switched.angle, 0);
  assert.equal(switched.hitCount, 0);
  assert.equal(switched.visiblePuffs, 0);
  // Every personality obeys an actual attack attempt, including mid-scan.
  for (let i = 0; i < 7; i++) {
    await page.locator('#species button').nth(i).click();
    await page.locator('#intent').selectOption('attack');
    const hidden = await page.evaluate(() => ({
      phase: window.encounterDebug.behavior.phase,
      cloak: window.encounterDebug.data[13],
      rootsVisible: window.encounterDebug.crowd.roots().some((root) => root.visible),
      batchesVisible: window.encounterDebug.crowd.group.visible,
      scan: window.encounterDebug.scan.snapshot(),
      shield: window.encounterDebug.shield.visible,
      gift: window.encounterDebug.gift.visible,
    }));
    assert.equal(hidden.phase, 'cloaked');
    assert.ok(hidden.cloak >= 0 && hidden.cloak < 1);
    assert.equal(hidden.rootsVisible, true);
    assert.equal(hidden.batchesVisible, true);
    assert.equal(hidden.scan.phase, 'idle');
    assert.equal(hidden.scan.visiblePuffs, 0);
    assert.equal(hidden.shield || hidden.gift, false);
    await page.locator('#actions button').first().click();
    assert.equal(await page.evaluate(() => window.encounterDebug.behavior.phase), 'cloaked');
  }
  await page.locator('#pause').click();
  const frozenCloak = await page.evaluate(() => ({
    elapsed: window.encounterDebug.behavior.elapsed,
    position: window.encounterDebug.playerPosition.toArray(),
  }));
  await page.waitForTimeout(350);
  assert.deepEqual(
    await page.evaluate(() => ({
      elapsed: window.encounterDebug.behavior.elapsed,
      position: window.encounterDebug.playerPosition.toArray(),
    })),
    frozenCloak,
  );
  await page.screenshot({ path: 'debug/artifacts/encounter-invisible.png', fullPage: true });
  await page.locator('#pause').click();
  await page.waitForFunction(() => window.encounterDebug.behavior.phase === 'safe', null, {
    timeout: 10000,
  });
  assert.equal(await page.evaluate(() => window.encounterDebug.data[13]), 0);
  assert.ok(
    await page.evaluate(
      () =>
        window.encounterDebug.playerPosition.distanceTo(
          window.encounterDebug.visitors[6].group.position,
        ) >= 4.5,
    ),
  );
  // Both predators attack naturally before the full scan; measure the attacker itself.
  for (const index of [5, 6]) {
    if (index === 6) await page.locator('#predator').click();
    else await page.locator('#species button').nth(index).click();
    await page.waitForFunction(() => window.encounterDebug.behavior.phase === 'cloaked', null, {
      timeout: 6000,
    });
    assert.equal(await page.evaluate(() => window.encounterDebug.behavior.hasScanned), false);
    assert.equal(await page.evaluate(() => window.encounterDebug.behavior.invitationCount), 0);
    await page.waitForFunction(
      (i) => window.encounterDebug.visitors[i].attack.maxTravel > 0.8,
      index,
    );
    await page.locator('#pause').click();
    const attack = await page.evaluate((i) => {
      const { visitors, data } = window.encounterDebug;
      const visitor = visitors[i];
      return {
        maxTravel: visitor.attack.maxTravel,
        cloak: data[13],
        distanceToLastSeen: visitor.group.position.distanceTo(visitor.attack.lastSeen),
        initialDistance: visitor.attack.origin.distanceTo(visitor.attack.lastSeen),
        visible: visitor.group.visible,
      };
    }, index);
    assert.ok(attack.maxTravel > 0.8);
    assert.ok(attack.distanceToLastSeen < attack.initialDistance - 0.7);
    assert.ok(attack.cloak > 0 && attack.cloak <= 1);
    assert.equal(attack.visible, true);
    await page.screenshot({
      path: `debug/artifacts/encounter-predator-${index}.png`,
      fullPage: true,
    });
    await page.locator('#pause').click();
  }
  await page.locator('#reset').click();
  assert.equal(await page.evaluate(() => window.encounterDebug.data[13]), 0);
  assert.equal(await page.evaluate(() => window.encounterDebug.behavior.phase), 'observing');
  await page.locator('#pause').click();
  await page.locator('#intent').selectOption('attack');
  assert.equal(await page.evaluate(() => window.encounterDebug.behavior.phase), 'observing');
  assert.equal(await page.evaluate(() => window.encounterDebug.data[13]), 0);
  await page.locator('#pause').click();
  await page.waitForFunction(() => window.encounterDebug.behavior.phase === 'cloaked');
  await page.goto('http://127.0.0.1:4173/encounter.html?species=mantis&debug=1');
  await page.waitForFunction(() => window.encounterDebug?.behavior.phase === 'cloaked', null, {
    timeout: 6000,
  });
  assert.equal(await page.locator('#name').textContent(), '赤棘螳');
  assert.deepEqual(errors, []);
  console.log(
    'PASS: seven full mist scans, personality play/refusal, two natural predator lunges, visible gradual cloak, recovery, pause, cancellation, 28 responses, reset, mobile layout and no browser errors.',
  );
} finally {
  await browser.close();
}
