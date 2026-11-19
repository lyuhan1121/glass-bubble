import assert from 'node:assert/strict';
import { RustClient } from '../rust-client.js';
class FakeWorker {
  constructor() {
    this.messages = [];
    this.terminated = false;
  }
  postMessage(data) {
    if (this.throwSend) throw Error('send failed');
    this.messages.push(data);
  }
  terminate() {
    this.terminated = true;
  }
  reply(index) {
    const { requestId } = this.messages[index];
    this.onmessage({ data: { type: 'snapshot', requestId, arrays: [] } });
  }
}
globalThis.Worker = FakeWorker;
let reported;
const client = new RustClient([], { onError: (e) => (reported = e) });
const ready = assert.rejects(client.ready, /crashed/),
  command = assert.rejects(client.command(1, 2), /crashed/);
client.worker.onerror({ message: 'crashed' });
await Promise.all([ready, command]);
assert.equal(client.pending.size, 0);
assert.ok(client.worker.terminated);
assert.match(reported.message, /crashed/);
await assert.rejects(client.command(0), /crashed/);
const healthy = new RustClient([]);
healthy.worker.reply(0);
await healthy.ready;
const pending = assert.rejects(healthy.pause(true), /disposed/);
healthy.dispose();
await pending;
await assert.rejects(healthy.command(0), /disposed/);
const send = new RustClient([]);
send.worker.reply(0);
await send.ready;
send.worker.throwSend = true;
await assert.rejects(send.command(0), /send failed/);
assert.equal(send.pending.size, 0);
send.dispose();
console.log(
  'PASS: worker crash rejects initialization and all queued/future requests; dispose/send failure clean up.',
);
