import { RustCore } from './rust-engine.js';
let core = null,
  paused = false,
  speed = 1,
  last = 0,
  timer = null,
  serial = 0,
  steps = 0,
  simulationMs = 0;
function publish(requestId) {
  const arrays = core.snapshot();
  postMessage(
    {
      type: 'snapshot',
      serial: ++serial,
      arrays,
      requestId,
      metrics: { backend: 'rust-wasm', steps, simulationMs },
    },
    arrays.map((a) => a.buffer),
  );
}
function tick() {
  if (!core) return;
  const now = performance.now(),
    dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (!paused) {
    const start = performance.now();
    core.step(dt * speed);
    simulationMs = performance.now() - start;
    steps++;
    publish();
  }
}
self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'init') {
      core = await RustCore.load(
        new URL(
          data.wasmDebug ? './wasm/ecology.debug.wasm' : './wasm/ecology.wasm',
          import.meta.url,
        ),
      );
      core.init(data.seed);
      for (const item of data.configuration) core.configure(item.kind, item.data, item.stride);
      core.ready();
      last = performance.now();
      publish(data.requestId);
      timer = setInterval(tick, 1000 / 30);
    } else if (data.type === 'pause') {
      paused = data.value;
      last = performance.now();
      publish(data.requestId);
    } else if (data.type === 'speed') {
      speed = Math.max(0.25, Math.min(4, data.value));
    } else if (data.type === 'command') {
      core.command(data.kind, data.a, data.b);
      publish(data.requestId);
    } else if (data.type === 'visitor') {
      core.setVisitor(data.position, data.radius);
      publish(data.requestId);
    } else if (data.type === 'advance') {
      const start = performance.now();
      core.step(data.dt);
      simulationMs = performance.now() - start;
      steps++;
      publish(data.requestId);
    } else if (data.type === 'shutdown') {
      clearInterval(timer);
      close();
    }
  } catch (error) {
    postMessage({
      type: 'error',
      message: String(error.stack || error),
      requestId: data.requestId,
    });
  }
};
