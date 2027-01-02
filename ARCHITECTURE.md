# ARCHITECTURE — دليل الكود الشامل (للذكاء الاصطناعي وللمطوّرين)

> **اقرأ هذا الملف أولًا** إن كنت أداة ذكاء اصطناعي أو مطوّرًا جديدًا. يشرح ماهية المشروع وهيكله وبياناته وقواعده.
> تفاصيل قسم العيادة في **`docs/ARCHITECTURE-CLINIC.md`**. التعليمات التشغيلية في `AGENTS.md` / `CLAUDE.md`.
> حدّث هذا الملف عند أي تغيير في الهيكل أو المخازن أو الجداول.

## 0) كيف تستعمل هذا الملف مع أداة ذكاء اصطناعي
**ترتيب القراءة المقترح:** هذا الملف ← `docs/ARCHITECTURE-CLINIC.md` (إن كانت المهمة في العيادة) ← `src/types/index.ts` (نموذج البيانات) ← المخزن والشاشة المعنيّان.
**قالب طلب جاهز:**
```
أرفقت مشروع Expo/React Native (DoctorPlanner). اقرأ ARCHITECTURE.md وAGENTS.md أولًا.
المطلوب: <وصف المهمة>. لا تغيّر شكل البيانات المخزَّنة ولا مفاتيح التخزين دون ترحيل.
أعد الملفات المعدّلة كاملة (لا مقاطع)، وحدّث ARCHITECTURE*.md إن تغيّر الهيكل.
```

## 1) ما هذا المشروع
**Dentist Planner / DoctorPlanner** (`app.json`: name «Dentist Planner»، slug `doctor-planner`، حزمة `com.doctorplanner.app`، scheme `doctorplanner`): تطبيق أندرويد شخصي لطبيب أسنان (عربي RTL بالكامل) يجمع في تطبيق واحد:
1. **المخطِّط:** مناوبات وأماكن عمل (مستشفى/فكّ وجه/خاص/شخصي + حتى 8 مخصّصة)، تقويم، مهام، ملاحظات.
2. **العيادة الخاصة:** مرضى، مواعيد، مخطط أسنان، خطط علاج، جلسات، دفعات، مخبر، تقويم، زرع، وصفات، مخزون، تقارير... (انظر ملف العيادة).
3. **العبادة:** مواقيت الصلاة، قبلة، مصحف، أذكار، مسجدي.
4. **الحياة:** منبّه إجباري بمهام (تحدّيات)، نوم، طقس متقدّم، لحظاتي (عدّادات)، مستندات وقارئ PDF، معرفة (ZIM/Kiwix) بلا إنترنت، أماكني، مساعد ذكي بالعربية.
5. **ودجتات أندرويد** وإشعارات ومزامنة سحابية اختيارية ونسخ احتياطي مشفّر.
المستخدم واحد (شخصي)؛ لا حسابات متعددة. كل شيء يعمل **بلا إنترنت** ما عدا الطقس والمزامنة.

## 2) التقنيات والأوامر
- **Expo SDK 54**, React Native 0.81, React 19, **expo-router 6** (ملفات `src/app`), **NativeWind 4** (Tailwind 3), TypeScript, **zustand 5** (مخازن + persist).
- مكتبات أصلية مهمة: `react-native-alarmageddon` (المنبّه الإجباري)، `react-native-android-widget` (الودجتات)، `expo-notifications`, `expo-camera` (تحدّيات المنبّه)، `expo-speech-recognition` (الإملاء)، `expo-secure-store` + `expo-crypto` (التشفير)، `expo-local-authentication` (القفل)، `react-native-webview` (PDF/خرائط/ZIM)، `adhan` (المواقيت)، `pdfjs-dist`، `xlsx`، `mammoth`، `@supabase/supabase-js`.
- الأوامر: `npm start`, `npm run typecheck` (`tsc --noEmit`), `npx expo export --platform android` (فحص الحزمة). `postinstall` يولّد `src/lib/documents/pdfjsInline.ts` (`scripts/gen-pdfjs.js`) وبيانات المصحف `src/data/quran-*.json` (`scripts/gen-quran.js`).
- **CI:** `.github/workflows/build-android.yml` — عند الدفع إلى `main`: يحذف ملفات ميتة قديمة، يثبّت، يتحقق من بيانات المصحف (604 صفحة)، يفحص `expo export`، ثم يبني APK وينشره. لذا **يجب أن يمر `expo export`**.
- لا اختبارات آلية في المستودع؛ الدوال النقية في `src/lib` مصمَّمة لتكون قابلة للاختبار (لا تستورد React ولا المخازن).

