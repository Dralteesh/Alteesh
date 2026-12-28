#!/usr/bin/env bash
# بناء نسخة الويب التجريبية (المرحلة 4): مزامنة مع Supabase، وتخزين مشفّر على الجهاز. جرّبها بحساب تجريبي.
set -euo pipefail
cd "$(dirname "$0")/.."
npm install --no-save --no-audit --no-fund react-dom@19.1.0 react-native-web@0.21.2 @expo/metro-runtime@6.1.2
EXPO_PUBLIC_WEB_SYNC=1 npx expo export --platform web --output-dir web-dist --clear
# manifest والأيقونات وService Worker (العمل دون إنترنت)
node scripts/make-pwa.js web-dist
# connect-src: لا اتصال إلا بالتطبيق نفسه وبـ Supabase
cat > web-dist/_headers <<'HEADERS'
/*
  X-Robots-Tag: noindex, nofollow
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Content-Security-Policy: connect-src 'self' data: blob: https://sqtunbbzvimwzxljgxtp.supabase.co wss://sqtunbbzvimwzxljgxtp.supabase.co https://api.open-meteo.com https://geocoding-api.open-meteo.com https://air-quality-api.open-meteo.com https://api.alquran.cloud https://cdn.islamic.network https://server8.mp3quran.net
HEADERS
