import { useEffect, useMemo, useState } from 'react';
import type { Progress } from './model';
import { deleteSolve, loadSolves, newSolve, pairRows, parsePairs, saveSolve, storyRows, validMnemonicWord } from './solveLog';
import type { PairRow, Piece, Scope, Solve, Story } from './solveLog';
import { generateStories, storyImagePrompt } from './solveGemini';
import { generateCloudflareImage } from './cloudflareImages';
import { MarkedText, PairMark } from './stickers';

type Props = { progress: Progress; apiKey: string; cloudAccount: string; cloudToken: string; openSettings: () => void;
  onAddWord: (piece: Piece, pair: string, word: string) => void };
const scopeLabels: Record<Scope, string> = { edges: 'Ребра', corners: 'Кути', all: 'Увесь скрамбл' };

function missingFormulaText(piece: Piece): string {
  return piece === 'edges'
    ? 'Формулу не знайдено в базі ребер.'
    : 'Формулу не знайдено в базі.';
}

function PairFormulaSequence({ piece, rows }: { piece: Piece; rows: PairRow[] }) {
  if (!rows.length) return null;
  const label = piece === 'edges' ? 'ребер' : 'кутів';
  return <details open className="solve-formula-list">
    <summary>Формули по порядку · {label} ({rows.length})</summary>
    <ol className="solve-formula-items">
      {rows.map(row => <li key={row.key + ':' + row.pair}>
        <PairMark piece={piece} text={row.pair} size="compact" />
        <span className="solve-formula-sep" aria-hidden="true">—</span>
        {row.formula ? <>
          <code className="solve-formula-code">{row.formula}</code>
          {row.algType === 'algorithm' && <span className="solve-alg-tag">алг</span>}
        </> : <span className="muted solve-formula-missing">не знайдено</span>}
      </li>)}
    </ol>
  </details>;
}

function PairWordPicker({ piece, row, custom, onChoose, onAdd }: {
  piece: Piece; row: PairRow; custom: string[]; onChoose: (word: string) => void; onAdd: (word: string) => void;
}) {
  const [word, setWord] = useState('');
  const [error, setError] = useState('');
  return <div className="solve-pair">
    <PairMark piece={piece} text={row.pair} size="compact" />
    <div className="solve-pair-words">
      <div className="solve-options">{row.options.map(option =>
        <button type="button" key={option} className={row.selected === option ? 'chip active' : 'chip'}
          aria-pressed={row.selected === option} onClick={() => onChoose(option)}>
          <MarkedText piece={piece} l1={Array.from(row.pair)[0] ?? ''} l2={Array.from(row.pair)[1] ?? ''} text={option}
            marks={(() => {
              const chars = Array.from(option);
              const [l1, l2] = Array.from(row.pair);
              const first = chars.findIndex(c => c.toLocaleUpperCase('uk') === l1);
              const second = chars.findIndex((c, i) => i > first && c.toLocaleUpperCase('uk') === l2);
              return first < 0 || second < 0 ? [] : [first, second];
            })()} />
          {custom.includes(option) ? ' · власне' : ''}
        </button>)}</div>
      {!row.options.length && <p className="muted">Додайте слово для цієї пари.</p>}
      <details className="prompt-editor">
        <summary>＋ Власне слово</summary>
        <label className="field-label">Мнемоніка для {row.pair}
          <input value={word} maxLength={100} placeholder="Введіть слово"
            onChange={e => { setWord(e.target.value); setError(''); }} />
        </label>
        <button type="button" className="outline" onClick={() => {
          const value = word.trim();
          if (!validMnemonicWord(row.pair, value)) { setError('Слово має містити обидві літери пари в цьому порядку.'); return; }
          if (!row.options.some(w => w.toLocaleLowerCase('uk') === value.toLocaleLowerCase('uk')) && custom.length >= 50) {
            setError('Для цієї пари вже збережено 50 власних слів.'); return;
          }
          const existing = row.options.find(w => w.toLocaleLowerCase('uk') === value.toLocaleLowerCase('uk'));
          if (existing) onChoose(existing); else onAdd(value);
          setWord(''); setError('');
        }}>Додати й обрати</button>
        {error && <p className="field-error">{error}</p>}
      </details>
    </div>
    <div className="solve-pair-formula">
      {row.formula ? <>
        <span className="solve-formula-label">{row.algType === 'algorithm' ? 'Алгоритм' : 'Комутатор'}:</span>
        <code className="solve-formula-code">{row.formula}</code>
      </> : <p className="muted solve-formula-missing">{missingFormulaText(piece)}</p>}
    </div>
  </div>;
}