## 3) خريطة المجلدات
```
index.ts, app.json, babel.config.js, metro.config.js, tailwind.config.js, global.css   إعدادات
assets/            شعارات، أيقونات التنقل، صور الإجراءات (treatments)، sounds/adhan.mp3
scripts/           gen-pdfjs.js, gen-quran.js
supabase/migrations/   هجرات قاعدة البيانات (انظر §8)
src/
  app/             الشاشات (expo-router): (tabs)/ + شاشات مفردة + clinic/ + planner/ + alarm/ countdowns/ doc/ event/ note/
  components/      مكوّنات حسب الميزة: ui/ clinic/ home/ nav/ alarm/ prayer/ quran/ weather/ sleep/ smart/ countdown/ docs/ calendar/ tasks/ quickadd/ planner/
  store/           مخازن zustand (use*.ts)
  lib/             المنطق (نقي غالبًا) + countdown/ (محرّك العدّادات)
  hooks/           خطّافات React (useNeeds, usePatientTypes, useAgenda, ...)
  types/           index.ts (النموذج الأساسي), extras.ts (إضافات العيادة), countdown.ts
  constants/       ثوابت (أنواع المناوبات/الألوان، إجراءات العيادة، أشكال الأسنان، سمات الصلاة...)
  design/          tokens.ts (نظام التصميم), kit.tsx, planner.ts (ألوان الواجهة الجديدة)
  widgets/         ودجتات أندرويد + widgetData.ts (لقطة بيانات) + updateWidgets.ts
  data/            quran-text/tafsir/tajweed.json (مولَّدة)
  vendor/calendar-kit/  نسخة من مكتبة @howljs/calendar-kit 2.5.6 (MIT) — جدول زمني بالسحب والإفلات؛ عُدّل فيها HapticProxy فقط. لا تعدّلها؛ استعملها عبر components/calendar/TimeGrid.tsx
  _dormant/        كود احتياطي غير مستخدم (سمات، كتالوج ودجتات) — لا يستورده أحد
```

## 4) دورة حياة التطبيق (`src/app/_layout.tsx`)
1. `setupRTL()` يفرض RTL (أول تشغيل على هاتف غير عربي يحتاج إعادة فتح؛ تظهر رسالة).
2. تُحمَّل الخطوط (Cairo، AmiriQuran) وتُنتظر **ترطيب المخازن** `useHydrated([...])` (`lib/data/hydration.ts`): planner, clinic, settings, alarms, device, prayerLog, extras, countdowns. لا يُعرض شيء قبل `ready`.
3. بعد الجاهزية: إخفاء الـSplash، **ترحيل العيادة** `runClinicLinkMigration()` (مرة واحدة)، فتح الواجهة المناسبة حسب `settings.uiMode` (`"classic"` الافتراضية، أو `"planner"` الجديدة باختيار المستخدم؛ أول فتح بعد التحديث يحوّل مرة واحدة إلى الكلاسيكية عبر العلامة `dp.ui.classic-default.v1`)، ومعالجة ضغط الإشعارات.
3b. **الإعداد الأولي:** إن كان `settings.onboarded=false` ولا توجد بيانات سابقة (اسم عيادة/طبيب/مرضى/أحداث/مهام) يُحوَّل التطبيق مرة واحدة إلى `src/app/onboarding.tsx`: ① الحساب (دخول/إنشاء/«بدون حساب»؛ من يدخل بحساب عليه عيادة مضبوطة يتخطّى الباقي) ② هوية العيادة (الاسم مطلوب، الشعار، الطبيب، الاختصاص، الهاتف، العنوان) ③ الدوام والعطلة (`workDays/workFrom/workTo` تحكم `autoSlot`) والعملة وسعر الدولار ولغة المستندات ④ الموقع (الصلاة والقبلة والطقس) وطريقة الحساب والمذهب والإشعارات ⑤ الشاشة الرئيسية (ما يظهر فيها؛ لا اختيار واجهة: الكلاسيكية افتراضيًا) وقفل التطبيق. من الدوام فصاعدًا يمكن «أكمل لاحقًا» أو «إنهاء الآن» (الافتراضي يُطبَّق)؛ المؤجَّل في `useDevice.onboardLater` وتعرضه بطاقة «أكمل إعدادك» في الرئيسية وتفتح `/onboarding?resume=1`. منطق التنقّل (الترتيب والمؤجَّل والرجوع وقيم الدوام الافتراضية) في `lib/account/onboardingFlow.ts` ويغطيه `scripts/tests/account/test-onboarding.ts`. ينتهي بـ`onboarded=true` (حقل مُزامَن) ويُسمّى المالك سحابيًا باسم العيادة. لا اسم/شعار عيادة ثابت في الكود: اسم التطبيق الظاهر = `appName` ثم `clinicName` ثم «Dentist Planner» (`lib/theme/branding.ts`)، والشعار الافتراضي يستبدله `clinicLogo` (`Logo` وشريطا التنقل وبطاقة العيادة).
4. الشجرة: `GestureHandlerRootView > ThemeRoot > [AppSync, CloudSync] > Stack(tabs, ringing) + QuickAddSheet + LockGate`.
   - `ThemeRoot`: يحقن ألوان الأنواع كمتغيرات CSS (`bg-hospital`، `bg-private`...).
   - `AppSync` (بلا واجهة): يعيد جدولة **الإشعارات والمنبّه والودجتات** كلما تغيّرت البيانات أو عاد التطبيق للواجهة.
   - `CloudSync`: المزامنة السحابية (§7). `LockGate`: قفل التطبيق ببصمة/رمز الهاتف (لا يحجب شاشة رنين المنبّه).
   - عرض محتوى مركزي بعرض أقصى (880 كلاسيكي / 1280 للواجهة الجديدة) للشاشات العريضة.
