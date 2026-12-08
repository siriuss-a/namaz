#!/usr/bin/env bash
# Копирует веб-версию из корня репозитория в native/www (без платных страниц, кита звуков и служебных файлов).
set -euo pipefail
cd "$(dirname "$0")"
rm -rf www && mkdir www
for f in index.html app.js privacy.html consent.html beta-terms.html avatar_512.png; do cp "../$f" www/; done
for d in abc adhan quran mq snd; do cp -r "../$d" www/; done
rm -rf www/snd/kit
