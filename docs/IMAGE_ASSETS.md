# Підключення ілюстрацій

Промпти для літери А містяться в [IMAGE_PROMPTS_A.md](IMAGE_PROMPTS_A.md). Підготуйте квадратні колажі 2×2 та збережіть їх у `raw/{slug}.png`.

Встановіть Pillow командою `python -m pip install Pillow`, потім наріжте кожен колаж.

```bash
python scripts/slice_collage.py raw/UBL_UBR.png UBL_UBR --save-collage --trim-px 4
npm run images:index
npm run build
```

Скрипт індексації додає до `src/imageManifest.json` лише наявні тайли з відомих пар. Збережіть тайли у `public/images` та оновлений індекс у репозиторії. Перед збіркою індекс також оновлюється автоматично. Для відсутніх або пошкоджених зображень інтерфейс показує плейсхолдер. Пара `DFR_LDF` має три слоти.