5. التبويبات `(tabs)`: بلا شريط سفلي؛ **الرئيسية مدخل كل الأقسام**: index, clinic, alarms, prayer, weather, documents, calendar. (`focus` و`tasks` ملفات إعادة توجيه قديمة.)

## 5) الشاشات حسب الميزة
**الرئيسية والتقويم:** `(tabs)/index` (بطاقات قابلة للترتيب `useHomeLayout`، خط زمني أسبوعي `WeekTimeline`، بطاقات الصلاة/الطقس/المنبّه/العيادة/المساعد/لحظاتي/المستندات)، `(tabs)/calendar` (شبكة شهر + أسبوع + مهام)، `event/[id]`, `note/[id]`, `notes`, `shifts-bulk` (إنشاء مناوبات متكررة، `lib/schedule/shiftPatterns`), `workplaces` (أماكن العمل والألوان), `search` (بحث شامل بكلمات مرادفة), الإضافة السريعة (`components/quickadd/QuickAddSheet`, `components/quickadd/QuickAddEditor`, `store/ui/useQuickAdd`).
**الواجهة الجديدة (Alteesh Planner):** `app/planner/*` (home, schedule, patients, treatments, money, tools, settings, welcome, clinic, patient/[id]) بألوان `design/planner.ts` وغلاف `components/planner/kit.tsx`. التبديل `lib/theme/ui.ts: switchUi()`. إن كانت مؤرشفة/غير مفعّلة فتحقق من `uiMode`.
**العيادة:** `(tabs)/clinic` + `app/clinic/*` — انظر `docs/ARCHITECTURE-CLINIC.md`.
**المنبّه:** `(tabs)/alarms`, `alarm/[id]`, `ringing` (شاشة الرنين الكاملة), `components/alarm/*` (منتقيات وقت، تحدّيات `ChallengeView`/`CameraChallenges`/`MissionCards`), `lib/alarm.ts` (alarmageddon + استعادة بعد إعادة التشغيل), `lib/alarmChallenge.ts`. مهام الإيقاف: حساب، مشي (خطوات)، باركود/QR، صورة، موقع. ربط بالطقس (تقديم الرنين).
**النوم:** `sleep`, `sleep-track`, `sleep-report` (PDF أسبوعي), `store/useSleep`.
**الصلاة:** `(tabs)/prayer` مفتاح تبديل بحسب `settings.prayerUi` (`classic` → `prayer/screens/PrayerScreenClassic` + `PrayerScene` + `prayerThemes` + `PrayerCardClassic`؛ `scenic` → `PrayerScreenScenic` + `PrayerScene2` + `prayerThemes2` + `PrayerCardScenic`)، والبطاقة `PrayerCard` مفتاح مثله، مع `WeatherSky`, `prayer-settings`, `prayer-stats`, `reminders-prayer` (تذكير قبل/عند الأذان/تكرار/صمت), `mosque` (إقامة المسجد), `qibla` (حساب محلي `lib/islamic/qibla`), `lib/islamic/prayer.ts` (adhan + المدينة الحالية `setCity`), `store/prayer/usePrayerLog` (سجل الصلوات), أذكار دورية في `useSettings.dhikr`.
**القرآن:** `quran` (مصحف صفحات `components/quran/PageView`, تفسير وتجويد), بيانات `src/data/*.json` مولَّدة ومخزّنة في الكاش في CI, `lib/islamic/quran.ts`, `store/prayer/useQuranPrefs`.
**الطقس:** `(tabs)/weather` (مصدر Open-Meteo بلا مفتاح `lib/forecast/weather.ts`), `weather-map` (Windy), `weather-compare`, `lib/forecast/` (`weatherInsights|weatherAlerts|skyWeather|weatherSvg`), `store/personal/useWeather`.
**لحظاتي (عدّادات):** `countdowns/*`, `lib/countdown/*` (محرّك نقي: engine/format/notify/presets/backup مشفّر), `store/useCountdowns`, `components/countdown/*`. `entitlements.ts`: BILLING_ENABLED=false (كل شيء مفتوح).
**المستندات:** `(tabs)/documents`, `doc/[id]`, `components/docs/PdfReader` (pdf.js داخل WebView، يحفظ آخر صفحة/تكبير), `store/personal/useDocs` (ملفات داخل مجلد التطبيق).
**المساعد الذكي:** `smart`, `components/smart/*`, `lib/assistant/smart.ts` (اقتراحات من بيانات التطبيق كلها، تتجدد كل دقيقة), `smartParse.ts` (محلّل جمل عربية: «غدًا الساعة 5 موعد مع سارة حشوة»), `smartActions/smartRun`, `useSmart` (ما تجاهله المستخدم).
**النظام:** `settings`, `appearance` (ألوان/شعار), `security` (قفل + تشفير النسخ), `account` و`connect` (Supabase Auth/ربط), `income` (دخل).

