import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const browser = await chromium.launch({
  channel: 'msedge',
  headless: true,
  args: ['--use-angle=d3d11'],
});
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
try {
  await page.goto('http://127.0.0.1:4173/rust-preview.html?view=city&seed=72&update=stutter-probe');
  await page.waitForFunction(() => window.windDiver?.arrays?.[0]?.length > 0);
  const population = process.argv.includes('--single') ? 1 : 300;
  if (population === 300) {
    await page.getByRole('button', { name: '從 300 隻開始模擬', exact: true }).press('Enter');
    await page.waitForFunction(
      () =>
        windDiver.arrays[0].length === 300 * 32 &&
        !document.getElementById('startPopulation300').disabled,
    );
  }
  const result = await page.evaluate(
    async (options) => {
      const w = windDiver,
        frames = [],
        intervals = [],
        simulation = [],
        cpu = { crowd: [], city: [], render: [] };
      if (options.noShadows) w.renderer.shadowMap.enabled = false;
      if (options.noRefraction)
        w.scene.traverse((o) => {
          for (const m of Array.isArray(o.material) ? o.material : [o.material])
            if (m && m.transmission > 0) {
              m.transmission = 0;
              m.needsUpdate = true;
            }
        });
      if (options.noEnvironment) w.ecology.group.visible = false;
      const motion = {
        raw: { steps: 0, zero: 0, reversed: 0, previous: new Map() },
        display: { steps: 0, zero: 0, reversed: 0, previous: new Map() },
      };
      const start = performance.now(),
        startTime = w.arrays[7][0];
      let lastSnapshot = start,
        lastFrame = null;
      function movement(kind, a) {
        const m = motion[kind];
        for (let j = 0; j < a.length; j += 32) {
          if (a[j + 10] !== 0 || a[j + 22] !== 0 || a[j + 17] !== 0 || a[j + 2] < 3) continue;
          const id = a[j],
            p = Array.from(a.slice(j + 1, j + 4)),
            old = m.previous.get(id);
          let delta = null;
          if (old) {
            delta = p.map((x, k) => x - old.p[k]);
            const distance = Math.hypot(...delta);
            m.steps++;
            if (distance < 0.0001) m.zero++;
            if (
              distance > 0.001 &&
              old.delta &&
              Math.hypot(...old.delta) > 0.001 &&
              delta.reduce((s, x, k) => s + x * old.delta[k], 0) <
                -0.3 * distance * Math.hypot(...old.delta)
            )
              m.reversed++;
          }
          m.previous.set(id, { p, delta });
        }
      }
      const originalSnapshot = w.rust.onSnapshot;
      w.rust.onSnapshot = (s) => {
        const now = performance.now();
        intervals.push(now - lastSnapshot);
        lastSnapshot = now;
        simulation.push(s.metrics.simulationMs);
        movement('raw', s.arrays[0]);
        originalSnapshot(s);
      };
      for (const [name, object, method] of [
        ['crowd', w.crowd, 'update'],
        ['city', w.city, 'update'],
        ['render', w.renderer, 'render'],
      ]) {
        const original = object[method];
        object[method] = function (...args) {
          const now = performance.now();
          if (name === 'crowd') {
            if (lastFrame !== null) frames.push(now - lastFrame);
            lastFrame = now;
            movement('display', args[0]);
          }
          const result = original.apply(this, args);
          cpu[name].push(performance.now() - now);
          return result;
        };
      }
      await new Promise((resolve) => setTimeout(resolve, options.duration));
      const summarize = (values) => {
        const a = values.toSorted((a, b) => a - b);
        return {
          count: a.length,
          mean: a.reduce((s, x) => s + x, 0) / Math.max(1, a.length),
          p50: a[Math.floor(a.length * 0.5)],
          p95: a[Math.floor(a.length * 0.95)],
          max: a.at(-1),
        };
      };
      const gl = w.renderer.getContext(),
        info = gl.getExtension('WEBGL_debug_renderer_info');
      const inventory = [];
      w.scene.traverse((o) => {
        if (!o.isMesh) return;
        for (let p = o; p; p = p.parent) if (!p.visible) return;
        inventory.push({
          name: o.name || o.parent?.name,
          triangles:
            ((o.geometry.index?.count ?? o.geometry.attributes.position?.count ?? 0) / 3) *
            (o.isInstancedMesh ? o.count : 1),
          material: (Array.isArray(o.material) ? o.material[0] : o.material)?.type,
        });
      });
      return {
        options,
        wallSeconds: (performance.now() - start) / 1000,
        simulationSeconds: w.arrays[7][0] - startTime,
        renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown',
        frames: summarize(frames),
        snapshots: summarize(intervals),
        simulationMs: summarize(simulation),
        cpu: Object.fromEntries(Object.entries(cpu).map(([k, v]) => [k, summarize(v)])),
        motion: Object.fromEntries(Object.entries(motion).map(([k, { previous, ...v }]) => [k, v])),
        metrics: w.metrics,
        inventory: inventory.sort((a, b) => b.triangles - a.triangles).slice(0, 12),
      };
    },
    {
      noShadows: process.argv.includes('--no-shadows'),
      noRefraction: process.argv.includes('--no-refraction'),
      noEnvironment: process.argv.includes('--no-environment'),
      duration: process.argv.includes('--short') ? 8000 : 15000,
    },
  );
  await mkdir('debug/artifacts', { recursive: true });
  await writeFile(
    `debug/artifacts/${process.argv[2] ?? '300-stutter'}.json`,
    JSON.stringify(result, null, 2),
  );
  console.log(JSON.stringify(result, null, 2));
} finally {
  await browser.close();
}
