import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true }, appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const cf = await server.ssrLoadModule('/src/cloudflareImages.ts');
  const { imagePrompt } = await server.ssrLoadModule('/src/geminiImages.ts');
  const data = 'aGVsbG8=';
  assert.equal(cf.cloudflareImageData({ success: true, result: { image: data } }), 'data:image/jpeg;base64,' + data);
  assert.equal(cf.cloudflareImageData(data), 'data:image/jpeg;base64,' + data);
  assert.throws(() => cf.cloudflareImageData({ success: false }));
  assert.throws(() => cf.cloudflareImageData({ result: {} }));
  assert.ok(imagePrompt('алмаз').includes('алмаз'));
  assert.ok(imagePrompt('алмаз').includes('#F8F9FA'));
  await assert.rejects(() => cf.generateCloudflareImage('', '', 'алмаз'));
  globalThis.window = { setTimeout, clearTimeout };
  globalThis.Image = class {
    width = 512; height = 512;
    set src(_value) { queueMicrotask(() => this.onload()); }
  };
  globalThis.document = { createElement: () => ({
    getContext: () => ({ fillRect() {}, drawImage() {}, fillStyle: '' }),
    toDataURL: () => 'data:image/webp;base64,' + data,
  }) };
  globalThis.fetch = async (url, options) => {
    if (url.endsWith('/ai/run/@cf/meta/m2m100-1.2b')) {
      assert.deepEqual(JSON.parse(options.body), { text: 'алмаз', source_lang: 'uk', target_lang: 'en' });
      return { ok: true, json: async () => ({ result: { translated_text: 'diamond' } }) };
    }
    assert.ok(url.endsWith('/ai/run/@cf/black-forest-labs/flux-1-schnell'));
    assert.equal(options.method, 'POST');
    assert.ok(JSON.parse(options.body).prompt.includes('diamond'));
    assert.ok(!JSON.parse(options.body).prompt.includes('алмаз'));
    return { ok: true, headers: { get: () => 'application/json' }, json: async () => ({ result: { image: data } }) };
  };
  assert.equal(await cf.generateCloudflareImage('a'.repeat(32), 'test-token', 'алмаз'), 'data:image/webp;base64,' + data);
  assert.equal(cf.replaceMnemonicWithTranslation('A алмаз icon', 'алмаз', 'diamond'), 'A diamond icon');
  assert.throws(() => cf.translatedText({ result: {} }));
  globalThis.fetch = async (_url, options) => {
    assert.equal(JSON.parse(options.body).prompt, 'A speaker holding a megaphone');
    return { ok: true, headers: { get: () => 'application/json' }, json: async () => ({ result: { image: data } }) };
  };
  await cf.generateCloudflareImage('a'.repeat(32), 'test-token', 'агітатор', 'A speaker holding a megaphone');
  assert.ok(imagePrompt('агітатор').includes('megaphone'));
  globalThis.fetch = async () => ({ ok: false, status: 429 });
  await assert.rejects(() => cf.generateCloudflareImage('a'.repeat(32), 'test-token', 'алмаз'), /ліміту/);
  console.log('Cloudflare integration mock tests passed.');
} finally {
  await server.close();
}