**TimeGrid (`components/calendar/TimeGrid.tsx`):** غلاف المكتبة: يحوّل `agendaFor` إلى أحداث (نافذة ±21 يومًا)، السحب يحدّث `useClinic.updateAppointment` أو `usePlanner.updateEvent` بعد فحص `findClashes`؛ المتكرّر/الأطول من يوم لا يُسحب. يُستعمل في `(tabs)/calendar` (وضع «أسبوع») و`planner/schedule` (زر «أسبوع»). المكتبة لا تدعم RTL فنفرض `direction:ltr` داخلها. اعتماديات: luxon, rrule, lodash.*, expo-haptics.

**التوقيع بالإصبع:** `components/ui/SignaturePad.tsx` + `lib/documents/signature.ts` (مسارات SVG فقط، تُتحقَّق بنمط صارم قبل التضمين). يُخزَّن في `ConsentRecord.signature` (اختياري، بلا ترحيل) ويظهر في `consentHtml`. لم يُربط بعدُ بالإيصالات.

## 6) المخازن (zustand + persist)
| المخزن | مفتاح التخزين | ما يحفظه | التخزين |
|---|---|---|---|
| `usePlanner` | `dp.planner.v1` | أحداث/مهام/ملاحظات | **مشفّر** |
| `useClinic` | `dp.clinic.v1` | مرضى، مواعيد، خطط، جلسات، دفعات، مصاريف، وصفات... | **مشفّر** |
| `useExtras` | `dp.extras.v1` | قائمة أسعار، انتظار، مخبر، تقويم، تعقيم، موافقات، أقساط، لثة، فحوص، فواتير | **مشفّر** |
| `useSettings` | `dp.settings.v1` | إعدادات: أنواع/أماكن العمل، العملة وسعر الدولار، المدينة، `uiMode`، تذكيرات الصلاة، الأذكار | عادي |
| `useAlarms` | `dp.alarms.v1` | المنبّهات | عادي |
| `useCountdowns` | `dp.countdowns.v1` | العدّادات | عادي |
| `useDevice` | `dp.device.v1` | خاص بالجهاز: القفل وآخر نسخة (لا يُزامَن) | عادي |
| `usePrayerLog` `useQuranPrefs` `useSleep` `useWeather` `useDocs` `usePlaces` `useKnowledge` `useZim` `useSmart` `useHomeLayout` | `dp.prayerlog/quran/sleep/weather/docs/places/knowledge/zim/smart/homelayout.v1` | بيانات كل ميزة | عادي |
| مخازن مؤقتة بلا persist | — | `useQuickAdd`, `useFabRequest`, `useShortcutMenu`, `useClinicTools`, `usePrayerTools`, `useAuth` | ذاكرة |
**قاعدة:** أي بيانات **مرضى أو مواعيد** تمر عبر `secureStorage` (`lib/data/storage.ts`) لا `AsyncStorage` مباشرة. المفاتيح الخمسة الأساسية معرّفة في `STORAGE_KEYS`.

