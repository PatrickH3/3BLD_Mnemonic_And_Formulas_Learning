export default function App() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-6 py-10 text-center">
      <div className="w-full rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-lg">
        <p className="text-xs font-medium tracking-widest text-amber-400 uppercase">
          Етап 0 • Каркас
        </p>
        <h1
          className="mt-2 font-bold tracking-tight text-zinc-100"
          style={{ fontSize: 'clamp(1.5rem, 1.1rem + 2vw, 2rem)' }}
        >
          UFR 3-Style Trainer
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-zinc-400">
          Тренажер кутових мнемонік (кубик Рубіка 3×3 наосліп). Базова конфігурація готова —
          екран вибору літер і карток буде додано на Етапі 1.
        </p>
        <dl className="mt-5 grid grid-cols-3 gap-2 border-t border-zinc-800 pt-4 text-xs">
          <div>
            <dt className="text-zinc-500">Літер</dt>
            <dd className="mt-0.5 text-base font-semibold text-zinc-100">21</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Пар</dt>
            <dd className="mt-0.5 text-base font-semibold text-zinc-100">378</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Мнемонік</dt>
            <dd className="mt-0.5 text-base font-semibold text-zinc-100">1 511</dd>
          </div>
        </dl>
      </div>
    </main>
  );
}
