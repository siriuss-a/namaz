# Android-версия «Михраба» (Capacitor 8: плагин safe-area пока не совместим с Capacitor 9)

Компьютер не нужен: всё собирается в GitHub Actions (`.github/workflows/android.yml`).

- Пакет: `io.github.siriussa.mihrab` (менять нельзя, приложение уже создано в Play Console под этим именем).
- `prepare-www.sh` копирует веб-версию из корня в `www/` (без paid.html и кита звуков: в Android нет платежей).
- `patch-android.sh` после `cap add android`: иконки и значок уведомления из `res/`, звуки азана в `res/raw`,
  разрешения (уведомления, точные будильники, только приблизительная геопозиция), targetSdk 36, versionCode.
- Workflow выдаёт **неподписанный** `.aab`. Его подписывают ключом загрузки (upload key) через `jarsigner`,
  ключ в репозиторий не кладём. В Play Console включено Play App Signing, поэтому потерянный ключ загрузки
  можно сбросить через поддержку Google.
- versionCode = 1000 + номер запуска workflow, поэтому каждая новая сборка больше предыдущей.
