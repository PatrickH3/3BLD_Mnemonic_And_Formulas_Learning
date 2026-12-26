# UFR 3-Style Trainer (Українська мова)

Офлайн Android-додаток у форматі інтерактивної гри для вивчення кутових мнемонік **UFR 3-Style** (кубик Рубіка 3×3 наосліп).

Увесь код, документація та хмарні збірки живуть у GitHub — працювати можна повністю з телефона без локального ПК.

## Статус проєкту

Поточний етап: **Етап 0 (`stage-0-scaffold`)** — підготовлено структуру, валідацію даних, скрипт нарізання колажів, промпти для літери `А` (`UBL`), базовий каркас Vite + React + TS + Tailwind та CI-перевірку.

Деталі етапів і прогресу — у файлі [`PROGRESS.md`](PROGRESS.md).  
Архітектура та структура даних — у файлі [`ARCHITECTURE.md`](ARCHITECTURE.md).

## Як завантажити Android `.apk` з GitHub Actions

> Збірка `.apk` буде додана на **Етапі 4** (через Capacitor).

1. Відкрийте вкладку **Actions** у цьому репозиторії на GitHub.
2. Оберіть останній успішний запуск workflow збірки Android APK (із зеленою галочкою).
3. Прогорніть сторінку вниз до розділу **Artifacts**.
4. Натисніть на архів із `.apk` (наприклад, `app-debug-apk`), щоб завантажити `.zip`.
5. Розпакуйте архів на телефоні та встановіть `.apk` (може знадобитися дозвіл «Встановлювати з невідомих джерел»).
6. Перед оновленням APK не забувайте робити **Експорт бекапу JSON** у Налаштуваннях додатка (буде додано на Етапі 1), щоб зберегти свій прогрес.

## Як перевірити статус веб-збірки

Після кожного push або pull request у гілку `main` запускається workflow **CI (Validate & Web Build)** у вкладці **Actions**:
- перевіряє `pairs-y2awmo.json` (`scripts/validate_data.py`);
- перевіряє типи TypeScript та виконує продакшн-збірку Vite (`npm run build`).

> Репозиторій є **Private**, тому автоматичний деплой на GitHub Pages не є обов'язковим і не ламає CI, якщо Pages вимкнено.

## Як відкотити версію (через Git-теги)

Кожен завершений етап позначається тегом (`stage-0-scaffold`, `stage-1-mvp`, `stage-2-game-srs`, `stage-3-images-A`, ...).

- **Подивитися код попереднього етапу без змін:**
  ```bash
  git checkout <tag-name>
  ```
- **Повернути гілку `main` до потрібного тегу (збереження історії через revert):**
  ```bash
  git revert --no-commit <tag-name>..HEAD
  git commit -m "chore: rollback to <tag-name>"
  git push origin main
  ```
- **Жорсткий відкат (лише якщо точно знаєте, що робите):**
  ```bash
  git reset --hard <tag-name>
  git push --force-with-lease origin main
  ```
- На телефоні через веб-інтерфейс GitHub можна також відкрити **Tags / Commits**, переглянути потрібний тег або створити від нього нову гілку.

## Корисні скрипти

- `python3 scripts/validate_data.py` — перевірка цілісності `pairs-y2awmo.json`.
- `python3 scripts/slice_collage.py <input_image> <slug> [--out public/images] [--save-collage] [--quality 82]` — розрізання колажу 2×2 на WebP-тайли `1..4` (або `1..3` для `DFR_LDF`).
