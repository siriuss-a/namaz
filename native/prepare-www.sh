#!/usr/bin/env bash
# Копирует веб-версию из корня репозитория в native/www (без платных страниц, кита звуков, старых наборов и служебных файлов).
set -euo pipefail
cd "$(dirname "$0")"
rm -rf www && mkdir www
for f in index.html app.js privacy.html consent.html beta-terms.html avatar_512.png; do cp "../$f" www/; done
for d in abc adhan quran mq fonts; do cp -r "../$d" www/; done
# звуки: только те, что играет приложение (чётки, свайпы, выбранные звуки интерфейса); кит для прослушивания не нужен
mkdir -p www/snd && for d in bead ui v4; do cp -r "../snd/$d" www/snd/; done
# скрипт Telegram в Android не нужен (tg там всё равно null), а без сети он задерживал запуск
sed -i '/telegram-web-app\.js/d' www/index.html
