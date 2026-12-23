#!/usr/bin/env bash
# بناء نسخة الويب التجريبية (المرحلة 3): بيانات وهمية، بلا اتصال بالسحابة، وتُحفظ مشفّرة على الجهاز.
set -euo pipefail
cd "$(dirname "$0")/.."
npm install --no-save --no-audit --no-fund react-dom@19.1.0 react-native-web@0.21.2 @expo/metro-runtime@6.1.2
EXPO_PUBLIC_WEB_TRIAL=1 npx expo export --platform web --output-dir web-dist --clear
# manifest والأيقونات وService Worker (العمل دون إنترنت)
node scripts/make-pwa.js web-dist
# connect-src يمنع أي اتصال خارجي: لا يمكن أن تصل البيانات الوهمية إلى حساب حقيقي
cat > web-dist/_headers <<'HEADERS'
/*
  X-Robots-Tag: noindex, nofollow
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Content-Security-Policy: connect-src 'self' data: blob:
HEADERS
