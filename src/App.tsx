import { useCallback, useEffect, useRef, useState } from 'react';
import SolveLog from './SolveJournal';
import { loadSolves, parseSolves, replaceSolves } from './solveLog';
import type { Piece as SolvePiece } from './solveLog';
import { Capacitor } from '@capacitor/core';
import { allMnemonics, customMnemonic, favoriteWords, lettersFor, pairsFor, pairById, loadProgress, parseProgress, resetProgress, storageKey, toggleFavorite } from './model';
import type { Attempt, Mnemonic, Pair, Piece, Progress } from './model';
import Training from './Training';
import MnemonicImage, { hasBundledImage } from './MnemonicImage';
import { schedule } from './studyLogic';
import { imagePrompt } from './geminiImages';
import { generateCloudflareImage } from './cloudflareImages';
import { deleteImage, exportImages, imageKey, imageKeys, parseImages, replaceImages, saveImage } from './imageStore';
import { LetterFace, MarkedText, PairMark, letterStyle, lettersByColor } from './stickers';
import TimerScreen from './timer/TimerScreen';
import TimerJournal from './timer/TimerJournal';

const secretsKey = 'ufr-3style-secrets-v1';
function loadSecrets(): { apiKey: string; cloudAccount: string; cloudToken: string } {
  try {
    const raw = localStorage.getItem(secretsKey);
    if (!raw) return { apiKey: '', cloudAccount: '', cloudToken: '' };
    const obj = JSON.parse(raw) as Record<string, unknown>;
    const text = (key: string) => typeof obj[key] === 'string' ? obj[key] as string : '';
    return { apiKey: text('apiKey'), cloudAccount: text('cloudAccount'), cloudToken: text('cloudToken') };
  } catch {
    return { apiKey: '', cloudAccount: '', cloudToken: '' };
  }
}

function AddMnemonic({ pair, options, onAdd }: { pair: Pair; options: Mnemonic[]; onAdd: (m: Mnemonic) => void }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  return <form className="add-mnemonic" onSubmit={event => {
    event.preventDefault();
    try {
      if (options.some(m => m.text.toLocaleLowerCase('uk') === text.trim().toLocaleLowerCase('uk'))) throw new Error('Ця мнемоніка вже є в парі.');
      const slot = Math.max(4, ...options.map(m => m.slot)) + 1;
      onAdd(customMnemonic(pair, text, slot));
      setText('');
      setError('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Не вдалося додати слово.'); }
  }}>
    <label className="field-label">Власна мнемоніка
      <input value={text} onChange={e => setText(e.target.value)} maxLength={80}
        placeholder={`Слово для «${pair.pair}»`} required />
    </label>
    <button className="primary" type="submit">＋ Додати</button>
    {error && <p className="field-error" role="alert">{error}</p>}
    <p className="muted">Літери <LetterFace piece={pair.piece} letter={pair.l1} /> і <LetterFace piece={pair.piece} letter={pair.l2} /> мають бути у слові в цьому порядку.</p>
  </form>;
}