## 7) الأمان والنسخ والمزامنة
- **تشفير محلي:** `lib/data/secureStore.ts` (واجهة `secureStateStorage`) + `lib/security/vault.ts` (seal/open نقي). مفتاح عشوائي 32 بايت في **Android Keystore** (`expo-secure-store`)، القيم تُحفظ `enc1:...`، الكتابات تُجمَّع ~200ms وتُفرَّغ عند الخلفية (`flushSecure`). القيم القديمة غير المشفّرة تُقرأ ثم تُعاد مشفّرة. عند فشل فك التشفير تُحفظ نسخة خام في `<key>.unreadable` ولا يُفقد شيء. `peekSecure` لقراءة بلا آثار (للودجتات).
- **قفل التطبيق:** `components/app/LockGate` (بصمة/رمز الهاتف).
- **نسخ احتياطي:** `lib/backups/backup.ts` + `lib/backups/backupFormat.ts` (تحقق نقي من الصيغة)؛ تصدير ملف JSON، **مشفّر بكلمة مرور اختيارية** (`lib/security/cryptoText.ts`: PBKDF2-SHA256 + تشفير موثّق)، ولا يُترك ملف المرضى في الكاش بعد المشاركة. نسخة العدّادات المشفّرة: `lib/countdown/backup.ts`.
- **مزامنة سحابية اختيارية:** `lib/sync/cloudSync.ts` (+ `lib/sync/listSlice.ts`: شريحة القوائم والحقول المحلية فقط، و`lib/sync/syncPlan.ts`: قرارات السحب والرفع النقية `planPull`/`planPush`/`sendRows`) + `components/app/CloudSync` + `lib/sync/supabase.ts` (مفتاح publishable، الحماية الفعلية بسياسات RLS). كل شريحة (slice) تُرفع صفوفًا `{id, data(jsonb), deleted, updated_at}`؛ عند تعديل محلي وسحابي معًا يُدمج حقلًا بحقل (`lib/sync/syncMerge.ts`). لقطة المزامنة تُقرأ/تُكتب عبر التخزين المشفّر. **حقول جديدة داخل الكائنات تُزامَن تلقائيًا** لأن الصف كائن كامل.
- **استيراد قديم:** `lib/backups/legacyImport.ts` (JSON من برنامج العيادة السابق)، شاشة `clinic/import`.

## 8) قاعدة البيانات (Supabase) — `supabase/migrations`
`0001` (مُعاد بناؤه): `profiles`, `planner_events|tasks|notes|alarms`, `clinic_patients|appointments|sessions|payments`. `0003` سحب صلاحيات anon من جداول العيادة. `0004` أدوية/وصفات/مخزون/حركات. `0005` خطط العلاج. `0006` مصاريف. `0007` قائمة الأسعار/الانتظار/التعقيم. `0008` تقويم/موافقات/أقساط/مخبر. `0009` لثة/فحوص/فواتير. `0010` مزامنة النوم/الصلاة/القرآن/الطقس. `0011` `countdowns`. (لا يوجد `0002` في المجلد.) أي حقل جديد في الكائنات لا يحتاج هجرة لأن البيانات jsonb؛ الهجرة مطلوبة فقط لجدول جديد.

**الفهرس الكامل (0001–0020)، والنسخ الاحتياطي قبل أي ترحيل، والتراجع، وإضافة ترحيل جديد: `supabase/README-AR.md`.** (`scripts/tests/project/test-migrations.ts` يفشل إن نسيتَ توثيق ترحيل.)

