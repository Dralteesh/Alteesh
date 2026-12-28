#!/usr/bin/env bash
# يفحص الأنواع ويُفشل الخطوة عند أي خطأ أنواع (tsc --noEmit). الأخطاء تُطبع كاملة في السجل.
set -u
npx tsc --noEmit > /tmp/tsc.out 2>&1
if grep -q 'error TS' /tmp/tsc.out; then
  echo "أخطاء أنواع ($(grep -c 'error TS' /tmp/tsc.out)):"
  grep 'error TS' /tmp/tsc.out
  exit 1
fi
echo "لا أخطاء أنواع"
