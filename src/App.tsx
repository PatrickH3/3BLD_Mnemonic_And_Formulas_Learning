import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { letters, pairs, pairById, loadProgress, parseProgress, storageKey } from './model';
import type { Attempt, Mnemonic, Progress } from './model';
import Training from './Training';
import MnemonicImage from './MnemonicImage';
import { schedule } from './studyLogic';

function Highlight({ mnemonic }: { mnemonic: Mnemonic }) {
  return <>{Array.from(mnemonic.text).map((char, index) =>
    mnemonic.highlightIndices.includes(index)
      ? <strong className={index === mnemonic.highlightIndices[0] ? 'first-mark' : 'second-mark'} key={index}>{char}</strong>
      : <span key={index}>{char}</span>
  )}</>;
}

export default function App() {
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [letter, setLetter] = useState(() => {
    const saved = progress.lastPairId === null ? undefined : pairById.get(progress.lastPairId);
    return saved?.l1 ?? letters[0].letter;
  });
  const [selectedId, setSelectedId] = useState<number | null>(progress.lastPairId);
  const [screen, setScreen] = useState<'learn' | 'training' | 'settings'>('learn');
  const [notice, setNotice] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const visiblePairs = pairs.filter(pair => pair.l1 === letter);
  const selected = visiblePairs.find(pair => pair.id === selectedId) ?? visiblePairs[0];

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(progress)); }
    catch { setNotice('Не вдалося зберегти прогрес на цьому пристрої. Експортуйте резервну копію.'); }
  }, [progress]);

  function chooseLetter(value: string) {
    const first = pairs.find(pair => pair.l1 === value);
    setLetter(value);
    setSelectedId(first?.id ?? null);
    if (first) setProgress(old => ({ ...old, lastPairId: first.id }));
  }
  function choosePair(id: number) {
    setSelectedId(id);
    setProgress(old => ({ ...old, lastPairId: id }));
  }
  function favorite(slot: number) {
    if (!selected) return;
    setProgress(old => {
      const favorites = { ...old.favorites };
      if (favorites[selected.id] === slot) delete favorites[selected.id];
      else favorites[selected.id] = slot;
      return { ...old, favorites, lastPairId: selected.id };
    });
  }
  function recordAnswer(answer: Attempt, quality: number) {
    setProgress(old => ({
      ...old,
      reviews: { ...old.reviews, [answer.pairId]: schedule(old.reviews?.[answer.pairId], quality, answer.at) },
      attempts: [...(old.attempts ?? []), answer].slice(-2000),
    }));
  }
  async function exportBackup() {
    if (Capacitor.isNativePlatform()) {
      try {
        const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
        const { Share } = await import('@capacitor/share');
        const file = await Filesystem.writeFile({
          path: 'ufr-3style-backup.json', data: JSON.stringify(progress, null, 2),
          directory: Directory.Cache, encoding: Encoding.UTF8,
        });
        await Share.share({ title: 'Резервна копія UFR', url: file.uri, dialogTitle: 'Зберегти резервну копію' });
      } catch {
        setNotice('Експорт не завершено. Спробуйте ще раз.');
      }
      return;
    }
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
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
      const imported = parseProgress(JSON.parse(await file.text()));
      if (!window.confirm('Замінити поточний прогрес даними з резервної копії?')) return;
      setProgress(imported);
      const pair = imported.lastPairId === null ? undefined : pairById.get(imported.lastPairId);
      setLetter(pair?.l1 ?? letters[0].letter);
      setSelectedId(imported.lastPairId);
      setNotice('Прогрес імпортовано.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Не вдалося прочитати файл.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return <main className="shell">
    <header className="topbar">
      <div><p className="eyebrow">КУБИК РУБІКА · 3×3</p><h1>UFR 3-Style</h1></div>
      <nav className="actions" aria-label="Розділи">
        {([{ id: 'learn', label: 'Навчання' }, { id: 'training', label: 'Практика' }, { id: 'settings', label: 'Налаштування' }] as const).map(item =>
          <button key={item.id} className={screen === item.id ? 'chip active' : 'outline'}
            aria-current={screen === item.id ? 'page' : undefined} onClick={() => { setScreen(item.id); setNotice(''); }}>{item.label}</button>)}
      </nav>
    </header>
    {notice && <p className="notice" role="status">{notice}</p>}
    {screen === 'training' ? <Training progress={progress} onRecord={recordAnswer} /> : screen === 'settings' ? <section className="panel settings">
      <h2>Резервна копія</h2>
      <p>Збережіть улюблені мнемоніки й останню пару у файл JSON або відновіть їх із копії.</p>
      <div className="actions">
        <button className="primary" onClick={() => void exportBackup()}>Експорт JSON</button>
        <button className="outline" onClick={() => fileRef.current?.click()}>Імпорт JSON</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden
          onChange={event => void importBackup(event.target.files?.[0])} />
      </div>
    </section> : <>
      <section className="panel">
        <p className="eyebrow">01 · ВИБІР</p>
        <h2>Перша літера</h2>
        <div className="letter-grid" aria-label="Перша літера">
          {letters.map(item => <button key={item.letter} className={letter === item.letter ? 'chip active' : 'chip'}
            aria-pressed={letter === item.letter} onClick={() => chooseLetter(item.letter)}>{item.letter}</button>)}
        </div>
      </section>
      <section className="panel">
        <p className="eyebrow">02 · ПАРИ</p>
        <h2>Пари з «{letter}»</h2>
        <div className="pair-grid">
          {visiblePairs.map(pair => <button key={pair.id} className={selected?.id === pair.id ? 'chip active' : 'chip'}
            aria-pressed={selected?.id === pair.id} onClick={() => choosePair(pair.id)}>
            {pair.pair}{progress.favorites[pair.id] ? ' ★' : ''}
          </button>)}
        </div>
      </section>
      {selected && <section className="panel detail">
        <p className="eyebrow">03 · МНЕМОНІКИ</p>
        <div className="detail-heading"><h2>{selected.pair}</h2><span className="badge">{selected.algType === 'algorithm' ? 'Алгоритм' : 'Комутатор'}</span></div>
        <p className="formula">{selected.formula}</p>
        <div className="cards">
          {selected.mnemonics.map(m => <article className="mnemonic" key={m.slot}>
            <MnemonicImage mnemonic={m} />
            <div className="card-body">
              <p className="kind">{m.kind === 'character' ? 'Персонаж' : 'Слово'}</p>
              <h3><Highlight mnemonic={m} /></h3>
              {m.description && <p className="description">{m.description}</p>}
              <button className="favorite" aria-pressed={progress.favorites[selected.id] === m.slot}
                onClick={() => favorite(m.slot)}>
                {progress.favorites[selected.id] === m.slot ? '★ Улюблена' : '☆ Обрати'}
              </button>
            </div>
          </article>)}
        </div>
        <div className="actions navigation">
          <button className="outline" disabled={visiblePairs.indexOf(selected) <= 0}
            onClick={() => choosePair(visiblePairs[visiblePairs.indexOf(selected) - 1].id)}>← Попередня</button>
          <button className="outline" disabled={visiblePairs.indexOf(selected) >= visiblePairs.length - 1}
            onClick={() => choosePair(visiblePairs[visiblePairs.indexOf(selected) + 1].id)}>Наступна →</button>
        </div>
      </section>}
    </>}
  </main>;
}

