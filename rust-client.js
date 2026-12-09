export class RustClient {
  constructor(
    configuration,
    {
      seed = Math.floor(Math.random() * 0xffffffff),
      wasmDebug = false,
      onSnapshot = () => {},
      onError = () => {},
    } = {},
  ) {
    this.worker = new Worker(new URL('./rust-worker.js', import.meta.url), { type: 'module' });
    this.pending = new Map();
    this.serial = 0;
    this.latest = null;
    this.onSnapshot = onSnapshot;
    this.onError = onError;
    this.worker.onmessage = ({ data }) => {
      if (data.type === 'error') {
        const error = new Error(data.message);
        this.pending.get(data.requestId)?.reject(error);
        this.pending.delete(data.requestId);
        this.onError(error);
        return;
      }
      if (data.type === 'snapshot') {
        this.latest = data;
        this.onSnapshot(data);
        if (data.requestId) {
          this.pending.get(data.requestId)?.resolve(data);
          this.pending.delete(data.requestId);
        }
      }
    };
    this.worker.onerror = (event) => {
      const error = new Error(event.message || 'Rust worker failed');
      this.failure = error;
      for (const p of this.pending.values()) p.reject(error);
      this.pending.clear();
      this.worker.terminate();
      this.onError(error);
    };
    this.ready = this.request({ type: 'init', configuration, seed, wasmDebug });
  }
  request(message) {
    if (this.failure) return Promise.reject(this.failure);
    const requestId = ++this.serial;
    return new Promise((resolve, reject) => {
      this.pending.set(requestId, { resolve, reject });
      try {
        this.worker.postMessage({ ...message, requestId });
      } catch (error) {
        this.pending.delete(requestId);
        reject(error);
      }
    });
  }
  command(kind, a = 0, b = 0) {
    return this.request({ type: 'command', kind, a, b });
  }
  setVisitor(position, radius) {
    return this.request({ type: 'visitor', position, radius });
  }
  pause(value) {
    return this.request({ type: 'pause', value });
  }
  advance(dt) {
    return this.request({ type: 'advance', dt });
  }
  speed(value) {
    this.worker.postMessage({ type: 'speed', value });
  }
  dispose() {
    this.failure = new Error('Rust worker disposed');
    this.worker.terminate();
    for (const p of this.pending.values()) p.reject(this.failure);
    this.pending.clear();
  }
}
