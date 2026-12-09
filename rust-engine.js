export const STRIDES = [32, 8, 5, 5, 8, 7, 5, 1, 5, 1, 4, 9, 3, 3];
export class RustCore {
  static async load(source = new URL('./wasm/ecology.wasm', import.meta.url)) {
    const bytes =
      source instanceof ArrayBuffer || ArrayBuffer.isView(source)
        ? source
        : await (await fetch(source)).arrayBuffer();
    const { instance } = await WebAssembly.instantiate(bytes, {});
    return new RustCore(instance.exports);
  }
  constructor(exports) {
    this.exports = exports;
    this.backend = 'rust-wasm';
  }
  init(seed = 72) {
    this.exports.ecology_init(seed);
  }
  configure(kind, rows, stride) {
    const data = rows instanceof Float32Array ? rows : Float32Array.from(rows);
    if (data.length % stride) throw Error('Invalid ecology configuration stride');
    const pointer = this.exports.ecology_alloc(data.length);
    new Float32Array(this.exports.memory.buffer, pointer, data.length).set(data);
    this.exports.ecology_config(kind, data.length / stride, stride);
  }
  ready() {
    this.exports.ecology_ready();
  }
  command(kind, a = 0, b = 0) {
    this.exports.ecology_command(kind, a, b);
  }
  setVisitor(position, radius) {
    this.exports.ecology_set_visitor(position.x, position.y, position.z, radius);
  }
  step(dt) {
    this.exports.ecology_step(dt);
  }
  snapshot(copy = true) {
    this.exports.ecology_snapshot();
    return STRIDES.map((_, i) => {
      const p = this.exports.ecology_ptr(i),
        n = this.exports.ecology_len(i);
      const array = new Float32Array(this.exports.memory.buffer, p, n);
      return copy ? array.slice() : array;
    });
  }
}