> **تعدد المستخدمين:** ترحيل `0013_clinics.sql` أضاف العيادات والأعضاء والأدوار (المرحلتان 1 و2: المفتاح `(clinic_id,id)`، `lib/account/clinicOrg.ts`، `lib/sync/syncRunner.ts`، شاشة `clinic-members`). التفاصيل والمراحل في `docs/archive/MULTIUSER-AR.md`.
> **حذف الحساب (B16):** ترحيل `0024_delete_account.sql` (طلب بمهلة 120 يومًا، نقل العيادة لطبيب أو أرشفتها قراءة فقط، تراجع، حذف نهائي مجدول) وواجهته: `lib/account/accountDeletion.ts` (منطق نقي) و`components/settings/DeleteAccountCard.tsx` في `account.tsx`. بعد المسح المحلي تُنسى لقطة المزامنة (`forgetSyncState`) كي يعيد التراجع سحب البيانات.

## 9) الودجتات
`src/widgets/*`: Today, Tasks, Clinic, Prayer, Weather, Quran, Alarm, Countdown, CountdownList. سياق الودجت **لا يحمّل متاجر التطبيق**؛ لذلك تُغذّى من لقطة `widgetData.ts` (تقرأ التخزين عبر `peekSecure`) وتُحدَّث بـ`updateWidgets.ts`/`AppSync`. التسجيل في `widget-task-handler.tsx` وإضافة `react-native-android-widget` في `app.json`. إضافة ودجت = مكوّن + تسجيل + لقطة بيانات + إعادة بناء.

## 10) التصميم والاصطلاحات
- **RTL دائمًا.** الأرقام تُعرض لاتينية؛ `lib/common/format.ts` يحوّل الأرقام العربية. التواريخ نصًا محليًا `YYYY-MM-DD` (`lib/common/dates.ts`)، والأوقات `HH:mm`؛ لا تستعمل `toISOString` للتواريخ المحلية.
- **ألوان الأنواع:** `constants/shiftTypes.ts` (`TYPE_META`, `applyTypeSettings`) تتبع إعدادات أماكن العمل؛ استدعِ `hooks/ui/useTheme` في أي مكوّن يقرأها. أصناف Tailwind المخصّصة: `bg-hospital`, `bg-private`, `text-private-ink`, `bg-private-soft`... (`tailwind.config.js`).
- **الهوية:** كحلي `#0B4F73`، أزرق `#66ABCF/#0E6FA5`، كريمي `#FFF9C9`، خلفية `#F2F8FC`، حدود 2px وزوايا كبيرة.
- **مكوّنات الواجهة:** `components/ui` (Screen, Card, Chip, Button, Field/FieldRow, Sheet, Text `w="bold|semi"`, EmptyState/SectionHeader, Fab، وSegmented داخل Chip.tsx؛ والمنتقيات DateField/TimeField في `components/ui/pickers.tsx`). استعملها بدل بناء عناصر جديدة.
- **الضغط:** استورد `Pressable` من `@/components/ui/Press` (لا من react-native): منطقة ضغط أوسع وتسامح مع انزياح الإصبع. أي ScrollView/FlatList جديد يحتاج `keyboardShouldPersistTaps="handled"` وإلا ضاعت أول ضغطة عند فتح الكيبورد. الحد الأدنى للهدف اللمسي 40-44dp.
- **SVG بحجم النسبة المئوية:** لا تستعمل `<Svg width="100%" height="100%">` لملء حاوية متغيّرة (تدوير الشاشة يُبقي الحجم القديم على أندرويد)؛ استعمل `components/ui/FitSvg` الذي يقيس ويمرّر أرقامًا.
- **بطاقات الرئيسية:** كل كتلة داخل `BlockBox` (يقيس العرض)؛ استعمل `useCompact()` لشكل مدمج، وسجّل الحد الأدنى لعرضها في `MIN_SPAN` (`store/settings/useHomeLayout.ts`).
- **مستندات PDF:** القوالب في `lib/documents/pdfHtml.ts` (HTML موحّد: `page()` + `patientBlock/cards/teethChart`)، والسياق من `lib/documents/docCtx.ts: buildDocCtx()` (هوية العيادة من الإعدادات + ترقيم `RX-2026-0007` عبر `docSeq`). التصدير `lib/documents/pdf.ts: sharePdf` (A4 + تضمين خط Cairo + `pdfStamp.restampPdf` للهوامش والترقيم). أي مستند جديد: دالة HTML تستعمل `page(ctx, kind, title, body)` ثم `sharePdf`، وأضف حالة في `scripts/tests/documents/test-pdf.ts`. لا تعتمد على `@page` للهوامش (أندرويد يتجاهله).
- **منطق نقي أولًا:** ضع الحسابات في `src/lib` بلا React/مخازن، والواجهة تستدعيها (مثال: `needs.ts`, `periodic.ts`, `clinicLink.ts`).
- لا تستعمل `useSmartPatient` للعرض فقط (ينشئ مواعيد تلقائية)؛ استعمل `usePatientTypes`.

