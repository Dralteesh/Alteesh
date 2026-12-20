# سجل العمل المشترك بين أدوات الذكاء الاصطناعي

**الغرض:** أكثر من أداة (Claude Code، Gemini، Cursor/Copilot) تعدّل المشروع، والمالك يدمج يدويًا. هذا السجل يقلّل التعارض.

## القواعد (إرشادية)
1. **قبل البدء:** اقرأ آخر 10 أسطر هنا. إن كانت أداة أخرى تعمل على الملفات نفسها ولم تنتهِ، نبّه المالك أو اختر مهمة أخرى.
2. **عند البدء:** أضف سطر «قيد العمل» بالملفات المتوقعة.
3. **عند التسليم:** غيّر السطر إلى «تم» واكتب ما تغيّر وما **لم يُشغَّل**.
4. إن غيّرتَ ملفًا خارج مهمتك، اذكره.
5. أحدث سطر في الأعلى. لا تحذف الأسطر القديمة قبل مرور 30 يومًا (انقلها لـ `CHANGES-AR.md` إن لزم).

## السجل
| التاريخ | الأداة | الحالة | المهمة (مرحلة من `docs/PLAN.md`) | الملفات | ملاحظات / لم يُشغَّل |
|---|---|---|---|---|---|
| 2026-12-20 | Claude | تم | M1: A1 (فحص) وA7 (ترحيل clinicUi) وF3 جزئيًا (4 بنود دليل) | `src/lib/settingsMigrate.ts`, `src/store/useSettings.ts`, `src/lib/featureGuide.ts`, `scripts/test-settings-migrate.ts`, `package.json`, `docs/plan/part-1.md`, `docs/plan/part-2.md`, `CHANGES-AR.md` | `test-feature-guide` و`test-settings-migrate` خضراوان بـtsx؛ لم يُشغَّل tsc ولا expo export. لم تُجرَّب النافذة على جهاز |
| 2026-12-20 | Claude | تم | M3: B6 (اختبار التقارير + إصلاح «رصيد سابق») وM4: C1 (اختبار الأعضاء) | `src/lib/reports.ts`, `src/app/clinic-members.tsx` (نصّا الممرضة والمساعد فقط), `scripts/test-reports.ts`, `scripts/test-members.ts`, `package.json`, `docs/plan/part-1.md`, `CHANGES-AR.md` | `npm test` كاملة شُغّلت بـtsx: كلها خضراء عدا 5 تحتاج `crypto-js`/`zustand` (غير مثبّتة عندي). لم يُشغَّل tsc كاملًا ولا expo export. C1 لا يغطي انتهاء الدعوة وفقد الوصول فور الإزالة (Supabase → C4) |
| 2026-12-20 | Claude | تم | M7: C7 (دليل الأعضاء والمزامنة) + M9: G8 (قائمة التجربة اليدوية) | `src/lib/featureGuide.ts`, `docs/MANUAL-TEST.md`, `docs/plan/part-2.md`, `CHANGES-AR.md` | لم يُشغَّل `tsc` للمشروع ولا `npm test` (لا حزم)؛ فُحص منطق الدليل بتحويل الملف وحده. القائمة اليدوية لم تُنفَّذ بعد |
| 2026-12-20 | Claude | تم | نسخ احتياطي لأماكني ومسارات GPS + اختبار نسخ قديمة (B5 جزئيًا، B8) | `src/lib/backupFormat.ts`, `src/lib/backup.ts`, `scripts/test-backup-places.ts`, `scripts/test-store-coverage.ts`, `package.json` | لم يُجرَّب على جهاز. المستندات/المعرفة تحتاج نسخ ملفات (بانتظار قرار) |
| 2026-12-20 | Claude | تم | M3: B8 (حارس تصنيف المخازن) | `scripts/test-store-coverage.ts`, `package.json`, `docs/plan/part-1.md`, `CHANGES-AR.md` | فجوات نسخ: useDocs وuseKnowledge وusePlaces بانتظار قرار المالك |
| 2026-12-20 | Claude | تم | M3: B1 وB2 وB3 (اختبارات الأقساط والإغلاق اليومي وربط الدفعات) | `src/lib/installments.ts`, `src/lib/dailyClose.ts`, `src/lib/linkPayments.ts`, `src/app/clinic/{installments,daily-close,link-payments}.tsx`, `src/components/bento/screens/{InstallmentsBento,DailyCloseBento}.tsx`, `scripts/test-{installments,daily-close,link-payments}.ts`, `package.json`, وإصلاح 5 اختبارات قديمة | tsc و npm test أخضران؛ لم يُشغَّل expo export. المعلّقة في الإغلاق اليومي بانتظار قرار المالك |
| 2026-12-20 | Claude | تم | F1: زر إعدادات ظاهر في الرئيسية (A6 مؤجَّل لحين تجربة المالك) | `src/app/(tabs)/index.tsx`, `docs/plan/part-2.md`, `CHANGES-AR.md`, `scripts/test-desktop-widgets.ts` | tsc و npm test أخضران؛ لم يُشغَّل expo export. أُصلح شرط في `scripts/test-desktop-widgets.ts` (6←5). F2 ينتظر A6 وتأكيد D16 |
| 2026-12-20 | Claude | تم (جزئيًا) | M2: A2 جرد، A3 إلغاء اختيار الواجهة من الإعداد الأولي، A4 فصل اعتماديات المخطِّط، A5 إزالة `uiMode`/`uiFallback` | `src/lib/ui.ts`, `src/app/_layout.tsx`, `src/app/onboarding.tsx`, `src/components/onboarding/UiStep.tsx`, `src/components/ThemeRoot.tsx`, `src/components/ui/Screen.tsx`, `src/components/ui/Field.tsx`, `src/components/desktop/DesktopShell.web.tsx`, `src/app/(tabs)/index.tsx`, `src/store/useSettings.ts`, `src/types/index.ts`, `src/app/planner/_layout.tsx`, `desktop/main.js` | A6 (الحذف الفعلي للملفات) لم يُنفَّذ. راجع سطر الفحص في CHANGES-AR |
| 2026-12-20 | Claude | تم | تقسيم الخطة إلى 3 أجزاء بحسب عدد الأسطر (≤375) | `docs/plan/*`, `docs/PLAN.md`, `AGENTS.md`, `CLAUDE.md`, ملفات الأدوات | وثائق فقط، لا كود |
| 2026-12-20 | Claude | تم | M1: Bento افتراضي + إخفاء مبدّله؛ إخفاء مداخل المجمَّد (ZIM، رادار/مقارنة الطقس، الأدوات المصغرة، نسخ لحظاتي) | `src/store/useSettings.ts`, `src/app/clinic/settings.tsx`, `src/components/home/HomeLookPanel.tsx`, `src/components/weather/DetailsPage.tsx`, `src/app/settings.tsx`, `src/app/knowledge.tsx`, `src/app/countdowns/index.tsx`, `src/app/search.tsx`, `docs/PLAN.md` | لم يُشغَّل tsc كاملًا (لا حزم)؛ فُحصت الصياغة فقط. الملفات لم تُنقل لـ `_dormant` |
| 2026-12-20 | Claude | تم | كتابة الخطة الحيّة وقواعد الأدوات | `docs/PLAN.md`, `AGENTS.md`, `CLAUDE.md`, `WORKLOG.md`, `GEMINI.md`, `.cursor/rules/plan.mdc`, `.github/copilot-instructions.md`, `scripts/remove-planner.sh` | لا كود تطبيق تغيّر. لم يُشغَّل `tsc` ولا الاختبارات (لا حزم). السكربت لم يُجرَّب على المستودع الحقيقي |
