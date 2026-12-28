# Прогрес розробки (PROGRESS.md)

Трекер поетапної розробки **UFR 3-Style Trainer** (один етап = один коміт/тег).

## Статус етапів

| Етап | Статус | Тег | Короткий опис |
| --- | --- | --- | --- |
| Етап 0 | ✅ Завершено | `stage-0-scaffold` | Валідація `pairs-y2awmo.json`, структура проєкту, документація, `slice_collage.py`, промпти літери `А`, базовий Vite+React+TS+Tailwind каркас і CI |
| Етап 1 | ✅ Реалізовано, PR №1 | `stage-1-mvp` | MVP гри без картинок (вибір літери `А`–`Ш`, екран пари 2×2 з плейсхолдерами, підсвічування `highlightIndices`, формула, улюблена мнемоніка, експорт/імпорт JSON) |
| Етап 2 | ✅ Реалізовано, PR №2 | `stage-2-game-srs` | Бліц-режим із таймером, легкий локальний SM-2 («На повторення сьогодні»), реверс-квіз, статистика |
| Етап 3 | ✅ 18 колажів і 72 тайли підключено | `stage-3-images-A` | Нарізання та підключення оптимізованих WebP-картинок для літери `А` (`UBL`) |
| Етап 4 | ✅ APK зібрано в CI | — | Capacitor + GitHub Actions збірка debug `.apk` та поступове додавання картинок для літер `Б`–`Ш` |

---

## Етап 0 — `stage-0-scaffold`

### Що зроблено
- Перевірено Git-стан та налаштування репозиторію (`Private`, гілка `main`).
- Провалідовано вихідний `pairs-y2awmo.json` (файл залишено read-only без змін):
  - `21` літера, `8` кутів, `378` унікальних пар (`id` `1..378`, усі `slug` унікальні), `1 511` мнемонік (`1 134` слова + `377` персонажів).
  - `DFR_LDF` (`УШ`, id 306) має рівно `3` слоти (без 4-го персонажа).
  - `371` `commutator` і `7` `algorithm`.
  - `0` не-ASCII шляхів або `slug`, `0` помилок меж `highlightIndices`.
  - Усі 70 відмінностей поля `gap` пояснюються тим, що `gap` рахує лише літери (без пробілів/дефісів) між двома виділеними індексами.
- Створено документацію: `ARCHITECTURE.md`, `PROGRESS.md`, `README.md`.
- Створено скрипт нарізання колажів 2×2 у WebP: `scripts/slice_collage.py` (підтримує 4 тайли та спеціальний випадок `DFR_LDF` із 3 тайлами).
- Створено скрипт автоперевірки даних: `scripts/validate_data.py`.
- Створено набір із 18 промптів для генерації колажів літери `А` (`UBL`): `docs/IMAGE_PROMPTS_A.md` (із позначками авторського права для персонажів).
- Налаштовано базовий каркас **Vite + React + TypeScript + Tailwind CSS v4** (`base: './'`, темна тема, mobile-first порожній стартовий екран).
- Налаштовано GitHub Actions workflow `.github/workflows/ci.yml` (валідація JSON + перевірка типів + веб-збірка; без обов'язкового падіння на GitHub Pages для приватного репозиторію).

### Створені файли
- `.gitignore`
- `.github/workflows/ci.yml`
- `ARCHITECTURE.md`
- `PROGRESS.md`
- `README.md`
- `docs/IMAGE_PROMPTS_A.md`
- `scripts/slice_collage.py`
- `scripts/validate_data.py`
- `index.html`
- `package.json`
- `package-lock.json`
- `tsconfig.json`
- `tsconfig.app.json`
- `tsconfig.node.json`
- `vite.config.ts`
- `src/index.css`
- `src/main.tsx`
- `src/App.tsx`
- `src/vite-env.d.ts`

### Що перевірено
- `python3 scripts/validate_data.py` — успішно (0 помилок).
- `python3 -m py_compile scripts/slice_collage.py` + smoke-тест нарізання 2×2 (4 тайли та 3 тайли для `DFR_LDF`) — успішно.
- `npm run build` (включно з `tsc -b`) — успішно без помилок.
- `pairs-y2awmo.json` не змінено.

### Як відкотити цей етап
```bash
# Варіант 1: безпечний відкат через revert (зберігає історію)
git revert --no-commit stage-0-scaffold..HEAD && git commit -m "chore: revert stage-0-scaffold"

# Варіант 2: жорстке повернення до стану ДО Етапу 0 (коміт 850a203 — лише pairs-y2awmo.json)
git checkout main
git reset --hard 850a203
```

### Наступний крок
**Етап 1 (`stage-1-mvp`)** — створити окрему гілку `feat/stage-1-mvp`, реалізувати MVP-інтерфейс гри без картинок (вибір літери `А`–`Ш`, екран пари з сіткою 2×2 і плейсхолдерами, кольорове виділення за `highlightIndices`, формула 3-Style і тип `algorithm`/`commutator`, вибір улюбленої мнемоніки, експорт/імпорт JSON-бекапу).

## Етап 1 — MVP

У гілці `feat/stage-1-mvp` реалізовано вибір літери й пари, картки 2×2, виділення літер, формули, улюблені мнемоніки та JSON-бекап із перевіркою імпорту. Веб-збірку та перевірку даних успішно виконано в CI. Злиття PR №1 очікується.

## Етап 2 — практика

У гілці `feat/stage-2-game-srs` додано бліц на 30 секунд, реверс-квіз, самоперевірку з локальним розкладом SM-2 та статистику. Результати й розклад входять до JSON-бекапу. Локально пройдено `npm run build` і `python scripts/validate_data.py`. Зміни представлені в PR №2 разом із MVP.

## Етапи 3–4 — поточний стан

У гілці `feat/stage-4-android` додано індексацію і показ WebP, плейсхолдери, конфігурацію Capacitor, експорт JSON через системне меню Android та workflow debug APK. Інструкції містяться в [IMAGE_ASSETS.md](docs/IMAGE_ASSETS.md) та [ANDROID.md](docs/ANDROID.md).

Вебзбірка, валідація даних, `cap add android` і `cap sync android` пройшли локально. 18 колажів літери А нарізано й підключено. Збірка APK успішно пройшла в [GitHub Actions](https://github.com/PatrickH3/3BLD_Mnemonic_And_Formulas_Learning/actions/runs/52260936975), артефакт `app-debug-apk`. Зміни представлені в PR №3.

## Ілюстрації літери А

Нарізано 18 наданих PNG-колажів у 72 WebP-тайли. Оптимізовані колажі збережено у `public/images/collages/UBL`, тайли — у `public/images/UBL`. Індекс містить 72 зображення. Вебзбірку перевірено локально.
