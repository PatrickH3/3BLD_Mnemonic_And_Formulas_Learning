# Android APK

Workflow **Android Debug APK** у GitHub Actions збирає debug APK і завантажує його як артефакт `app-debug-apk`. Запуск доступний вручну через **Run workflow**, після змін у `main` та у pull request.

Для локальної підготовки потрібні Node.js 22, JDK 21 і Android SDK.

```bash
npm ci
npm run build
npx cap add android
cd android
./gradlew assembleDebug
```

Після змін вебінтерфейсу виконайте `npm run android:sync` із кореня. Папка `android/` уже в репозиторії (версія застосунку `1.1`, `versionCode` 2). CI викликає `npx cap sync android`, а не `cap add`, бо платформа вже додана. На Windows використовуйте `android\gradlew.bat assembleDebug`.

Android-проєкт генерується в CI із конфігурації Capacitor та зафіксованих npm-залежностей. APK призначений для тестового встановлення. Перед оновленням експортуйте прогрес у налаштуваннях. На Android експорт відкриває системне меню обміну файлом JSON.

