import assert from 'node:assert/strict';
import { createServer } from 'vite';
const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const log = await server.ssrLoadModule('/src/solveLog.ts');
  const model = await server.ssrLoadModule('/src/model.ts');
  const gem = await server.ssrLoadModule('/src/solveGemini.ts');
  assert.deepEqual(log.parsePairs('аб, ВГ-ДЕ ж'), { pairs: ['АБ','ВГ','ДЕ'], parity: 'Ж', invalid: '' });
  assert.deepEqual(log.parsePairs('АБВГДЕ'), log.parsePairs('АБ ВГ ДЕ'));
  assert.equal(log.parsePairs('АБ1').invalid, '1');
  assert.deepEqual(log.parsePairs('D A F P K G'), { pairs: ['ДА','ФП','КГ'], parity: '', invalid: '' });
  assert.deepEqual(log.parsePairs('DAFPKG'), log.parsePairs('ДА ФП КГ'));
  assert.equal(log.parsePairs('АБ'.repeat(40)).pairs.length, 40);
  const progress = model.emptyProgress();
  const pair = model.pairs[0];
  const rows = log.pairRows('corners', pair.pair + pair.pair, progress, {});
  assert.equal(rows.length, 2);
  assert.ok(rows[0].options.length > 0 && rows[0].options.length <= 4);
  assert.equal(log.pairRows('edges', 'АБ', progress, { 'edges:0': 'слово' })[0].selected, 'слово');
  assert.equal(log.pairRows('edges', 'АБ', progress, {})[0].formula, undefined);
  const edgeRows = log.pairRows('edges', 'АВ', progress, {});
  assert.equal(edgeRows[0].formula, '[R2 U\' : [S, R2]]');
  assert.ok(edgeRows[0].options.length > 0);
  const sampleCorners = log.pairRows('corners', 'ЧМДОСА', progress, {});
  assert.deepEqual(sampleCorners.map(r => r.pair), ['ЧМ', 'ДО', 'СА']);
  assert.ok(sampleCorners.every(r => typeof r.formula === 'string' && r.formula.length > 0 && r.algType === 'commutator'));
  assert.equal(log.pairRows('corners', 'АБ', progress, {})[0].formula, undefined);
  assert.ok(log.validMnemonicWord('ДА', 'Данте'));
  assert.equal(log.validMnemonicWord('ДА', 'ДА'), false);
  assert.equal(log.validMnemonicWord('ДА', 'ліс'), false);
  const customProgress = { ...progress, solveWords: { 'corners:ДА': ['Данте'] } };
  assert.ok(log.pairRows('corners', 'ДА', customProgress, {})[0].options.includes('Данте'));
  assert.deepEqual(model.parseProgress(JSON.parse(JSON.stringify(customProgress))).solveWords, customProgress.solveWords);
  const demo = [{ key: 'edges:0', pair: 'АБ', options: ['кіт','пес'], selected: 'кіт' },
    { key: 'edges:1', pair: 'ВГ', options: ['ліс'], selected: 'ліс' }];
  assert.ok(log.validateStoryWords('Кіт бачить ліс.', ['кіт','ліс'], demo));
  assert.equal(log.validateStoryWords('Пес бачить ліс.', ['пес','ліс'], demo), false);
  const request = gem.storyRequest('edges', demo);
  assert.ok(request.includes('["кіт","ліс"]'));
  assert.ok(!request.includes('АБ') && !request.includes('пес'));
  assert.equal(log.validateStoryWords('Ліс бачить кіт.', ['кіт','ліс'], demo), false);
  const record = log.newSolve();
  assert.deepEqual(log.parseSolves(undefined), []);
  assert.equal(log.parseSolves([record])[0].id, record.id);
  assert.throws(() => log.parseSolves([{ ...record, primaryStoryId: 'missing' }]));
  assert.throws(() => log.parseSolves([{ ...record, stories: [{ id: 'a', scope: 'all', text: 'x', words: [], image: 'bad' }] }]));
  globalThis.window = { setTimeout, clearTimeout };
  globalThis.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    assert.ok(body.input.includes('кіт'));
    return { ok: true, status: 200, json: async () => ({ output_text: JSON.stringify({ stories: [
      { text: 'Кіт бачить ліс.', words: ['кіт','ліс'] },
      { text: 'Кіт біжить у ліс.', words: ['кіт','ліс'] }
    ] }) }) };
  };
  assert.equal((await gem.generateStories('test-key', 'edges', demo)).length, 2);
  globalThis.fetch = async () => ({ ok: false, status: 429 });
  await assert.rejects(() => gem.generateStories('test-key', 'edges', demo), /квоту/i);
  globalThis.window = { setTimeout: fn => setTimeout(fn, 0), clearTimeout };
  let attempts = 0;
  const recovered = await gem.retryUnavailable(async () => ({ status: ++attempts < 3 ? 503 : 200, ok: attempts === 3 }));
  assert.equal(recovered.status, 200);
  assert.equal(attempts, 3);
  attempts = 0;
  const exhausted = await gem.retryUnavailable(async () => ({ status: (++attempts, 503), ok: false }));
  assert.equal(exhausted.status, 503);
  assert.equal(attempts, 3);
  attempts = 0;
  await gem.retryUnavailable(async () => ({ status: (++attempts, 429), ok: false }));
  assert.equal(attempts, 1);
  console.log('Solve log tests passed.');
} finally { await server.close(); }
