#!/usr/bin/env bash
# يحذف واجهة Planner بعد التأكد أن لا شيء يعتمد عليها. شغّله من جذر المشروع: bash scripts/remove-planner.sh
# خطوات التحضير في docs/PLAN.md §5. السكربت يرفض العمل إن بقي أي ارتباط.
set -euo pipefail
cd "$(dirname "$0")/.."
DIRS=(src/app/planner src/components/planner)

echo "فحص الارتباطات خارج مجلدات Planner..."
refs=$(grep -rnE "components/planner|app/planner|[\"'\`]/planner|uiMode === \"planner\"|mode === \"planner\"" src \
  --include=*.ts --include=*.tsx | grep -vE "^src/(app|components)/planner/" || true)
if [ -n "$refs" ]; then
  echo "❌ توقّف: ما زالت هذه المواضع تشير إلى Planner (نفّذ الخطوة 2 في PLAN.md أولًا):"
  echo "$refs"
  exit 1
fi
if [ -d src/app/planner ]; then
  echo "ملفات Planner التي ستُحذف:"; find "${DIRS[@]}" -type f 2>/dev/null | sort
fi
if [ "${1:-}" != "--yes" ]; then
  echo; echo "هذا عرض فقط. للحذف الفعلي: bash scripts/remove-planner.sh --yes"; exit 0
fi

LIST=$(find "${DIRS[@]}" -type f 2>/dev/null | sort)
rm -rf "${DIRS[@]}"
echo "✅ حُذفت المجلدات محليًا."
echo
echo "لحذفها من GitHub (الـ zip لا يحذف): من ~/dp في Termux نفّذ:"
echo "  git rm -r --ignore-unmatch ${DIRS[*]} && git commit -m 'remove planner ui' && git push origin main"
echo
echo "الآن: npx tsc --noEmit && npm test && npx expo export --platform android"
