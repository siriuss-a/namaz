#!/usr/bin/env bash
# Копирует веб-версию из корня репозитория в native/www (без платных страниц, кита звуков, старых наборов и служебных файлов).
set -euo pipefail
cd "$(dirname "$0")"
rm -rf www && mkdir www
for f in index.html app.js privacy.html terms.html credits.html delete.html consent.html mihrab.svg; do cp "../$f" www/; done
for d in vendor abc adhan quran mq fonts; do cp -r "../$d" www/; done
# скрипт Telegram в Android не нужен (tg там всё равно null), а без сети он задерживал запуск
sed -i '/telegram-web-app\.js/d' www/index.html