export default function App() {
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [piece, setPiece] = useState<Piece>(() => {
    const saved = progress.lastPairId === null ? undefined : pairById.get(progress.lastPairId);
    return saved?.piece ?? 'corners';
  });
  const [letter, setLetter] = useState(() => {
    const saved = progress.lastPairId === null ? undefined : pairById.get(progress.lastPairId);
    return saved?.l1 ?? lettersFor(saved?.piece ?? 'corners')[0].letter;
  });
  const [selectedId, setSelectedId] = useState<number | null>(progress.lastPairId);
  const [screen, setScreen] = useState<'timer' | 'journal' | 'learn' | 'training' | 'solves' | 'settings'>('timer');
  const [menuOpen, setMenuOpen] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [byColor, setByColor] = useState(false);
  const [notice, setNotice] = useState('');
  const [resetPiece, setResetPiece] = useState<Piece>('corners');
  const [resetScope, setResetScope] = useState('all');
  const [trainingVersion, setTrainingVersion] = useState(0);
  const [resetEvent, setResetEvent] = useState<{ scope: string; piece: Piece; serial: number } | null>(null);
  const savedSecrets = loadSecrets();
  const [cloudAccount, setCloudAccount] = useState(savedSecrets.cloudAccount);
  const [cloudToken, setCloudToken] = useState(savedSecrets.cloudToken);
  const [apiKey, setApiKey] = useState(savedSecrets.apiKey);
  const [generatedKeys, setGeneratedKeys] = useState<Set<string>>(new Set());
  const [generating, setGenerating] = useState<string | null>(null);
  const [promptDrafts, setPromptDrafts] = useState<Record<string, string>>({});
  const [imageMessage, setImageMessage] = useState('');
  const [imageFeedback, setImageFeedback] = useState<{ key: string; message: string; error: boolean } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const alphabet = lettersFor(piece);
  const onTimerRunning = useCallback((running: boolean) => setTimerRunning(running), []);
  const sections = [
    { id: 'timer', label: 'Таймер' },
    { id: 'journal', label: 'Журнал' },
    { id: 'learn', label: 'Навчання' },
    { id: 'training', label: 'Практика' },
    { id: 'solves', label: 'Журнал 3BLD' },
    { id: 'settings', label: 'Налаштування' },
  ] as const;
  function openSection(id: typeof sections[number]['id']) {
    setScreen(id);
    setMenuOpen(false);
    setNotice('');
  }
  const resetLetters = lettersFor(resetPiece);
  const visiblePairs = pairsFor(piece).filter(pair => pair.l1 === letter);
  const selected = visiblePairs.find(pair => pair.id === selectedId) ?? visiblePairs[0];

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(progress)); }
    catch { setNotice('Не вдалося зберегти прогрес на цьому пристрої. Експортуйте резервну копію.'); }
  }, [progress]);
  useEffect(() => {
    try { localStorage.setItem(secretsKey, JSON.stringify({ apiKey, cloudAccount, cloudToken })); }
    catch { setNotice('Не вдалося зберегти ключі на цьому пристрої.'); }
  }, [apiKey, cloudAccount, cloudToken]);
  useEffect(() => {
    let cancelled = false;
    void imageKeys().then(keys => { if (!cancelled) setGeneratedKeys(new Set(keys)); }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  function addSolveWord(solvePiece: SolvePiece, pair: string, word: string) {
    const key = solvePiece + ':' + pair;
    setProgress(old => {
      const words = old.solveWords?.[key] ?? [];
      if (words.some(w => w.toLocaleLowerCase('uk') === word.toLocaleLowerCase('uk'))) return old;
      return { ...old, solveWords: { ...old.solveWords, [key]: [...words, word].slice(0, 50) } };
    });
  }

  function choosePiece(next: Piece) {
    const nextLetters = lettersFor(next);
    const nextLetter = nextLetters.some(item => item.letter === letter) ? letter : nextLetters[0].letter;
    const first = pairsFor(next).find(item => item.l1 === nextLetter);
    setPiece(next);
    setLetter(nextLetter);
    setSelectedId(first?.id ?? null);
    if (first) setProgress(old => ({ ...old, lastPairId: first.id }));
  }
  function chooseLetter(value: string) {
    const first = pairsFor(piece).find(item => item.l1 === value);
    setLetter(value);
    setSelectedId(first?.id ?? null);
    if (first) setProgress(old => ({ ...old, lastPairId: first.id }));
  }
  function choosePair(id: number) {
    setSelectedId(id);
    setProgress(old => ({ ...old, lastPairId: id }));
  }
  function favorite(word: string) {
    if (!selected) return;
    setProgress(old => toggleFavorite(old, selected.id, word));
  }
  function setFavorite(id: number, word: string) {
    setProgress(old => toggleFavorite(old, id, word));
  }
  function addCustom(m: Mnemonic) {
    if (!selected) return;
    setProgress(old => ({ ...old, custom: { ...old.custom, [selected.id]: [...(old.custom?.[selected.id] ?? []), m] } }));
  }
  async function removeCustom(slot: number) {
    if (!selected || !window.confirm('Видалити цю власну мнемоніку?')) return;
    const key = imageKey(selected.id, slot);
    try {
      if (generatedKeys.has(key)) {
        await deleteImage(key);
        setGeneratedKeys(old => { const next = new Set(old); next.delete(key); return next; });
      }
    } catch (error) { setImageMessage(error instanceof Error ? error.message : 'Не вдалося видалити картинку.'); return; }
    setProgress(old => {
      const removed = (old.custom?.[selected.id] ?? []).find(item => item.slot === slot)?.text;
      const key = String(selected.id);
      const kept = (old.favorites[key] ?? []).filter(word => word !== removed);
      const favorites = { ...old.favorites };
      if (kept.length) favorites[key] = kept;
      else delete favorites[key];
      return { ...old, favorites, custom: { ...old.custom, [selected.id]: (old.custom?.[selected.id] ?? []).filter(item => item.slot !== slot) } };
    });
  }
  async function makeImage(pairId: number, mnemonic: Mnemonic) {
    if (!cloudAccount.trim() || !cloudToken.trim()) {
      setScreen('settings'); setNotice('Введіть Cloudflare Account ID і токен для картинок.'); return;
    }
    const key = imageKey(pairId, mnemonic.slot);
    const prompt = (promptDrafts[key] ?? imagePrompt(mnemonic.text)).trim();
    if (!prompt || prompt.length > 2048) { setImageFeedback({ key, message: 'Промпт має містити від 1 до 2048 символів.', error: true }); return; }
    setGenerating(key);
    setImageFeedback({ key, message: 'Генерація може тривати до кількох хвилин.', error: false });
    try {
      const data = await generateCloudflareImage(cloudAccount, cloudToken, mnemonic.text, prompt);
      await saveImage(key, data);
      setGeneratedKeys(old => new Set([...old, key]));
      setImageFeedback({ key, message: 'Картинку збережено на цьому пристрої.', error: false });
    } catch (error) {
      setImageFeedback({ key, message: error instanceof Error ? error.message : 'Не вдалося створити картинку.', error: true });
    } finally { setGenerating(null); }
  }
  async function removeImage(pairId: number, slot: number) {
    if (!window.confirm('Видалити згенеровану картинку?')) return;
    const key = imageKey(pairId, slot);
    try {
      await deleteImage(key);
      setGeneratedKeys(old => { const next = new Set(old); next.delete(key); return next; });
      setImageMessage('Картинку видалено.');
    } catch (error) { setImageMessage(error instanceof Error ? error.message : 'Не вдалося видалити картинку.'); }
  }
  function resetReviews() {
    const scope = resetScope === 'all' ? 'усіх карток' : `літери «${resetScope}»`;
    if (!window.confirm(`Скинути повторення та статистику для ${scope}? Улюблені й власні мнемоніки залишаться.`)) return;
    setProgress(old => resetProgress(old, resetScope, resetPiece));
    setResetEvent(old => ({ scope: resetScope, piece: resetPiece, serial: (old?.serial ?? 0) + 1 }));
    setNotice('Прогрес повторень скинуто.');
  }
  function recordAnswer(answer: Attempt, quality: number) {
    setProgress(old => ({
      ...old,
      reviews: { ...old.reviews, [answer.pairId]: schedule(old.reviews?.[answer.pairId], quality, answer.at) },
      attempts: [...(old.attempts ?? []), answer].slice(-2000),
    }));
  }
  async function exportBackup() {
    let backup: string;
    try { backup = JSON.stringify({ ...progress, generatedImages: await exportImages(), solves: await loadSolves() }, null, 2); }
    catch (error) { setNotice(error instanceof Error ? error.message : 'Не вдалося підготувати копію.'); return; }
    if (Capacitor.isNativePlatform()) {
      try {
        const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
        const { Share } = await import('@capacitor/share');
        const file = await Filesystem.writeFile({
          path: 'ufr-3style-backup.json', data: backup,
          directory: Directory.Cache, encoding: Encoding.UTF8,
        });
        await Share.share({ title: 'Резервна копія UFR', url: file.uri, dialogTitle: 'Зберегти резервну копію' });
      } catch {
        setNotice('Експорт не завершено. Спробуйте ще раз.');
      }
      return;
    }
    const blob = new Blob([backup], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ufr-3style-backup.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice('Резервну копію підготовлено.');
  }
  async function importBackup(file?: File) {
    if (!file) return;
    try {
      const raw: unknown = JSON.parse(await file.text());
      const imported = parseProgress(raw);
      const images = parseImages((raw as Record<string, unknown>).generatedImages, imported);
      const solves = parseSolves((raw as Record<string, unknown>).solves);
      if (!window.confirm('Замінити поточний прогрес даними з резервної копії?')) return;
      await replaceImages(images);
      await replaceSolves(solves);
      setGeneratedKeys(new Set(Object.keys(images)));
      setProgress(imported);
      setResetEvent(null);
      setTrainingVersion(v => v + 1);
      const pair = imported.lastPairId === null ? undefined : pairById.get(imported.lastPairId);
      const nextPiece = pair?.piece ?? 'corners';
      setPiece(nextPiece);
      setLetter(pair?.l1 ?? lettersFor(nextPiece)[0].letter);
      setSelectedId(imported.lastPairId);
      setNotice('Прогрес імпортовано.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Не вдалося прочитати файл.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return <main className={screen === 'timer' ? (timerRunning ? 'shell timer-focus' : 'shell timer-home') : 'shell'}>
    {screen !== 'timer' && !timerRunning && <header className="topbar">
      <button type="button" className="menu-button" aria-label="Меню" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      <div>
        <p className="eyebrow">Тренажер для Блайнду</p>
        <h1>{sections.find(item => item.id === screen)?.label ?? 'Таймер'}</h1>
      </div>
    </header>}
    {menuOpen && <div className="drawer-backdrop" onClick={() => setMenuOpen(false)}>
      <nav className="drawer" aria-label="Розділи" onClick={event => event.stopPropagation()}>
        {sections.map(item => <button key={item.id} type="button" className={screen === item.id ? 'nav-item drawer-item active' : 'nav-item drawer-item'}
          aria-current={screen === item.id ? 'page' : undefined} onClick={() => openSection(item.id)}>{item.label}</button>)}
        <a className="version-link drawer-version" href="/UFR-3-Style-Trainer-1.1.apk" download="UFR-3-Style-Trainer-1.1.apk">Завантажити версію 1.1</a>
      </nav>
    </div>}
    {notice && <p className="notice" role="status">{notice}</p>}
    <div className="timer-slot" hidden={screen !== 'timer'}><TimerScreen enabled={screen === 'timer'} onRunning={onTimerRunning} progress={progress} onFavorite={setFavorite} onOpenMenu={() => setMenuOpen(true)} onOpenJournal={() => openSection('journal')} /></div>
    <div hidden={screen !== 'journal'}><TimerJournal progress={progress} onFavorite={setFavorite} /></div>
    <div hidden={screen !== 'solves'}><SolveLog key={trainingVersion} progress={progress} apiKey={apiKey}
      cloudAccount={cloudAccount} cloudToken={cloudToken} onAddWord={addSolveWord} openSettings={() => { setScreen('settings'); setNotice(''); }} /></div>
    <div hidden={screen !== 'training'}><Training key={trainingVersion} progress={progress} onRecord={recordAnswer} generatedKeys={generatedKeys}
      active={screen === 'training'} resetEvent={resetEvent} /></div>
    {screen === 'settings' ? <section className="panel settings">
      <div className="gemini-settings">
        <h2>Gemini · текст</h2>
        <label className="field-label">Ключ Gemini API
          <input type="password" autoComplete="off" value={apiKey} onChange={e => setApiKey(e.target.value)}
            placeholder="Вставте ключ API" />
        </label>
        <p>Gemini створює історії та англійські промпти для картинок. Ключ лишається на цьому пристрої після виходу.</p>
        {apiKey && <button className="text-button" onClick={() => setApiKey('')}>Очистити ключ</button>}
      </div>
      <div className="gemini-settings">
        <h2>Cloudflare · картинки</h2>
        <label className="field-label">Cloudflare Account ID
          <input value={cloudAccount} onChange={e => setCloudAccount(e.target.value)} placeholder="Account ID" autoComplete="off" />
        </label>
        <label className="field-label">Cloudflare API token
          <input type="password" value={cloudToken} onChange={e => setCloudToken(e.target.value)} placeholder="Вставте токен" autoComplete="off" />
        </label>
        <p>Cloudflare FLUX генерує картинки. Account ID і токен теж зберігаються на пристрої й не потрапляють у JSON-копію.</p>
        <a href="https://developers.cloudflare.com/workers-ai/get-started/rest-api/" target="_blank" rel="noreferrer">Інструкція Cloudflare</a>
        {(cloudAccount || cloudToken) && <button className="text-button" onClick={() => { setCloudAccount(''); setCloudToken(''); }}>Очистити поля</button>}
      </div>
      <h2>Резервна копія</h2>
      <p>Збережіть власні мнемоніки, картинки, улюблені та прогрес повторень у файл JSON.</p>
      <div className="actions">
        <button className="primary" onClick={() => void exportBackup()}>Експорт JSON</button>
        <button className="outline" onClick={() => fileRef.current?.click()}>Імпорт JSON</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden
          onChange={event => void importBackup(event.target.files?.[0])} />
      </div>
      <div className="reset-panel">
        <h2>Скинути повторення</h2>
        <label className="field-label">Що скидати
          <select value={resetPiece} onChange={e => { setResetPiece(e.target.value as Piece); setResetScope('all'); }}>
            <option value="corners">Кути</option>
            <option value="edges">Ребра</option>
          </select>
        </label>
        <label className="field-label">Розділ
          <select value={resetScope} onChange={e => setResetScope(e.target.value)}>
            <option value="all">Усі літери</option>{resetLetters.map(l => <option key={l.letter} value={l.letter}>Літера {l.letter}</option>)}
          </select>
        </label>
        <p>Видаляє розклад і статистику вибраних карток. Улюблені та власні слова залишаються.</p>
        <button className="outline danger" onClick={resetReviews}>Скинути прогрес</button>
      </div>
      <button className="text-button" onClick={() => openSection('timer')}>← До таймера</button>
    </section> : screen === 'learn' ? <>
      <section className="panel">
        <p className="eyebrow">01 · ВИБІР</p>
        <h2>{piece === 'edges' ? 'Ребра' : 'Кути'}</h2>
        <div className="segmented duo" aria-label="Кути чи ребра">
          {([{ id: 'corners', label: 'Кути' }, { id: 'edges', label: 'Ребра' }] as const).map(item =>
            <button key={item.id} className={piece === item.id ? 'active' : ''} aria-pressed={piece === item.id}
              onClick={() => choosePiece(item.id)}>{item.label}</button>)}
        </div>
        <p className="muted">{piece === 'edges' ? 'Буфер UF · 440 пар' : 'Буфер UFR · 378 пар'}</p>
        <div className="detail-heading">
          <h2>Перша літера</h2>
          <button type="button" className="outline" aria-pressed={byColor} onClick={() => setByColor(value => !value)}>
            {byColor ? 'За порядком' : 'За кольором'}
          </button>
        </div>
        {byColor ? <div className="letter-rows" aria-label="Перша літера">
          {lettersByColor(piece, alphabet).map(row => <div className="letter-row" key={row[0].letter}>
            {row.map(item => <button key={item.letter} className={letter === item.letter ? 'chip swatch active' : 'chip swatch'}
              style={letterStyle(piece, item.letter)} aria-pressed={letter === item.letter}
              onClick={() => chooseLetter(item.letter)}>{item.letter}</button>)}
          </div>)}
        </div> : <div className="letter-grid" aria-label="Перша літера">
          {alphabet.map(item => <button key={item.letter} className={letter === item.letter ? 'chip swatch active' : 'chip swatch'}
            style={letterStyle(piece, item.letter)} aria-pressed={letter === item.letter} onClick={() => chooseLetter(item.letter)}>{item.letter}</button>)}
        </div>}
      </section>
      <section className="panel">
        <p className="eyebrow">02 · ПАРИ</p>
        <h2 className="with-swatch">Пари з <LetterFace piece={piece} letter={letter} /></h2>
        <div className="pair-grid">
          {visiblePairs.map(pair => <button key={pair.id} className={selected?.id === pair.id ? 'chip pair-chip active' : 'chip pair-chip'}
            aria-pressed={selected?.id === pair.id} onClick={() => choosePair(pair.id)}>
            <PairMark piece={piece} text={pair.pair} star={favoriteWords(pair, progress).length > 0} />
          </button>)}
        </div>
      </section>
      {selected && <section className="panel detail">
        <p className="eyebrow">03 · МНЕМОНІКИ</p>
        <div className="detail-heading"><h2><PairMark piece={selected.piece} text={selected.pair} size="large" /></h2><span className="badge">{selected.algType === 'algorithm' ? 'Алгоритм' : 'Комутатор'}</span></div>
        <p className="formula">{selected.formula}</p>
        {imageMessage && <p className="notice" role="status">{imageMessage}</p>}
        <div className="cards">
          {allMnemonics(selected, progress).map(m => <article className="mnemonic" key={m.slot}>
            <MnemonicImage mnemonic={m} pairId={selected.id} generated={generatedKeys.has(imageKey(selected.id, m.slot))} />
            <div className="card-body">
              <p className="kind">{m.kind === 'custom' ? 'Власна' : m.kind === 'character' ? 'Персонаж' : 'Слово'}</p>
              <h3><MarkedText piece={selected.piece} l1={selected.l1} l2={selected.l2} text={m.text} marks={m.highlightIndices} /></h3>
              {m.description && <p className="description">{m.description}</p>}
              <button className="favorite" aria-pressed={favoriteWords(selected, progress).includes(m.text)}
                onClick={() => favorite(m.text)}>
                {favoriteWords(selected, progress).includes(m.text) ? '★ Улюблена' : '☆ Обрати'}
              </button>
              {!hasBundledImage(m) && <details className="prompt-editor">
                <summary>Промпт для генерації</summary>
                <label className="field-label">Повний опис для моделі
                  <textarea rows={9} maxLength={2048}
                    value={promptDrafts[imageKey(selected.id, m.slot)] ?? imagePrompt(m.text)}
                    onChange={e => {
                      const key = imageKey(selected.id, m.slot);
                      setPromptDrafts(old => ({ ...old, [key]: e.target.value }));
                    }} />
                </label>
                <p className="muted">Cloudflare генерує картинку. Українське слово перекладається англійською.</p>
                <button className="text-button" onClick={() => {
                  const key = imageKey(selected.id, m.slot);
                  setPromptDrafts(old => { const next = { ...old }; delete next[key]; return next; });
                }}>Відновити типовий промпт</button>
              </details>}
              {!hasBundledImage(m) && !generatedKeys.has(imageKey(selected.id, m.slot)) &&
                <button className="text-button" disabled={!!generating} onClick={() => void makeImage(selected.id, m)}>
                  {generating === imageKey(selected.id, m.slot) ? 'Генерується…' : '✧ Згенерувати картинку'}
                </button>}
              {imageFeedback?.key === imageKey(selected.id, m.slot) &&
                <p className={imageFeedback.error ? 'field-error' : 'muted'} role={imageFeedback.error ? 'alert' : 'status'}>{imageFeedback.message}</p>}
              {generatedKeys.has(imageKey(selected.id, m.slot)) && <>
                <button className="text-button" disabled={!!generating} onClick={() => void makeImage(selected.id, m)}>
                  {generating === imageKey(selected.id, m.slot) ? 'Генерується…' : 'Згенерувати повторно'}
                </button>
                <button className="text-button" disabled={!!generating} onClick={() => void removeImage(selected.id, m.slot)}>Видалити картинку</button>
              </>}
              {m.kind === 'custom' && <button className="text-button" disabled={!!generating} onClick={() => void removeCustom(m.slot)}>Видалити слово</button>}
            </div>
          </article>)}
        </div>
        <AddMnemonic key={selected.id} pair={selected} options={allMnemonics(selected, progress)} onAdd={addCustom} />
        <div className="actions navigation">
          <button className="outline" disabled={visiblePairs.indexOf(selected) <= 0}
            onClick={() => choosePair(visiblePairs[visiblePairs.indexOf(selected) - 1].id)}>← Попередня</button>
          <button className="outline" disabled={visiblePairs.indexOf(selected) >= visiblePairs.length - 1}
            onClick={() => choosePair(visiblePairs[visiblePairs.indexOf(selected) + 1].id)}>Наступна →</button>
        </div>
      </section>}
    </> : null}
  </main>;
}

