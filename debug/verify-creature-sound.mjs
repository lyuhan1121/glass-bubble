import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    window.audioContexts = [];
    const NativeAudioContext = window.AudioContext;
    window.AudioContext = class extends NativeAudioContext {
      constructor() {
        super();
        window.audioContexts.push(this);
      }
    };
  });
  await page.goto('http://127.0.0.1:4173/rust-preview.html?view=city');
  await page.waitForFunction(() => window.windDiver?.arrays?.[0]?.length > 0);
  const toggle = page.locator('#soundToggle');
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
  assert.equal(await page.evaluate(() => window.audioContexts.length), 0);
  await toggle.click();
  await page.waitForFunction(() => document.getElementById('soundToggle').ariaPressed === 'true');
  assert.equal(await page.evaluate(() => window.audioContexts[0].state), 'running');
  await page.evaluate(async () => {
    const { CreatureSound } = await import('/creature-sound.js');
    const play = CreatureSound.prototype.play;
    window.inflationPreviews = 0;
    CreatureSound.prototype.play = function (type, strength, rate, id) {
      if (type === 'inflate' && id === 0) window.inflationPreviews++;
      return play.call(this, type, strength, rate, id);
    };
  });
  await page.locator('#showEmotion2').click();
  await page.waitForFunction(() => window.inflationPreviews === 1);
  await page.locator('#closeEmotionShowcase').click();
  await page.locator('#soundVolume').fill('20');
  await toggle.click();
  await page.waitForFunction(() => document.getElementById('soundToggle').ariaPressed === 'false');

  const result = await page.evaluate(async () => {
    const { CreatureSound } = await import('/creature-sound.js');
    const { CreatureMotionAudio } = await import('/creature-motion-audio.js');
    const sound = new CreatureSound();
    await sound.enable();
    // Use deterministic snapshot changes, and render the real synthesis separately.
    const realPlay = sound.play.bind(sound);
    let currentTime = 1;
    const context = sound.context;
    sound.context = {
      get currentTime() {
        return currentTime;
      },
      state: 'running',
    };
    const calls = [];
    const callVoices = [];
    sound.play = (type, strength, pitch, id, pace) => {
      if (type === 'bubble') callVoices.push([pace, pitch, Math.round(20 * Math.log10(strength))]);
      calls.push([type, strength]);
      sound.nextSoundTime = currentTime + 0.13;
    };
    const camera = { x: 0, y: 0, z: 0 };
    const send = (time, entries, exits, passes, x = 0, active = true, mood = 0) => {
      const snapshot = [];
      snapshot[0] = new Float32Array(32);
      snapshot[0][22] = 1;
      snapshot[0][11] = mood;
      snapshot[7] = new Float32Array(14);
      snapshot[7][0] = time;
      snapshot[7][13] = passes;
      snapshot[11] = new Float32Array([0, x, 0, 0, 0, 0, 0, entries, exits]);
      sound.update(snapshot, camera, active);
    };
    send(1, 20, 20, 20);
    send(2, 21, 20, 20);
    send(3, 220, 20, 20); // Rate limit absorbs a burst from a large population.
    currentTime++;
    send(4, 220, 21, 20, 27.5);
    currentTime++;
    send(5, 220, 21, 21);
    currentTime++;
    send(6, 221, 21, 21, 65); // Outside audible range.
    send(7, 222, 21, 21, 0, false);
    send(8, 223, 21, 21);
    send(0, 0, 0, 0);
    sound.context = context;
    sound.setVolume(0);
    send(9, 4, 4, 4);
    sound.setVolume(0.2);
    send(10, 5, 5, 5);
    sound.context = { currentTime: 20, state: 'running' };
    const moodCallBaseline = calls.length;
    for (let mood = 1; mood <= 3; mood++) {
      currentTime += 3;
      sound.context.currentTime = currentTime + 20;
      send(10 + mood, 5, 5, 5 + mood, 0, true, mood);
    }
    calls.splice(moodCallBaseline);
    const motionCalls = [];
    sound.play = (type) => motionCalls.push(type);
    sound.context = {
      get currentTime() {
        return currentTime;
      },
      state: 'running',
    };
    const actor = new Float32Array(32);
    actor[0] = 5;
    actor[2] = -1;
    actor[10] = 1;
    for (let i = 0; i < 36; i++) {
      currentTime += 0.13;
      sound.updateMotion(actor, i * 0.13, camera, true);
    }
    const stationaryCalls = motionCalls.splice(0);
    for (let i = 36; i < 72; i++) {
      currentTime += 0.13;
      actor[1] += 0.07;
      sound.updateMotion(actor, i * 0.13, camera, true);
    }
    const juvenileCalls = [...motionCalls];
    motionCalls.length = 0;
    actor[25] = 36;
    for (let i = 72; i < 110; i++) {
      currentTime += 0.13;
      actor[1] -= 0.07;
      sound.updateMotion(actor, i * 0.13, camera, true);
    }
    sound.playNearby('mist', { x: 240, y: 0, z: 0 }, camera);
    sound.playNearby('mist', { x: 167, y: 0, z: 0 }, camera);
    sound.playNearby('mist', camera, camera);
    sound.playNearby('mist', camera, camera);
    const signals = [];
    for (const type of [
      'bubble',
      'splash',
      'surface',
      'bamboo',
      'flow',
      'boil',
      'jelly',
      'evaporate',
      'warm',
      'mist',
      'inflate',
    ]) {
      const offline = new OfflineAudioContext(1, 110400, 48000);
      sound.context = offline;
      sound.output = offline.createGain();
      sound.output.connect(offline.destination);
      realPlay(type, 1);
      const samples = (await offline.startRendering()).getChannelData(0);
      signals.push(samples.some((sample) => Math.abs(sample) > 0.005));
      {
        const power = (start, end) =>
          samples.slice(start * 48000, end * 48000).reduce((sum, sample) => sum + sample ** 2, 0) /
          ((end - start) * 48000);
        if (type === 'bubble') {
          signals.push(power(0.022, 0.06) > 0.001 && power(0.1, 0.13) === 0);
          signals.push(power(0.16, 0.2) > 0.001 && power(0.28, 0.49) === 0);
          signals.push(power(0.62, 0.72) > 0.001);
        }
        if (type === 'warm') {
          signals.push(power(0.35, 0.53) > power(0.01, 0.07) * 8);
          signals.push(power(0.76, 0.86) > 0.005);
          signals.push(power(1.68, 1.74) > 0.00005 && power(1.9, 1.93) === 0);
        }
        if (type === 'evaporate') {
          signals.push(power(0.03, 0.09) > 0.00005 && power(0.25, 0.28) === 0);
          signals.push(power(0.32, 0.39) > 0.00005 && power(0.65, 0.9) === 0);
        }
        if (type === 'boil') {
          signals.push(power(0.03, 0.09) > 0.00002 && power(0.23, 0.3) === 0);
          signals.push(power(0.38, 0.45) > 0.00002 && power(0.59, 0.73) === 0);
          signals.push(power(0.8, 0.86) > 0.00002);
        }
        if (type === 'flow')
          signals.push(samples.slice(30000, 42000).some((sample) => Math.abs(sample) > 0.005));
        if (type !== 'mist') continue;
        signals.push(power(0.0, 0.06) < power(0.3, 0.6) / 8);
        signals.push(power(1.28, 1.48) > 0.000001);
        signals.push(power(2.11, 2.25) === 0);
      }
    }
    const scheduler = new CreatureMotionAudio();
    const mixer = new CreatureSound();
    mixer.context = { currentTime: 1 };
    mixer.play = () => {};
    const starts = Array.from({ length: 12 }, (_, id) => mixer.playMotion('flow', 1, 1, id));
    const group = new Float32Array(32 * 4);
    const performances = [];
    for (let row = 0; row < 4; row++) {
      group[row * 32] = row + 1;
      group[row * 32 + 2] = row < 2 ? -1 : 2;
      group[row * 32 + 3] = row * 2;
      group[row * 32 + 10] = row < 2 ? 1 : 0;
      group[row * 32 + 25] = 36;
    }
    for (let step = 0; step < 120; step++) {
      for (let row = 0; row < 3; row++) group[row * 32 + 1] += 0.06;
      group[3 * 32 + 10] = 2;
      group[3 * 32 + 11] = step >= 12 && step < 55 ? 2 : 0;
      group[3 * 32 + 12] = step >= 16 && step < 55 ? 0.5 : 0.02;
      scheduler.update(group, step * 0.13, camera, (type, strength, rate, id) => {
        performances.push({ type, rate, id, step });
        return true;
      });
    }
    const viewingDistanceCues = [];
    const restingAdult = new Float32Array(32);
    restingAdult[0] = 4;
    restingAdult[1] = 10;
    restingAdult[10] = 2;
    restingAdult[25] = 36;
    scheduler.reset();
    for (let step = 0; step < 60; step++) {
      scheduler.update(restingAdult, step * 0.13, camera, (type, strength) => {
        if (type === 'jelly') viewingDistanceCues.push(strength);
        return true;
      });
    }
    const warmStarts = [];
    scheduler.reset();
    for (let step = 0; step < 28; step++) {
      restingAdult[2] = step < 4 || step >= 16 ? 1 : -1;
      scheduler.update(restingAdult, step * 0.13, camera, (type) => {
        if (type === 'warm') warmStarts.push(step);
        return true;
      });
    }
    await context.close();
    return {
      calls,
      callVoices,
      signals,
      stationaryCalls,
      juvenileCalls,
      motionCalls,
      performances,
      starts,
      viewingDistanceCues,
      warmStarts,
    };
  });
  assert.deepEqual(result.calls, [
    ['splash', 1],
    ['surface', 0.25],
    ['bubble', 1],
  ]);
  assert.ok(result.signals.every(Boolean), 'Every sound renders a signal');
  assert.deepEqual(result.callVoices, [
    [1.55, 1, 0],
    [1.22, 1.2, 2],
    [1.38, 0.84, 4],
    [1.95, 0.74, -5],
  ]);
  assert.deepEqual(result.warmStarts, [4]);
  assert.deepEqual(result.viewingDistanceCues, [0.375, 0.375]);
  assert.ok(result.stationaryCalls.length > 0, 'Submerged cores sizzle even while still');
  assert.ok(result.stationaryCalls.every((type) => type === 'evaporate'));
  assert.ok(result.juvenileCalls.length > 0);
  assert.ok(
    result.juvenileCalls.every(
      (type) => type === 'flow' || type === 'boil' || type === 'evaporate',
    ),
  );
  assert.ok(result.motionCalls.includes('bamboo'));
  assert.ok(result.motionCalls.includes('flow'));
  assert.ok(result.motionCalls.includes('boil'));
  assert.equal(result.motionCalls.filter((type) => type === 'mist').length, 1);
  const beats = (id, type) =>
    result.performances.filter((event) => event.id === id && event.type === type);
  for (const type of ['flow', 'boil']) {
    const first = beats(1, type);
    const second = beats(2, type);
    assert.ok(first.length > 2 && second.length > 2);
    assert.notEqual(first[0].rate, second[0].rate);
    assert.notDeepEqual(
      first.map(({ step }) => step),
      second.map(({ step }) => step),
    );
  }
  assert.ok(beats(3, 'flow').length > 2);
  assert.deepEqual(
    beats(4, 'jelly').map(({ step }) => step),
    [22, 47, 72, 97],
    'Developed ears cue jelly at swing crossings while resting',
  );
  assert.ok(result.motionCalls.includes('jelly'), 'Moving adults also cue jelly');
  assert.equal(beats(3, 'boil').length, 0);
  assert.equal(beats(3, 'evaporate').length, 0);
  assert.ok(beats(1, 'evaporate').length > 2);
  assert.deepEqual(
    result.performances
      .filter((event) => event.id === 4 && event.type !== 'jelly')
      .map(({ type, step }) => [type, step]),
    [['inflate', 16]],
  );
  assert.equal(result.starts.filter(Boolean).length, 8);
  assert.deepEqual(errors, []);
  console.log(
    'PASS: eleven audio signals, social replies, core warm-up, submerged evaporation, jelly ear swings, spaced swim bubbles, anger inflation, rate limits and reset.',
  );
} finally {
  await browser.close();
}
