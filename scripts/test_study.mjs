import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true }, appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const model = await server.ssrLoadModule('/src/model.ts');
  const study = await server.ssrLoadModule('/src/studyLogic.ts');
  const a = model.pairs.find(p => p.pair === 'АЛ');
  const b = model.pairs.find(p => p.l1 === 'Б');
  assert.ok(a && b);
  assert.equal(study.scopedPairs({ kind: 'letter', letter: 'А' }).length, 18);
  assert.equal(study.scopedPairs({ kind: 'range', from: 'А', to: 'В' }).length, 54);
  assert.equal(study.scopedPairs({ kind: 'range', from: 'В', to: 'А' }).length, 54);
  assert.equal(study.scopedPairs({ kind: 'all' }).length, 378);
  assert.equal(study.scopedPairs({ kind: 'letter', letter: 'А' }, 'edges').length, 20);
  assert.equal(study.scopedPairs({ kind: 'all' }, 'edges').length, 440);
  const edge = model.pairs.find(p => p.piece === 'edges' && p.pair === 'АВ');
  assert.ok(edge);
  assert.equal(edge.id, 100_001);
  assert.equal(model.pairs.filter(p => p.piece === 'corners').length, 378);
  assert.equal(new Set(model.pairs.map(p => p.id)).size, 378 + 440);
  const custom = model.customMnemonic(a, 'алмаз', 5);
  assert.deepEqual(custom.highlightIndices, [0, 1]);
  assert.throws(() => model.customMnemonic(a, 'вишня', 5));
  const now = Date.now();
  const review = study.schedule(undefined, 5, now);
  assert.equal(review.interval, 1);
  assert.equal(study.schedule(review, 5, now).interval, 6);
  assert.equal(study.schedule(review, 0, now).reps, 0);
  const progress = {
    version: 1, lastPairId: a.id, favorites: { [a.id]: 5 },
    custom: { [a.id]: [custom] },
    reviews: { [a.id]: review, [b.id]: review },
    attempts: [a, b].map(p => ({ pairId: p.id, correct: true, ms: 100, at: now, mode: 'review' })),
  };
  const restored = model.parseProgress(JSON.parse(JSON.stringify(progress)));
  assert.equal(study.chosenMnemonic(a, restored).text, 'алмаз');
  assert.equal(model.allMnemonics(a, restored).length, a.mnemonics.length + 1);
  const reset = model.resetProgress(restored, 'А');
  assert.equal(reset.reviews[a.id], undefined);
  assert.ok(reset.reviews[b.id]);
  assert.equal(reset.attempts.length, 1);
  assert.deepEqual(reset.favorites[a.id], ['алмаз']);
  const other = a.mnemonics.find(item => item.text !== 'алмаз').text;
  const many = model.parseProgress({ ...progress, favorites: { [a.id]: ['алмаз', other] } });
  assert.deepEqual(model.favoriteWords(a, many), ['алмаз', other]);
  assert.deepEqual(model.toggleFavorite(many, a.id, 'алмаз').favorites[String(a.id)], [other]);
  assert.equal(reset.custom[a.id][0].text, 'алмаз');
  assert.equal(Object.keys(model.resetProgress(restored, 'all').reviews).length, 0);
  assert.throws(() => model.parseProgress({ ...progress, custom: { [a.id]: [{ slot: 5, text: 'помилка' }] } }));
  console.log('Study tests passed.');
} finally {
  await server.close();
}

