#!/usr/bin/env bash
# Донастройка android/ после `npx cap add android`: иконки, звуки азана, разрешения, SDK, версия.
# Использование: ./patch-android.sh <versionCode> <versionName>
set -euo pipefail
cd "$(dirname "$0")"
VC="${1:?versionCode}"; VN="${2:?versionName}"
APP=android/app; RES=$APP/src/main/res; MAN=$APP/src/main/AndroidManifest.xml

# Иконки и значок уведомления
cp -r res/. "$RES/"

# Удаляем прежние ресурсы азана при повторной сборке.
mkdir -p "$RES/raw"
rm -f "$RES/raw/"{makkah,aqsa,qatami,hamathani,imadi,slimane,afasy_fajr}.mp3
cp ../adhan/aaqib.mp3 "$RES/raw/"

# Разрешения: уведомления, точные будильники (пользователь включает сам), перезапуск после перезагрузки,
# только приблизительная геопозиция (для времени намаза и киблы хватает города)
python3 - "$MAN" <<'PY'
import sys,re
p=sys.argv[1]; s=open(p).read()
perms=["android.permission.POST_NOTIFICATIONS","android.permission.SCHEDULE_EXACT_ALARM",
       "android.permission.RECEIVE_BOOT_COMPLETED","android.permission.ACCESS_COARSE_LOCATION",
       "android.permission.VIBRATE"]
add="".join(f'    <uses-permission android:name="{x}" />\n' for x in perms if x not in s)
s=s.replace("</manifest>",add+"</manifest>")
# точную геопозицию явно убираем, даже если её добавит плагин
if 'xmlns:tools' not in s: s=s.replace('<manifest ','<manifest xmlns:tools="http://schemas.android.com/tools" ',1)
s=s.replace("</manifest>",'    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" tools:node="remove" />\n</manifest>')
link = """<intent-filter>
    <action android:name="android.intent.action.VIEW" />
    <category android:name="android.intent.category.DEFAULT" />
    <category android:name="android.intent.category.BROWSABLE" />
    <data android:scheme="io.github.siriussa.mihrab" android:host="auth" android:path="/callback" />
</intent-filter>"""
if 'android:host="auth"' not in s:
    assert '</activity>' in s
    s=s.replace('</activity>',link+'</activity>',1)
open(p,"w").write(s)
PY

# Android 16 (API 36) — требование Google Play для новых приложений
sed -i -E 's/(compileSdkVersion *= *)[0-9]+/\136/; s/(targetSdkVersion *= *)[0-9]+/\136/' android/variables.gradle

# Версия
sed -i -E "s/versionCode [0-9]+/versionCode $VC/; s/versionName \"[^\"]*\"/versionName \"$VN\"/" $APP/build.gradle

echo "--- variables.gradle"; grep -E "Sdk" android/variables.gradle
echo "--- version"; grep -E "versionCode|versionName|applicationId" $APP/build.gradle
echo "--- manifest"; cat "$MAN"
