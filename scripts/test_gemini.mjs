import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true }, appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const gemini = await server.ssrLoadModule('/src/geminiImages.ts');
  const images = await server.ssrLoadModule('/src/imageStore.ts');
  const model = await server.ssrLoadModule('/src/model.ts');
  const payload = { steps: [{ type: 'model_output', content: [{ type: 'image', mime_type: 'image/png', data: 'aGVsbG8=' }] }] };
  assert.equal(gemini.extractImage(payload), 'data:image/png;base64,aGVsbG8=');
  assert.throws(() => gemini.extractImage({ steps: [] }));
  assert.throws(() => gemini.extractImage({ output_image: { data: 'abc', mime_type: 'text/html' } }));
  const progress = model.emptyProgress();
  assert.deepEqual(images.parseImages({ '1:1': 'data:image/webp;base64,aGVsbG8=' }, progress), { '1:1': 'data:image/webp;base64,aGVsbG8=' });
  assert.throws(() => images.parseImages({ '9999:1': 'data:image/webp;base64,aGVsbG8=' }, progress));
  globalThis.window = { setTimeout, clearTimeout };
  globalThis.Image = class {
    width = 512; height = 512;
    set src(_value) { queueMicrotask(() => this.onload()); }
  };
  globalThis.document = { createElement: () => ({
    getContext: () => ({ fillRect() {}, drawImage() {}, fillStyle: '' }),
    toDataURL: () => 'data:image/webp;base64,aGVsbG8=',
  }) };
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls++;
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/interactions');
    assert.equal(options.headers['x-goog-api-key'], 'test-key');
    const body = JSON.parse(options.body);
    assert.equal(body.model, 'gemini-nano-banana-3');
    assert.equal(body.store, false);
    assert.ok(body.input.includes('алмаз'));
    return { ok: true, json: async () => payload };
  };
  assert.equal(await gemini.generateImage('test-key', 'gemini-nano-banana-3', 'алмаз'), 'data:image/webp;base64,aGVsbG8=');
  assert.equal(calls, 1);
  await assert.rejects(() => gemini.generateImage('', 'gemini-nano-banana-3', 'алмаз'));
  assert.equal(calls, 1);
  globalThis.fetch = async (_url, options) => {
    assert.equal(JSON.parse(options.body).input, 'A speaker holding a megaphone');
    return { ok: true, json: async () => payload };
  };
  await gemini.generateImage('test-key', 'gemini-nano-banana-3', 'агітатор', 'A speaker holding a megaphone');
  console.log('Gemini integration mock tests passed.');
} finally {
  await server.close();
}