## 11) ملفات قديمة/ميتة (لا تحذفها دون سبب)
- `(tabs)/focus.tsx`, `(tabs)/tasks.tsx`, `docs.tsx`: إعادة توجيه لمسارات قديمة (التحديث بالـzip لا يحذف الملفات، لذلك بقيت).
- `src/_dormant/*`: سمات وكتالوج ودجتات احتياطي غير مفعّل (شرح التفعيل في `_dormant/README.md`).
- CI يحذف: `src/components/focus`, `src/components/forest3d`, `useFocus.ts`, `focusStats.ts`, `(tabs)/docs.tsx`, `MERGE-AR.md`.
- `CHANGES-AR.md` سجل تغييرات بالدفعات؛ `README-AR.md` دليل تشغيل أولي؛ `COUNTDOWNS-AR.md` عن لحظاتي.

## 12) قواعد العمل (مختصر `AGENTS.md`)
- المستودع `Dralteesh/dp`، فرع وحيد `main`. المستخدم يعمل من Termux (`~/dp`) وعنده أمر `up` ينزّل أحدث `dp-main*.zip` من `~/storage/downloads` ويفرده فوق المشروع ثم commit/push. عند الخلاف نسخة المستخدم هي المعتمدة. لا تطلب منه أوامر أخرى ولا لصق توكن.
- **التسليم:** zip كامل يبدأ اسمه بـ`dp-main` والملفات في جذره، لا مقاطع كود يدوية.
- لا تغيّر شكل البيانات المخزَّنة أو مفاتيحها دون ترحيل ونسخة احتياطية (انظر `lib/data/migrateClinic.ts` نموذجًا).

## 13) معجم المصطلحات
| عربي | في الكود |
|---|---|
| مناوبة/دوام | `PlannerEvent` بنوع (`hospital`/`maxillo`/`private`/`personal`/`w1..w8`) |
| مكان عمل | `WorkplaceConfig` |
| لحظاتي | countdowns |
| منبّه إجباري | alarmageddon + تحدّيات (`AlarmChallenge`) |
| خطة علاج / بند | `TreatmentPlan` / `PlanItem` |
| جلسة | `ClinicSession` (إجراء منجَز بتكلفته) |
| ذمّة/رصيد | `patientBalance` = جلسات − دفعات |
| يحتاجون موعدًا | `lib/patients/needs.ts` |
| متابعة دورية | `lib/patients/periodic.ts` |
| مخبر | `LabOrder` |
| قائمة انتظار | `WaitEntry` |
| الواجهة الجديدة/الكلاسيكية | `uiMode: "planner"` / `"classic"` |


## الشعار (الجمجمة)
`components/brand/` — `SkullArt.ts` (مسارات SVG مولّدة)، `Skull.tsx` (مكوّن بحالات mood)، `SkullSplash.tsx` (سبلاش متحرك). `auth/AuthMascot.tsx` يستعملها. أيقونة التطبيق (`assets/icon.png`) لم تُغيَّر.

## دليل الميزات (جولة أولى + «ما الجديد»)
- المحتوى والمنطق النقي: `src/lib/guide/featureGuide.ts` (`GUIDE_ITEMS`, `guideMode`, `promptItems`, `guideSections`). لكل بند `since`؛ `GUIDE_VERSION` أعلى رقم.
- العرض: `src/components/guide/GuidePrompt.tsx` (نافذة تلقائية من `_layout.tsx`، مرة لكل إصدار، لا تظهر فوق الإعداد الأولي أو القفل أو المنبّه) و`src/app/guide.tsx` (الدليل الكامل بالبحث والخطوات).
- الحالة: `useDevice.guideSeen` (لهذا الجهاز فقط، لا تُزامَن) و`useLockUi.covering` (القفل يعلن أنه يغطي الشاشة، في `LockGate` و`LockGate.web`).
- المداخل: الإعدادات (كلاسيكي وplanner) والبحث وأدوات العيادة. الاختبار: `scripts/tests/guide/test-feature-guide.ts`.

