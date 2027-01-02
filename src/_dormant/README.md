# كود احتياطي غير مفعّل (Dormant)

لا يستورده أي ملف في التطبيق، ولا يُسجَّل في app.json أو الموجّه، فلا يؤثر على البناء أو التشغيل.
الغرض: حفظ تصميم جاهز لميزتين مؤجلتين لحين الحاجة.

1. `themes.ts` — أنماط تصميم (ثيمات) كاملة. **فُعّلت الألوان الفاتحة منها (calm/medical/classic) في `src/lib/theme/themePalettes.ts` (ROADMAP 5.8)**؛ بقي هنا للمرجع فقط (رموز hero/radius و«dark» غير مستعملة، والليلي له إعداده).
2. `widgetCatalog.ts` — كتالوج ودجات إضافية للشاشة الرئيسية.
3. `nav/` — `BottomBar.tsx` و`FloatingTabBar.tsx` و`HomeFab.tsx`: أشرطة تنقل قديمة (كانت في `components/nav`) لا يستوردها أحد منذ أصبحت الصدفة الكلاسيكية. عُزلت في A9 (2026-12-22). تبقى `useClinicTools.request` في المتجر عمدًا لأن هذه الملفات تستدعيها وتُفحص أنواعها؛ إن حُذفت الملفات نهائيًا يُحذف معها `request`.

## للتفعيل لاحقًا
- الأنماط: أضف `theme: ThemeId` إلى `Settings` و`DEFAULT_SETTINGS` و`partialize`، ثم طبّق
  `THEMES[theme]` عند القراءة كما يفعل `applyTypeColors`، وانقل القيم الثابتة في الشاشات (مثل #1E2229) إلى هذه الرموز.
- الودجات: لكل ودجت أنشئ مكوّنًا في `src/widgets/`، وسجّله في `widget-task-handler.tsx`
  وفي إضافة `react-native-android-widget` داخل app.json، واكتب لقطة بيانات في `widgetData.ts`
  (سياق الودجت لا يحمّل متاجر التطبيق). يحتاج إعادة بناء التطبيق.

## unused/
ملفات لا يستوردها أي شيء في التطبيق، عُزلت 2026-12-24. للإرجاع انقل الملف إلى مكانه:
- `src/components/calendar/WeekSchedule.tsx`
- `src/components/clinic/hub/SummaryRow.tsx`
- `src/components/home/TaskStack.tsx`
- `src/components/home/WeekStrip.tsx`
- `src/components/ui/StickyBar.tsx`
- `src/components/weather/WeatherArt.tsx`
- `src/hooks/useDraft.ts`
- `src/lib/dailyClose.ts`
- `src/lib/geo.ts`
