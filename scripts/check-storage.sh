#!/usr/bin/env bash
# يمنع استيراد AsyncStorage مباشرة في شاشات العيادة ومخازنها: بيانات المرضى تمر عبر secureStorage فقط.
# يفشل البناء إن وُجد استيراد. (الاستثناءات: الإعدادات والطقس وغيرها خارج هذه القائمة.)
set -u
FILES=$(find src/app/clinic src/components/clinic src/app/planner src/components/planner -type f \( -name '*.ts' -o -name '*.tsx' \) 2>/dev/null; \
  ls src/store/clinic/useClinic.ts src/store/clinic/useExtras.ts src/store/personal/usePlanner.ts src/store/clinic/useApptDraft.ts src/lib/visit/visitFlow.ts src/lib/treatment/clinicLink.ts src/lib/patients/needs.ts 2>/dev/null)
BAD=$(grep -nE "async-storage|AsyncStorage" $FILES 2>/dev/null)
if [ -n "$BAD" ]; then
  echo "✗ استيراد AsyncStorage مباشر في ملفات بيانات المرضى (استعمل secureStorage من lib/data/secureStore):"
  echo "$BAD"
  exit 1
fi
echo "✓ لا استيراد مباشر لـ AsyncStorage في العيادة"