export default function SolveLog({ progress, apiKey, cloudAccount, cloudToken, openSettings, onAddWord }: Props) {
  const [draft, setDraft] = useState<Solve>(newSolve);
  const [records, setRecords] = useState<Solve[]>([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'OK' | 'DNF'>('all');
  useEffect(() => {
    let live = true;
    void loadSolves().then(list => { if (live) setRecords(list); }).catch(e => {
      if (live) { setError(true); setMessage(e instanceof Error ? e.message : 'Не вдалося прочитати скрамбли.'); }
    });
    return () => { live = false; };
  }, []);
  const edges = useMemo(() => pairRows('edges', draft.edges, progress, draft.selections), [draft.edges, draft.selections, progress]);
  const corners = useMemo(() => pairRows('corners', draft.corners, progress, draft.selections), [draft.corners, draft.selections, progress]);
  const parsedEdges = parsePairs(draft.edges);
  const parsedCorners = parsePairs(draft.corners);
  const filtered = records.filter(r => (filter === 'all' || r.result === filter) &&
    [r.scramble, r.edges, r.corners, r.time, r.date, ...r.stories.map(s => s.text)]
      .join(' ').toLocaleLowerCase('uk').includes(query.toLocaleLowerCase('uk')));

  function change(patch: Partial<Solve>) {
    setDraft(old => ({ ...old, ...patch })); setDirty(true);
  }
  function notify(text: string, failed = false) { setMessage(text); setError(failed); }
  function changePairs(piece: Piece, value: string) {
    const selections = Object.fromEntries(Object.entries(draft.selections).filter(([k]) => !k.startsWith(piece + ':')));
    change({ [piece]: value, selections });
    if (draft.stories.length) notify('Пари змінено. Перевірте відповідність наявних історій.');
  }
  function choose(row: PairRow, value: string) { change({ selections: { ...draft.selections, [row.key]: value } }); }
  function loadDraft(record: Solve) {
    if (dirty && !window.confirm('Відкинути незбережені зміни?')) return;
    setDraft(structuredClone(record)); setDirty(false); notify('Запис відкрито для редагування.');
  }
  function startNew() {
    if (dirty && !window.confirm('Відкинути незбережені зміни?')) return;
    setDraft(newSolve()); setDirty(false); notify('Новий запис.');
  }
  function changeStory(id: string, patch: Partial<Story>) {
    setDraft(old => ({ ...old, stories: old.stories.map(s => s.id === id ? { ...s, ...patch } : s) }));
    setDirty(true);
  }
  async function save() {
    if (parsedEdges.invalid || parsedCorners.invalid) { notify('У парах є непідтримувані символи.', true); return; }
    if (!draft.scramble.trim() && !edges.length && !corners.length) { notify('Введіть скрамбл або пари.', true); return; }
    const selections = Object.fromEntries([...edges, ...corners].filter(r => r.selected).map(r => [r.key, r.selected]));
    const record = { ...draft, selections };
    setBusy('save');
    try {
      await saveSolve(record);
      setRecords(await loadSolves()); setDraft(record); setDirty(false); notify('Скрамбл збережено.');
    } catch (e) { notify(e instanceof Error ? e.message : 'Не вдалося зберегти запис.', true); }
    finally { setBusy(''); }
  }
  async function remove(id: string) {
    if (!window.confirm('Видалити цей збережений скрамбл разом з історіями та картинками?')) return;
    setBusy('delete');
    try {
      await deleteSolve(id); setRecords(await loadSolves());
      if (draft.id === id) { setDraft(newSolve()); setDirty(false); }
      notify('Запис видалено.');
    } catch (e) { notify(e instanceof Error ? e.message : 'Не вдалося видалити запис.', true); }
    finally { setBusy(''); }
  }
  async function makeStories(scope: Scope) {
    const rows = storyRows(scope, edges, corners);
    if (scope !== 'corners' && parsedEdges.invalid) { notify('У полі пар ребер є непідтримувані символи.', true); return; }
    if (scope !== 'edges' && parsedCorners.invalid) { notify('У полі пар кутів є непідтримувані символи.', true); return; }
    if (!rows.length) {
      notify(scope === 'edges' ? 'Введіть хоча б одну повну пару ребер.' :
        scope === 'corners' ? 'Введіть хоча б одну повну пару кутів.' : 'Введіть хоча б одну пару ребер або кутів.', true);
      return;
    }
    if (rows.some(row => !row.selected.trim())) {
      notify('Оберіть або додайте мнемонічне слово для кожної пари.', true); return;
    }
    if (!apiKey.trim()) { notify('Введіть ключ Gemini у налаштуваннях.', true); return; }
    if (rows.length > 500 || draft.stories.length > 27) { notify('Забагато пар або історій у записі.', true); return; }
    setBusy('stories'); notify('Gemini створює історії…');
    try {
      const stories = await generateStories(apiKey, scope, rows);
      setDraft(old => ({ ...old, stories: [...old.stories, ...stories],
        primaryStoryId: old.primaryStoryId ?? stories[0].id }));
      setDirty(true); notify('Історії додано. Збережіть скрамбл, щоб залишити їх.');
    } catch (e) { notify(e instanceof Error ? e.message : 'Не вдалося створити історії.', true); }
    finally { setBusy(''); }
  }
  async function makePrompt(story: Story) {
    if (!apiKey.trim()) { notify('Введіть ключ Gemini у налаштуваннях.', true); return; }
    setBusy(story.id); notify('Gemini готує англійський промпт…');
    try { changeStory(story.id, { prompt: await storyImagePrompt(apiKey, story) }); notify('Промпт готовий.'); }
    catch (e) { notify(e instanceof Error ? e.message : 'Не вдалося створити промпт.', true); }
    finally { setBusy(''); }
  }
  async function makeImage(story: Story) {
    if (!cloudAccount.trim() || !cloudToken.trim()) { notify('Введіть Cloudflare Account ID і токен у налаштуваннях.', true); return; }
    if (!story.prompt?.trim() && !apiKey.trim()) { notify('Для підготовки промпту потрібен ключ Gemini.', true); return; }
    setBusy(story.id); notify('Готується ілюстрація…');
    try {
      const prompt = story.prompt?.trim() || await storyImagePrompt(apiKey, story);
      changeStory(story.id, { prompt });
      const image = await generateCloudflareImage(cloudAccount, cloudToken, '', prompt);
      changeStory(story.id, { prompt, image });
      notify('Картинку додано. Збережіть скрамбл.');
    } catch (e) { notify(e instanceof Error ? e.message : 'Не вдалося створити картинку.', true); }
    finally { setBusy(''); }
  }
  function renderPairs(piece: Piece, rows: PairRow[], parsed: ReturnType<typeof parsePairs>) {
    return <div className="solve-pairs">
      <PairFormulaSequence piece={piece} rows={rows} />
      {rows.map(row => <PairWordPicker key={row.key + ':' + row.pair} piece={piece} row={row}
        custom={progress.solveWords?.[piece + ':' + row.pair] ?? []}
        onChoose={word => choose(row, word)}
        onAdd={word => { onAddWord(piece, row.pair, word); choose(row, word); }} />)}
      {parsed.parity && <p className="parity">Непарна літера / parity · {parsed.parity}</p>}
      {parsed.invalid && <p className="field-error">Непідтримувані символи: {parsed.invalid}</p>}
      {!rows.length && !parsed.parity && <p className="muted">Введіть пари {piece === 'edges' ? 'ребер' : 'кутів'}.</p>}
    </div>;
  }

  return <section className="solve-layout">
    <div className="panel solve-panel">
      <div className="detail-heading"><div><p className="eyebrow">BLINDFOLD SOLVE LOG</p><h2>Скрамбли</h2></div>
        <button className="outline" disabled={!!busy} onClick={startNew}>＋ Новий запис</button></div>
      {message && <p className={error ? 'field-error' : 'notice'} role={error ? 'alert' : 'status'}>{message}</p>}
      {error && /Gemini|Cloudflare|ключ|токен/.test(message) && <button className="text-button" onClick={openSettings}>До налаштувань</button>}
      <fieldset disabled={!!busy} className="solve-fields">
        <label className="field-label">Дата
          <input type="date" value={draft.date.slice(0, 10)} onChange={e => {
            if (e.target.value) change({ date: new Date(e.target.value + 'T12:00:00').toISOString() });
          }} />
        </label>
        <label className="field-label">Скрамбл
          <textarea rows={3} maxLength={10000} value={draft.scramble} placeholder="R U R′ …"
            onChange={e => change({ scramble: e.target.value })} />
        </label>
        <div className="scope-fields">
          <label className="field-label">Час
            <input value={draft.time} maxLength={100} placeholder="1:24.50" onChange={e => change({ time: e.target.value })} />
          </label>
          <label className="field-label">Результат
            <select value={draft.result} onChange={e => change({ result: e.target.value as Solve['result'] })}>
              <option value="">Без статусу</option><option value="OK">OK</option><option value="DNF">DNF</option>
            </select>
          </label>
        </div>
        {(['edges', 'corners'] as const).map(piece => <div className="solve-section" key={piece}>
          <label className="field-label">Пари {piece === 'edges' ? 'ребер' : 'кутів'}
            <textarea rows={2} maxLength={5000} value={draft[piece]} placeholder="АБ ВГ ДЕ"
              onChange={e => changePairs(piece, e.target.value)} />
          </label>
          {renderPairs(piece, piece === 'edges' ? edges : corners, piece === 'edges' ? parsedEdges : parsedCorners)}
        </div>)}
        <div className="solve-section">
          <h2>Історії</h2>
          <p className="muted">Для історії кутів достатньо лише пар кутів. Скрамбл, час і ребра необов’язкові.</p>
          <div className="solve-actions">{(['edges', 'corners', 'all'] as const).map(scope =>
            <button className="outline" key={scope} onClick={() => void makeStories(scope)}>
              Згенерувати історії · {scopeLabels[scope]}
            </button>)}</div>
          {draft.stories.map((story, i) => <article className="story-card" key={story.id}>
            <div className="detail-heading"><strong>{scopeLabels[story.scope]} · {i + 1}</strong>
              <button className="favorite" aria-pressed={draft.primaryStoryId === story.id}
                onClick={() => change({ primaryStoryId: story.id })}>{draft.primaryStoryId === story.id ? '★ Основна' : '☆ Зробити основною'}</button>
            </div>
            <label className="field-label">Текст історії
              <textarea rows={4} maxLength={12000} value={story.text}
                onChange={e => changeStory(story.id, { text: e.target.value, prompt: '' })} />
            </label>
            <p className="muted">{story.words.join(' → ')}</p>
            {story.image && <img className="story-image" src={story.image} alt="Ілюстрація історії" />}
            <details className="prompt-editor">
              <summary>Англійський промпт</summary>
              <label className="field-label">Промпт для Cloudflare
                <textarea rows={5} maxLength={2048} value={story.prompt ?? ''}
                  placeholder="Підготуйте промпт через Gemini"
                  onChange={e => changeStory(story.id, { prompt: e.target.value })} />
              </label>
              <button className="text-button" onClick={() => void makePrompt(story)}>Підготувати через Gemini</button>
            </details>
            <div className="solve-actions">
              <button className="outline" onClick={() => void makeImage(story)}>{story.image ? 'Перегенерувати картинку' : 'Згенерувати картинку'}</button>
              <button className="text-button danger" onClick={() => change({
                stories: draft.stories.filter(s => s.id !== story.id),
                primaryStoryId: draft.primaryStoryId === story.id ? null : draft.primaryStoryId,
              })}>Видалити історію</button>
            </div>
          </article>)}
        </div>
        <button className="primary" onClick={() => void save()}>Зберегти скрамбл</button>
        {dirty && <p className="muted">Є незбережені зміни.</p>}
      </fieldset>
    </div>
    <div className="panel solve-panel">
      <h2>Збережені скрамбли</h2>
      <div className="scope-fields">
        <input aria-label="Пошук скрамблів" placeholder="Пошук" value={query} onChange={e => setQuery(e.target.value)} />
        <select aria-label="Фільтр результату" value={filter} onChange={e => setFilter(e.target.value as typeof filter)}>
          <option value="all">Усі</option><option value="OK">OK</option><option value="DNF">DNF</option>
        </select>
      </div>
      {!filtered.length && <p className="muted">Записів не знайдено.</p>}
      {filtered.map(record => <details className="solve-record" key={record.id}>
        <summary>{record.date.slice(0, 10)} · {record.time || 'без часу'} · {record.result || '—'}</summary>
        <p>{record.scramble || 'Без запису скрамблу'}</p>
        <p className="muted">Ребра: {record.edges || '—'} · Кути: {record.corners || '—'}</p>
        {record.stories.map(s => <div key={s.id}>
          <p>{record.primaryStoryId === s.id ? '★ ' : ''}{s.text}</p>
          {s.image && <img className="story-image" src={s.image} alt="Ілюстрація історії" />}
        </div>)}
        <div className="solve-actions">
          <button className="outline" disabled={!!busy} onClick={() => loadDraft(record)}>Редагувати</button>
          <button className="text-button danger" disabled={!!busy} onClick={() => void remove(record.id)}>Видалити</button>
        </div>
      </details>)}
    </div>
  </section>;
}
