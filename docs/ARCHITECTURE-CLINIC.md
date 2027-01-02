# ARCHITECTURE-CLINIC — دليل قسم العيادة (للذكاء الاصطناعي وللمطوّرين)

> للصورة العامة للمشروع اقرأ `ARCHITECTURE.md` أولًا، ثم هذا الملف قبل أي تعديل في العيادة. حدّثه مع كل تغيير يمس الأقسام أو نموذج البيانات.

## 1) ما هذا المشروع
- تطبيق **DoctorPlanner (dp)**: Expo / React Native + NativeWind + expo-router، واجهة عربية RTL.
- يجمع **مخطِّط الطبيب** (مناوبات، صلاة، منبّهات، طقس...) و**قسم العيادة** (`/clinic/*` وتبويب `(tabs)/clinic`).
- الحالة في مخازن **zustand** مع persist: بيانات المرضى (العيادة والإضافات والمخطّط) عبر `secureStorage` المشفّر بمفتاح في Keystore (`lib/data/secureStore.ts`, `lib/security/vault.ts`)، والباقي AsyncStorage (مفاتيح في `src/lib/data/storage.ts`). أي بيانات مرضى جديدة يجب أن تمر عبر `secureStorage` لا `AsyncStorage` مباشرة. لا خادم إلزامي؛ المزامنة السحابية اختيارية (`lib/sync/cloudSync.ts`, Supabase).
- هذا الملف يخص **العيادة** فقط.

## 2) الفكرة المركزية: كل شيء مترابط
```
المريض ──< بنود خطة العلاج (PlanItem: سنّ واحد + سعر + dueOn + flow)
   │              ▲                │ عند الإنجاز
   │              │ planItemIds    ▼
   ├──< الموعد (Appointment: teeth, planItemIds, extra) ──► الجلسة (ClinicSession) ──► الرصيد (جلسات − دفعات)
   │                                   │ إنهاء الزيارة (completeVisit)
   │                                   ├──► الدفعة (Payment)
   │                                   ├──► زيارة تقويم (OrthoCase.visits)
   │                                   └──► بند المرحلة التالية (dueOn) ──► «يحتاجون موعدًا»
   └──< قواعد المتابعة الدورية (Patient.followUps) ──► «المتابعة الدورية»
```
القاعدة: **الموعد هو مركز العمل**. تحديد الأسنان في نموذج الموعد يبني بنود الخطة، وإنهاء الزيارة ينجزها ويحاسب ويقترح التالي.

## 3) نموذج البيانات (`src/types/index.ts`, `src/types/extras.ts`)
| النوع | أهم الحقول |
|---|---|
| `Patient` | `id, name, phone, birthYear, status, teeth (حالة كل سن FDI), toothMarks, bridges, dentition, types (يدويًا), alerts, followUps?: FollowUpRule[]` |
| `Appointment` | `patientId, date (YYYY-MM-DD), startTime, durationMin, procedure, status, notes, **planItemIds?**, **teeth?**, **extra?: ApptExtra**, **visitDone?**, **startedAt?/endedAt?** (مؤقت الجلسة؛ `lib/schedule/chairTime.ts`), **confirmedAt?/confirmAskedAt?** («مؤكد»/«أُرسل»؛ `lib/schedule/apptConfirm.ts`) |
| `TreatmentPlan` | `patientId, title, items: PlanItem[]` |
| `PlanItem` | `procedure, tooth? (قديم، نص), **teeth?: string[]**, cost, **discount?, discountNote?**, done, sessionId?, **dueOn?**, **flow?: {id, step}**` |
| `Expense` / `InstallPlan` | `Expense.planId?` (مصروف على خطة)، `InstallPlan.treatmentPlanId?` (تقسيط خطة علاج) |
| `ClinicSession` | `patientId, date, procedure, tooth?, cost, notes` — تُنشأ عند إنجاز بند أو إضافة يدوية |
| `Payment` | `patientId, date, amount, foreign? (دولار), note, planId? (الخطة المدفوع لها)` |
| `FollowUpRule` | `id, label, everyDays, matchSource? (regex نصًا), anchor, active` |
| `ApptExtra` | `ortho{work,wire,elastics,nextWeeks}, implant{stage,system,size,lot}, endo{stage,canals}, crowns{stage}, pedo{work,coop}` (`coop` تعاون الطفل 1–4) |
| `extras.ts` | `LabOrder`, `OrthoCase{visits[]}`, `WaitEntry`, `PriceItem` (قائمة الأسعار) وغيرها |

الحقول **الجديدة** (بخط عريض) كلها اختيارية → البيانات القديمة تعمل كما هي. أسنان البند الجديد: **سنّ واحد لكل بند** (لحساب سعره وإنجازه منفردًا). الأسنان بترقيم **FDI** نصًا (`"16"`).

## 4) المخازن (`src/store`)
- `useClinic.ts`: المرضى، المواعيد، الخطط، الجلسات، الدفعات. إجراءات مهمة: `addAppointment` (يُرجع id), `updateAppointment`, `setAppointmentStatus`, `addPlanItem`, **`addPlanItems(patientId, items) → ids`** (يضيف لأحدث خطة أو ينشئ «خطة علاج»), **`patchPlanItem`**, `completePlanItem(planId, itemId, date)` (ينشئ جلسة بتكلفة البند)، `addPayment`, `updatePatient`. الدالة `patientBalance(id, sessions, payments)` تحسب الرصيد.
- `useExtras.ts`: المخبر `labOrders/addLab`، التقويم `orthoCases/saveOrtho`، الانتظار `waitlist/setWaitStatus`، `priceList`.
- `useSettings.ts`: العملة `currency`، سعر الدولار `usdRate`، اسم العيادة.
- `useClinicTools.ts`: قائمة أدوات العيادة المعروضة.

## 5) منطق نقي (بلا React، قابل للاختبار) — `src/lib`
| الملف | الدور |
|---|---|
| `patientType.ts` | اكتشاف نوع المريض (`detectTypes/activeTypes`)، تقويم (`orthoNextVisit`)، زرع (`lastImplantSurgery`: الجراحة فقط)، المخبر (`needsFittingBooking`، `overdueLabOrders`)، `toggleTypePatch` |
| **`clinicLink.ts`** | `itemTeeth`, `openItems`, `scheduledItemIds`, `priceForProcedure`, `itemsForTeeth`, `findOpenFor`, `planSummary`, `isPlanProcedure` (الكشف/المراجعة لا يُنشئ بندًا) |
| **`workflows.ts`** | مسارات العلاج `FLOWS` (زرع، عصب، تاج، تقويم) و`nextStepAfter(item, doneOn)` ← المرحلة التالية وتاريخها |
| **`needs.ts`** | `computeNeeds(...)` ← «يحتاجون موعدًا» (نافذة 7/14/30 يومًا) |
| **`periodic.ts`** | `dueFollowUps(...)` و`followUpsAfterVisit(...)` وقوالب القواعد `RULE_TEMPLATES` و`periodLabel` |
| **`pedoCare.ts`** | رعاية الأطفال: `coopHistory/coopHint/lastCoop/setCoop` (سجل التعاون)، `fluorideSuggestion` (فلورايد كل 6 أشهر من آخر فلورايد/سدّ، تستعمله `typeFollowUps`)، `childVisitNumber/rewardFor` (مكافأة الطفل بعد الإنهاء، تعرضها `PedoReward.tsx`) |
| **`eruption.ts`** | دفعة pedo-eruption (د7): تتبّع بزوغ الأسنان. `Patient.eruption` (اختياري: FDI ← `{kind: shed\|erupted, on, prev?}`)؛ `markShed/undoShed` (سقوط سنّ لبني يضبط حالته «مفقود» في المخطط الموجود ويحفظ السابقة للتراجع)، `markErupted/undoErupted`، `successorOf/predecessorOf` (51→11، 54→14)، `eruptionStatus` (الساقطة، المتأخر بديلها 6 أشهر، نوافذ العمر التقريبية). واجهتها: قسم «بزوغ الأسنان» في `ToothPanel` وبطاقة `EruptionCard` في `TeethSection`؛ والساقطة تُستبعد من `AffectedTeethTable` وملخص الحالات |
| **`pedoDose.ts`** | حاسبة جرعة الأطفال ملغ/كغ + العمر (`calcDose`, `estimateAgeMonths`, `weightSanity`)؛ جدول الأدوية في `pedoDoseData.ts` مربوط بمعرّفات `rxCatalog.ts` (غير مُراجَع طبيًا حتى يضبط الطبيب `PEDO_DOSE_REVIEWED`)، تعرضها `PedoDoseCalc.tsx` من `RxAssist` |
| **`implantRecord.ts`** | خط الزرع الزمني `implantTimeline` وسجل الزرعات `implantRecords` (من المواعيد، بلا تخزين) |
| **`implantCare.ts`** | دفعة implant2: حالة موافقة الزرع ومسودتها (`implantConsentState/Draft`)، نص تعليمات ما بعد الجراحة (`implantAftercareText`، بلا جرعات) ونافذة التذكير (`aftercareDays`)، طلبات المخبر الخاصة بالزرعة وتأخرها (`implantLabs`: `LabOrder.forImplant` اختياري أو اسم العمل: دعامة/زرع)، والمتابعة السنوية (`yearlyRuleOf/newYearlyRule/yearlyDue` فوق قالب `IMPLANT_YEARLY` في `periodic.ts`) |
| **`implantPlan.ts`** | دفعة implant3: الخطة المالية للزرعة بمراحل. خطة علاج عادية عنوانها يبدأ بـ«خطة زرع» وبنودها «زرع - <مرحلة>» بحصص (40/10/10/15/25%): `implantPlanItems/splitByPct`، `implantPlanRows`، `releasedDue` (مجموع المراحل المنجزة − المدفوع = المستحق الآن)، `stageItemForAppt` (يعلّم بند مرحلة الموعد تلقائيًا في «إنهاء الزيارة»). واجهتها `components/clinic/plan/ImplantPlanBlock.tsx` في قسم «زرع» (لمن يملك `clinic_payments`)، و`proposalsFor` يتجاوز هذه الخطط فلا تُقترح مراحل مكرّرة |
| **`orthoCare.ts`** | دفعة ortho1: تسلسل الأسلاك `WIRE_SEQUENCE` و`wireIndex/wireProgress` (مطابقة متسامحة بالمقاس والخامة)، `orthoState` (السلك/المطاط/الفترة/ملاحظة آخر زيارة من المواعيد المنجزة وسجل `OrthoCase.visits`)، `orthoQuickVisit` (قالب «تفعيل» أو «تبديل سلك» يُفتح في نموذج الموعد بمعاملات `extra` و`notes`). واجهتها في قسم «تقويم» بـ`PatientTypePanel` وصفّ التسلسل في `ApptTypeSettings`. دفعة ortho2: `orthoDuration/durationLine` (شهر العلاج والمتوقع للإزالة والتأخر)، و`dueOrthoInstallment` (قسط التقسيط الذي يُسأل عنه في `VisitSheet`)؛ و`planVisit` يقبل `opt.installment` فيُنتج `payment` + `installment` ويعلّمه `visitFlow` مسدَّدًا مربوطًا بالدفعة. دفعة ortho3: تذكير واتساب `orthoElastics/orthoRetainer` (في `waTemplates.ts`، متغيّر `{المطاط}`) وصور التقويم الموجّهة في `lib/dental/orthoPhotos.ts` (ثماني زوايا `ORTHO_VIEWS`، المرحلة = نوع الصورة، الزاوية = `caption`، بلا تغيير في شكل البيانات) وواجهتها `photos/OrthoPhotoSet.tsx`؛ و`pairBeforeAfter` يطابق زاوية التقويم نفسها |
| **`visitFlow.ts`** | `completeVisit(apptId, opts)` و`proposalsFor(...)` — يقرأ المخازن عبر `getState()` |
| **`migrateClinic.ts`** | ترحيل لمرة واحدة بنسخة احتياطية قبله |
| `planWizard.ts`, `autoSlot.ts`, `conflicts.ts`, `currency.ts`, `dates.ts` | معالج خطة العصب، إيجاد وقت فارغ، تعارض المواعيد، العملات، التواريخ |

## 6) الشاشات والمكوّنات
- (2026-12-24) الاسم الوحيد للقائمة `/clinic/waitlist` هو «يحتاجون موعدًا»، وزر ترويسة العيادة يفتحها؛ `/clinic/followups` من «الأدوات». بطاقات `PatientStatusHeader` تفتح أقسامها. «حجم الخط» يُطبَّق في `ui/Text` عبر `lib/theme/textScale`؛ للمساحات الثابتة `maxScale`، وللشاشات المجمّدة `keepSizes`.
**الشاشات (`src/app`)**
- `(tabs)/clinic.tsx`: لوحة العيادة (جدول اليوم، «يحتاجون موعدًا» أعلى 4، المرضى). زر «تم» يفتح `VisitSheet` إن كان للموعد بنود/إعدادات نوع.
- `clinic/today.tsx`: ترويسة شاشة اليوم فقط. التدفّق (وصل ← بدأ ← إنهاء ← دفع، الأسنان والتنبيهات والرصيد، شريط المال، تأكيد الغد) في `components/clinic/today/TodayFlow.tsx`، وهو نفسه يظهر في تبويب «اليوم» (`hub/DayTab.tsx`) على الهاتف حين يكون التاريخ المحدد هو اليوم؛ بقية الأيام تعرض البطاقات القديمة، وويندوز العريض (`DayColumns`) لم يتغيّر. في `TodayFlow` بطاقة كبيرة واحدة (من على الكرسي في `ChairNow`، وإلا التالي)، والباقي أسطر تفتح ورقة الموعد بتفاصيله وأزراره.
- `clinic/appointment-form.tsx`: **نموذج الموعد (قلب الربط)**: المريض ← `PatientStatusHeader` ← `ApptTypeSettings` ← `ApptTeethSection` ← معاينة «سيُضاف للخطة» ← الوقت/الإجراء. عند الحفظ: ينشئ بنود الخطة (سنّ لكل بند، السعر من قائمة الأسعار، دون تكرار بند مفتوح مطابق)، ويربطها بالموعد، ويحذّر من تعارض الوقت وتركيب تاج قبل وصول المخبر. حالة خاصة: إجراء عصب بلا خطة عصب ← يعمل معالج `PlanWizard` ثم يُربط الموعد ببند العصب.
- `clinic/waitlist.tsx`: تبويب «يحتاجون موعدًا» (`useNeeds`) + «منتهية».
- `clinic/followups.tsx`: تبويبات «متابعة دورية» (المستحقة/كل القواعد/اقتراحات)، «تذكير»، «استدعاء».
- **قوالب الجلسات والوصفات** (`lib/treatment/templates.ts` نقية، `clinic/templates.tsx`): قوالب شخصية للطبيب في الإعدادات (`sessionTemplates`/`rxTemplates`، تُزامَن مع `user_settings` تلقائيًا لأنها ليست من `CLINIC_SETTING_KEYS`). تُنشأ بزر «حفظ كقالب» في `SessionSheet` و`prescription-form`. تطبيق القالب يملأ الحقول فقط، فتبقى الوصفة تمرّ على فحص الحساسية. لا محتوى طبي جاهز.
- **«بدأ العلاج»** (`lib/schedule/chairTime.ts` نقية + `ChairNow` + `today.tsx`): لا حالة موعد جديدة؛ «على الكرسي» = `arrived` + `startedAt` ولم تُنجَز الزيارة. فكل ما يقرأ `arrived` (الإحصاءات، «يحتاجون موعدًا»، الأجهزة القديمة) لا يتأثر. `endedAt` يُختم في المخزن (`withChairStamp` داخل `updateAppointment`/`setAppointmentStatus`) فيشمل `completeVisit`.
- **حجز المتابعة بعد الزيارة**: تعرض `VisitSheet` قواعد المتابعة النشطة المطابقة لإجراء الموعد كتوصيات بحسب `everyDays`. «إنهاء وحجز» يُنهي الزيارة ويفتح نموذج موعد مع المريض والإجراء والتاريخ المقترح؛ لا يُنشأ موعد حتى يراجع الطبيب الوقت ويحفظ. ويمكنه إنهاء الزيارة دون حجز. التاريخ المقترح = تاريخ الزيارة + الفترة، أو اليوم إن كان مستحقًا بالفعل.
- `clinic/link-appts.tsx` **(جديد)**: اقتراح ربط المواعيد القادمة غير المربوطة ببنود الخطة المفتوحة (`lib/schedule/apptLinks.ts`: دوال نقية؛ `exact` بنفس الإجراء والسن، و`likely` حين بند واحد مطابق وبلا أسنان). لا ربط تلقائي؛ يعدّل `planItemIds` فقط ومعه «تراجع». ينبّه إليه `LinkApptsHint` في «يحتاجون موعدًا».
- `clinic/plan.tsx`: الخطة؛ إضافة بند باختيار الأسنان من المخطط (بند لكل سن)، زر حجز لكل بند.
- `clinic/patient/[id].tsx`: ملف المريض؛ `PatientStatusHeader` وزر «احجز موعدًا لبنود الخطة».
- الباقي: `ortho`, `lab`, `prices`, `invoices`, `installments`, `perio`, `exams`, `consents`, `inventory`, `expenses`, `reports`, `insights`, `sterilization`, `drugs`, `prescription-form`, `patient-form`, `patient-docs`, `procedures`, `import`.

**المكوّنات (`src/components/clinic`)**: `ApptTeethSection` (مخطط + تحديد متعدد + ربط بنود)، `ApptTypeSettings` (أنواع المريض + إعدادات تقويم/زرع/عصب/تيجان/أطفال)، `VisitSheet` (إنهاء الزيارة)، `PatientStatusHeader` (الحالة الآن)، `NeedsList`, `DaySchedule`, `PatientTypePanel`, `PlanWizard`, `ToothPanel`, `MedicalAlertBar`, `ClinicToolsSheet`...

أدوات العيادة (الدرج): الربح والإحصاءات والإغلاق و«اليوم» بلا بطاقات؛ الثلاثة الأولى تبويبات داخل بطاقة «التقارير والإغلاق». اسم المريض في المخبر والأقساط والفواتير يفتح ملفه (`useOpenPatient`).
`src/components/clinic/teeth/Odontogram.tsx`: مخطط الأسنان؛ الخاصية الجديدة `highlight?: string[]` لتحديد متعدد.
**Hooks**: `usePatientTypes` (أنواع بلا آثار جانبية)، `useNeeds(windowDays)`، `useSmartPatient` (⚠ ينشئ مواعيد تلقائية — لا تستعمله في العرض فقط).

## 7) المسارات الرئيسية (Flows)
1. **حجز موعد** (`appointment-form`): المريض ← نوع الإجراء ← اليوم والوقت ← إعدادات النوع ← «الأسنان» (قسم مطويّ) ← خطة العلاج والتكلفة (`ApptPlanSection`، تظهر عند وجود أسنان أو بنود: تكلفة كل سن تُعدَّل يدويًا وإلا من قائمة الأسعار، اختيار الخطة المستهدفة أو «خطة جديدة»، ربط البنود المفتوحة) ← (اختياري) دفعة مقدّمة تُسجَّل بـ`planId` ← حفظ ← تُنشأ البنود وتُربط (`planItemIds`, `teeth`).
2. **إنهاء الزيارة** `completeVisit`: (1) `completePlanItem` لكل بند محدد ← جلسة بتكلفته. (2) زيارة تقويم في `OrthoCase.visits` إن وُجد `extra.ortho.work`. (3) جلسة بتكلفة 0 إن لم تُنجَز بنود وكان هناك `extra` (ليلتقطها كشف الأنواع). (4) دفعة إن أُدخل مبلغ. (5) بنود المرحلة التالية بـ`dueOn` عبر `nextStepAfter`. (6) الموعد `status: "done"` و`visitDone: true`.
3. **يحتاجون موعدًا** `computeNeeds`: بنود مفتوحة (بلا موعد مجدول يغطيها؛ `dueOn` ضمن النافذة أو بلا تاريخ) + تقويم مستحق بلا موعد + مخبر وصل بلا حجز تركيب + إدخالات الانتظار اليدوية. مرتّبة بالأعجل.
4. **المتابعة الدورية**: `Patient.followUps`؛ المستحق = آخر زيارة مطابقة (`matchSource` أو أي زيارة) + `everyDays`. التأجيل يرفع `anchor`.
5. **المراحل**: عند إنجاز بند يطابق مرحلة (بالاسم أو `flow`) يُقترح بند المرحلة التالية بتاريخ مستهدف، ويقبله المستخدم في `VisitSheet`.

## 8) قواعد العمل المهمة
- الرصيد = مجموع كلف الجلسات − الدفعات. لا يُحتسب بند خطة قبل إنجازه.
- بند لكل سن؛ لا تكرّر بندًا مفتوحًا لنفس (الإجراء، السن).
- `isPlanProcedure`: «كشف/استشارة/مراجعة/متابعة/فحص/تنظيف» لا تُنشئ بند خطة.
- `lastImplantSurgery` يتجاهل مراحل (تركيب/طبعة/اندماج/متابعة/كشف/تاج/دعامة) حتى لا تتكرر المتابعات التلقائية.
- المواعيد التلقائية (زرع/تقويم) تأتي من `useSmartPatient` + `patientType.ts` (وسم `[auto:...]` في الملاحظات).
- ألا تُغيَّر مفاتيح التخزين أو شكل البيانات القديمة دون ترحيل ونسخة احتياطية.

## 9) الترحيل والنسخ الاحتياطي
- `migrateClinic.ts` يعمل عند الإقلاع (من `app/_layout.tsx`) مرة واحدة: ينسخ بيانات العيادة إلى المفتاح `dp.clinic.backup.pre-link` **عبر التخزين المشفّر** (`lib/data/secureStore.ts`) **أولًا** ويتحقق من تطابقها (إن فشلت النسخة لا يرحّل)، ثم يملأ `teeth[]` من `tooth` النصّي. علامة الإنجاز: `dp.clinic.link-migration.v1`.
- النسخ الاحتياطي العام: `lib/backups/backup.ts`, `lib/backups/backupFormat.ts` (الحقول الجديدة داخل المرضى/الخطط/المواعيد فتُحفظ تلقائيًا).

## 10) أوامر وملاحظات
- التحقق: `npx tsc --noEmit` ثم `npx expo export --platform android` (الدفع إلى `main` يبني APK عبر GitHub Actions).
- اختبار المنطق النقي: ملفات `lib/treatment/clinicLink|workflows` و`lib/patients/needs|periodic` لا تستورد React أو المخازن.
- أفكار لاحقة: تحسين إدارة قواعد المتابعة بحسب ملاحظات الأطباء.

## 11) مالية خطط العلاج (`src/lib/money/planFinance.ts` — نقي)
- **الصافي** `itemNet = cost − discount`؛ إنجاز البند ينشئ جلسة بالصافي (فيبقى `patientBalance` صحيحًا).
- **توزيع الدفعات** `patientPlanFinance(plans, payments, expenses, patientId)`: دفعات `planId` تخص خطتها؛ الدفعات العامة (بلا خطة) توزَّع على الخطط من الأقدم؛ ثم تُوزَّع دفعة كل خطة على بنودها بالترتيب ← حالة كل بند `paid|partial|unpaid`، المتبقي، مصاريف الخطة والربح (`مدفوع − مصاريف`).
- `distributeDiscount`: خصم نسبة/مبلغ على بنود الخطة غير المنجزة بالتناسب.
- **الواجهة**: `clinic/plan.tsx` (حساب المريض، دفعة/خصم/مصروف/تقسيط/فاتورة لكل خطة، حالة دفع كل بند، تذكير واتساب)، `VisitSheet` (اقتراح كلفة الزيارة/متبقي الخطة وتسجيل الدفعة على الخطة عبر `completeVisit.paymentPlanId`)، `usePlanDebts` (قائمة «خطط العلاج (المتبقي)» في المالية بالواجهتين)، `useDebts` (شارة «عليه X» في بطاقة الخط الزمني)، `PatientStatusHeader` (واتساب)، `installments`/`invoices` تستقبل `planId` من شاشة الخطة، `reports` (متوسط ونسبة كل إجراء).

## 12) أدوات مالية إضافية
- **تعديل الدفعة/الذمة** `EditMoneySheet` (المبلغ، التاريخ، الملاحظة، الخطة، حذف، إيصال PDF) من ملف المريض والخطة والمالية؛ متجر: `updatePayment`/`updateSession`.
- **إيصال** `receiptHtml` + `lib/documents/receipt.ts#shareReceipt`؛ خيار «إرسال إيصال بعد الحفظ» في `MoneyAddSheet`. **كشف الحساب** `statementHtml(..., plans?)` يطبع الخطط والخصومات وحالة الدفع.
- **ربط الدفعات القديمة** `clinic/link-payments` (اقتراح أحدث خطة قبل تاريخ الدفعة). **الإغلاق اليومي** `clinic/daily-close`.
- **تنبيهات الذمم** (`notifications.ts`): نص تذكير الموعد يتضمن الذمة + تنبيه `debt-<apptId>` الساعة 9 صباح اليوم السابق (`AppSync` يعيد الجدولة عند تغيّر الجلسات/الدفعات).
- **الحزم** `TreatmentPackage` في `useExtras.packages` (تُنسخ احتياطيًا): تُنشأ من الأسعار وتُضاف من الخطة؛ الفرق عن مجموع أسعار القائمة يُوزَّع خصمًا بالتناسب (`discountNote = حزمة: ...`).

## 13) تقارير وضبط مالي
- **الاسترداد**: `Payment.refund` بمبلغ سالب (يُنقص المقبوض ويزيد رصيد المريض تلقائيًا في كل المجاميع)؛ يُضاف من «+» ← «استرداد لمريض» بسبب إلزامي.
- **قفل الأيام**: `settings.closedThrough` (يُزامَن ويُنسخ مع الإعدادات). `lib/money/closedDays.ts#confirmIfClosed` يطلب تأكيدًا قبل إضافة/تعديل/حذف حركة بتاريخ مغلق. يُضبط من «الإغلاق اليومي».
- **الهدف الشهري**: `settings.collectionGoal` و`GoalBar` (الرئيسية، المالية بالواجهتين، الربح الشهري).
- **الربح الشهري** `clinic/profit` + `lib/money/profit.ts` (نقي) + `profitHtml`؛ **تصدير Excel** `lib/documents/exportXlsx.ts` (حزمة `xlsx`): أوراق الملخص/الدفعات/المصاريف/الذمم/الخطط.
- **بحث شامل** `clinic/search` (مرضى، خطط، دفعات، جلسات، مواعيد؛ يطبّع الحروف العربية والأرقام).
- **مسودة الحجز** `store/clinic/useApptDraft` (مشفّرة): حفظ تلقائي لموعد جديد واستعادة عند الفتح (36 ساعة).
- **المزامنة**: كل الحقول الجديدة داخل `data` jsonb فتُزامَن تلقائيًا؛ الحزم لها جدول `clinic_packages` (ترحيل `0012`) ويُتخطّى إن لم يُنفَّذ.

## 14) جودة وتنبيهات وخصوصية
- **اختبارات** `scripts/tests/money/test-finance.ts` (توزيع الدفعات، الخصم، الاسترداد، ربح الخطة) تعمل في CI قبل البناء (`npm test`). **فحص أنواع قاتل فقط** `scripts/check-types.sh` (تعريف مكرّر/اسم غير معرّف/استيراد غير موجود) تحذيري (`continue-on-error`) ويظهر قبل Metro؛ بوّابة النجاح الفعلية هي `Check JS bundle`.
- **تنبيهات أسبوعية** `buildClinicWeekly`: السبت 9ص «ذمم متأخرة» (رصيد > 0 ولا دفعة منذ 30 يومًا)، الجمعة 10ص «نسخة احتياطية» إن مرّ أسبوع. لا تُكتب نسخ تلقائيًا: النسخة تحوي بيانات مرضى فتبقى بيد المستخدم (مشفّرة إن شاء).
- **دفعة الموعد**: `Payment.apptId` (زيارة منتهية أو عربون الحجز) ← شارة «دُفع X» على بطاقة الموعد.
- **أقساط الخطة**: اقتراح «أنشئ 3 أقساط» لكل خطة بقي منها مبلغ (`treatmentPlanId`).
- **كشف المريض** (`statementHtml`) فيه ملخص: تكلفة الخطط، الخصومات، المنجز، المدفوع، المسترَد، المتبقي.
- **وضع الخصوصية** `useDevice.hideMoney` + `fmtMoneyP`/`useHideMoney` (`lib/security/privacy.ts`) + `PrivacyToggle`: يخفي الأرقام في الرئيسية والمالية والخطط للواجهة فقط؛ PDF والواتساب والتصدير تبقى كاملة.
- حزم العلاج: `packageItems` (نقي ومُختبَر) يضمن أن صافي بنود الحزمة = سعرها دائمًا.

## 15) اختبارات وحرس إضافي
- `scripts/tests/treatment/test-clinic.ts` (40 اختبارًا): `clinicLink` (منع تكرار البند المفتوح لنفس الإجراء والسنّ، البنود المجدولة)، `workflows` (المرحلة التالية وتاريخها)، `needs` («يحتاجون موعدًا»: التجميع، المجدول، الإلغاء، النافذة، الترتيب). **`completeVisit` غير مغطّاة** لأنها تقرأ المخازن (SecureStore)؛ ما تعتمد عليه من دوال نقية مغطّى. لتغطيتها لاحقًا: استخراج نواتها كدالة نقية تأخذ الحالة وتُرجع التغييرات.
- `scripts/check-storage.sh`: يفشل في CI إن وُجد `AsyncStorage` داخل `app/clinic` و`components/clinic` و`app/planner` ومخازن المرضى.
- **المزامنة:** `listSlice(..., localOnly)`: حقل `signature` في الموافقات لا يُرفع للسحابة ويُحفظ محليًا عند السحب؛ التوقيع يبقى على الجهاز ويسافر عبر النسخ الاحتياطي المشفّر فقط.


### إنهاء الزيارة (اختبار)
`completeVisit` صارت غلافًا رفيعًا: `planVisit` في `src/lib/visit/visitPlan.ts` (نقية، بلا مخازن) تُرجع خطة أوامر، و`completeVisit` تنفّذها على المخازن بالترتيب: بنود ← تقويم ← جلسة النوع ← دفعة ← مراحل تالية ← إغلاق الموعد. مغطّاة بـ `scripts/tests/visit/test-visit.ts` (27 اختبارًا). `VisitOptions.note` (ملاحظة الزيارة): تُضاف لملاحظات الموعد، ولأول جلسة منجزة فقط، ولزيارة التقويم (`OrthoVisit.note`) ولجلسة النمط.


## صور المريض (قبل/بعد/أشعة)

- **الواجهة:** قسم «الصور» في ملف المريض (`components/clinic/patient/PhotosSection.tsx`)، يظهر لمن يقرأ `clinic_dental_exams` ويُضاف/يُعدَّل/يُحذف فيه لمن يكتب فيه (الطبيب). معرض مجمّع بالتاريخ مع مرشّح النوع، وعارض ملء الشاشة (`photos/PhotoViewer.tsx`) ومقارنة جنبًا إلى جنب (`PhotoCompare`) مع اقتراح تلقائي «قبل/بعد» بالسن أو الجلسة (`pairBeforeAfter`). الربط بالجلسة اختياري. صور قبل/بعد تُلتقط أيضًا من `VisitSheet` وتُحفظ بحقلين اختياريين `apptId` (الزيارة) و`type` (النمط)، وتُقارَن من الورقة ومن قسم النمط (`PatientTypePanel`).
- **التخزين:** كل صورة ملفان في مجلد التطبيق الخاص `patient-photos/` (`<id>.p` كاملة حتى 1600px، و`<id>.t` مصغّرة 256px)، **مشفّران بمفتاح الجهاز** (Keystore: AES-256-CBC + HMAC عبر `sealWithDeviceKey` في `secureStore.ts`). لا يُكتب JPEG خام على القرص؛ العرض من الذاكرة (data URI) وتُفرَّغ عند الذهاب للخلفية؛ لقطة الكاميرا المؤقتة ومخرجات المعالج تُحذف بعد الحفظ. إن تعذّر المفتاح فالصورة لا تُحفظ. الوصف (النوع، التاريخ، السن، الجلسة، التعليق، النطاق) في `store/clinic/usePatientPhotos.ts` عبر `secureStorage`.
- **ليست جزءًا من:** المزامنة السحابية، ولا النسخة الاحتياطية العادية (لا في `backupFormat.ts`)، فلا تدخل حارس `test-backup-coverage` (يفحص ما يُزامَن فقط).
- **نسخة الصور المستقلة (`lib/backups/photoBackup.ts` + `exportPhotoBackup/importPhotoBackup` في `patientPhotos.ts`):** من «الأمان» ← «نسخة الصور». تُقسَّم الصور إلى أجزاء (≈4MB خام لكل جزء)، كل جزء ملف `dp-photos-<تاريخ>-partNofM.dpphotos` مشفّر بكلمة مرور المستخدم بصيغة `cryptoText` نفسها (تعمل على أي هاتف)، يُكتب في مجلد يختاره (Storage Access Framework). الاستعادة تدمج ولا تستبدل (بمعرّف الصورة)، تتجاهل الصور الفاسدة وتحصيها، وتنبّه للأجزاء الناقصة وتمنع خلط عمليتي تصدير.
- **دورة الحياة:** تبديل الحساب (`wipeLocal`) يحذف كل الصور (خصوصية). تبديل العيادة لا يحذفها (غير قابلة للاسترجاع من السحابة)، وكل صورة تحمل `scope` (معرّف العيادة) فلا تُعدّ «يتيمة» إلا صور النطاق الحالي التي لا مريض لها. حذف مريض لا يحذف صوره (حذفه قابل للتراجع)؛ تُنظَّف يدويًا من الإعدادات. «حذف كل الصور» متاح مع تنبيه إن وُجدت صور غير محفوظة في نسخة.
- **ما لم يُنفَّذ:** رفع الصور للسحابة، نسخ صور تلقائي. الاختبار: `scripts/tests/backups/test-photos.ts` (النموذج والتقسيم والتشفير والتحقق والدمج). طبقة الملفات والواجهة تحتاج تجربة على جهاز.

## رابط المريض (4.5)
المريض ← `public-page/index.html` ← الدالتان العامتان `appt_link_get/appt_link_respond` ← جدول `clinic_appt_links` (لقطة: اسم العيادة، الاسم الأول، التاريخ، الوقت، هاتف العيادة + الرد). الطبيب: `useApptLinks` (`load` يقرأ الجدول، `create` يستدعي `create_appt_link`) و`lib/messaging/patientLink.ts` (الرسالة، الحالة، الانتهاء). الإلغاء تلقائي بمشغّل `private.revoke_appt_links` على `clinic_appointments`. الواجهة في `clinic/followups.tsx`. لا خصوصية تتسرب: لا إجراء ولا مال ولا اسم عائلة في اللقطة.


## مساعد الوصفة (rxCatalog / rxSafety / RxAssist)
- `rxCatalog.ts`: أدوية شائعة بأنظمة جرعة لكل فئة عمرية + وصفات جاهزة (بنود بخيارات مرتبة). `rxSafety.ts`: فحص التداخلات (التنبيهات المصنّفة + النص الحر في medicalAlerts + بقية الوصفة) وبدائل مرتبة وبناء الوصفة الجاهزة. دوال نقية بلا مخازن ولا بيانات محفوظة.
- `RxAssist.tsx` مشترك بين النموذج الكلاسيكي وbento؛ يكتب أسطرًا عادية (`PrescriptionLine`) فلا تغيير في النموذج أو المزامنة أو النسخ الاحتياطي. أضف دواءً جديدًا للكتالوج بإضافة عنصر في `CATALOG` (والاختبار يتحقق من اتصال فئات العمر وتعرّف الاسم).


## جهّز قبل الموعد وبحث النوع واليوم (أ6–أ9)

- `src/lib/treatment/labFlow.ts` (نقي): مراحل طلب المخبر `impression ← sent ← received ← trial ← fitted` (القيم القديمة sent/received/fitted صالحة بلا ترحيل)، `labNext`/`labStep`/`labHasPiece` (القطعة عند الطبيب: وصل أو تجربة)، تسميات الأزرار، `labSpecText` (مادة التاج • لون السن) و`labOrderMessage` (رسالة واتساب للمخبر). حقلا `shade` و`material` اختياريان في `LabOrder`. التأخر يُحسب على `sent` فقط. بطاقة «مخبر متأخر» في `TodayFlow` عبر `components/clinic/lab/LateLabCard.tsx`. الكفالة: `LabOrder.fittedOn/warrantyUntil` (اختياريان) و`warrantyInfo`، وواجهتها `LabWarranty.tsx`. `hooks/clinic/useLabAdvance.ts` هو المسار الوحيد لنقل الطلب بين المراحل: يسجّل `fittedOn` ويقترح حجز التركيب (`suggestsFitting` في `patientType.ts`) بنموذج موعد جاهز مربوط بالطلب. خطوات العصب: `ENDO_STEPS/endoSteps` في `patientType.ts` (الخطوة المتقدمة تعني ما قبلها منجزًا)، وزر «الخطوة التالية» يسجّل جلسة باسم الخطوة. **قياسات الأقنية (هـ2):** `Patient.endoCanals` (اختياري): سنّ FDI ← `{canals:[{name,wl,file?}], on}`، ودوالها النقية في `lib/dental/endoCanals.ts` (`setToothCanals/suggestCanalsText/cleanLen`)، ونافذتها `EndoCanalsSheet.tsx` من قسم «عصب»؛ وتُقترح في `ApptTypeSettings` (زر «قياسات محفوظة») للأسنان المختارة في الموعد، وتتقدّم على «آخر مرة». **عصب لم يكتمل (هـ3):** `endoStalled` (آخر جلسة عصب قبل 14 يومًا فأكثر، بلا حشو نهائي ولا موعد عصب قادم) يغذّي تنبيه قسم «عصب» وتلميح `nextStep`. **التاج بعد العصب (هـ4):** `crownSuggestion` (حشو نهائي خلال 90 يومًا ولا طلب مخبر ولا موعد/جلسة تاج للسن نفسه) ← زر «احجز تحضير التاج» يفتح موعد `تاج - تحضير وطبعة` بالسن ومرحلة التاج؛ ويُسأل عنه فور تسجيل خطوة الحشو النهائي، وجلسة الخطوة تحمل السنّ الأخير المعالَج.
- `src/lib/schedule/dayPrep.ts` (نقي): `visitTypes` (نوع الزيارة من الإجراء وحقول الموعد والعمر)، `dayPrep` ← `{ types, line, missing }` (سطر العدّة/المخبر/الموافقة، ونواقص: موافقة، أشعة، دفعة، قطعة مخبر). عرض فقط. حرّاس: لا حكم بغياب الأشعة على جهاز بلا صور (الصور لا تُزامَن)، ولا حكم بغياب الموافقة قبل أول موافقة في العيادة.
- `src/lib/patients/typeQuery.ts` (نقي): `parseTypeQuery` («تقويم غدًا»، «أحمد زرع») و`appointmentsByType`؛ تُستعمل في البحث الشامل (كلاسيكي وbento) و`buildPalette` (Ctrl+K).
- `src/lib/patients/typeColor.ts` + `useTypeColors`: ألوان الأنواع اختيارية (`useUiPrefs.typeColors`، مطفأة افتراضيًا). المصدر الوحيد للون هو `PATIENT_TYPES[k].hex`.
- واجهة: `TodayFlow.tsx` (+ `TypeBadge` و`DayPrepInfo`)، ومقبض الموعد في `DaySchedule.tsx`، وحلقة `LastProcBadge` في قائمتي المرضى.
- اختبار: `scripts/tests/schedule/test-day-prep.ts`.

## خطة الربط (دفعة المرحلة 1، 2026-12-20)

عمود فقري اختياري: الخطة ← الموعد ← الجلسة ← ما تفرّع عنها. كل الحقول الجديدة اختيارية فلا ترحيل، والقديم يُربط تقريبًا فقط حين يتطابق بلا لبس.

- **حقول `sessionId` (أ1):** في `Prescription` و`LabOrder` و`ConsentRecord` و`DentalExam` و`Payment` و`StockMove` و`SterilCycle` (والصور فيها الحقل أصلًا). المملوء فعلًا الآن: `SterilCycle.sessionId` فقط (د4).
- **المخبر ← الخطة (هـ1، هـ2):** `LabOrder.planId/planItemId`. `lib/treatment/labLink.ts` (نقية): `labPlanCandidates` (بنود تاج/جسر/قشرة مفتوحة، المطابق للسنّ أولًا) • `autoLabLink` (ربط تلقائي بمرشّح وحيد) • `labPlanItem` (البند المربوط إن كان مفتوحًا وإلا بند تاج وحيد بنفس السنّ) • `labFitParams` (وسائط نموذج الموعد). الواجهة: `LabPlanLink` في نموذج الطلب (كلاسيكي وbento) والطلب السريع في `ApptTypeSettings`. `useLabAdvance` يمرّر `teeth` و`planItemIds` عند «احجز التركيب».
- **إنهاء الزيارة (ج1، ج3):** `autoVisitItems(appt, plans)` في `visitPlan.ts` تعلّم مسبقًا البنود المطابقة (الإجراء + السنّ، أو بند وحيد بلا أسنان) لموعد غير مربوط، و`visitNeedsSheet(appt, plans)` يُظهر الورقة لها (DayTab وTodayFlow يمرّران الخطط). `nextPlanFollowUp` تقترح أقرب بند مفتوح لم يُنجَز الآن ولا يغطّيه موعد قادم (تُستثنى خطط الزرع المالية) بتاريخه المستهدف أو بعد `FOLLOWUP_DEFAULT_DAYS` (7) أيام؛ تظهر في `VisitSheet` فقط حين لا متابعة دورية ولا نمطية.
- **الكتالوج (د1):** `ProcedureDef.consentTemplateId` (معرّف قالب في `lib/treatment/consents`)؛ الافتراضي لـ«معالجة لبية» و«قلع» و«زرع». `requiredConsent(name, list)` في `lib/treatment/procedures.ts`. محرر «تعديل الإجراءات» يختاره. لا أثر على الزيارة بعد (د2 لاحقًا).
- **التعقيم (د4):** `suggestCycleForVisit` (أحدث دورة ناجحة صالحة ولم تُربط) و`newSessionIdsFor` في `lib/treatment/sterilization.ts`؛ `VisitSheet` يربطها بأول جلسة نشأت من الزيارة عبر `useExtras.updateCycle`. زيارة بلا جلسة ← لا ربط. كل دورة تُربط بجلسة واحدة.

### المرحلة 2 (أ2، أ3، ب1، ج2)

- **معرّف الزيارة (أ2):** `Appointment.sessionId` يُحجز عند «بدء الزيارة» (`startVisitPatch`) ويصير معرّف أول جلسة عند الإنهاء؛ `ClinicSession.appointmentId` يربط الجلسة بالموعد. لا جلسة فارغة عند البدء عمدًا (الجلسات تُقرأ كعمل منجز).
- **القديم (أ3):** `approxAppt/apptOfSession/visitKeyOf/visitGroups` في `lib/visit/visitLink.ts` (نقية): نفس المريض ونفس اليوم، بلا تخمين بين موعدين؛ للعرض فقط ولا تكتب.
- **البطاقة (ب1):** `visitDay(ref, data, sees)` تجمع ما في الزيارة بالربط الدقيق ثم التقريبي؛ التعقيم والمخزون دقيقان فقط (لا مريض لهما). الواجهة `VisitDayCard.tsx` (`useVisitGroups` + `VisitDayToggle`) في `SessionsSection` و`PatientSessionsBento`.
- **اقتراح الدفعة (ج2):** `listPriceSuggestion` و`dueInstallmentForPlan` تغذّيان أزرار `VisitSheet` (تملأ المقبوض فقط).



## خطة الربط، المرحلة 4 (2026-12-20)
- `lib/treatment/supplies.ts`: مواد الإجراء (`ProcedureDef.supplies`، كمية لكل سنّ) وخصمها من المخزون عند إنهاء الزيارة (`moveStock(..., sessionId)`).
- `lib/money/invoiceLink.ts`: الفاتورة من الجلسات المنجزة (سعر قبل الخصم + خصم البنود في «الحسم»)؛ يستعملها `invoices.tsx` وbento، وزر «فاتورة الزيارة» في `VisitDayCard`.
- `lib/money/itemStatement.ts` + `PlanStatementSheet`: كشف حساب كل بند (فوق `patientPlanFinance`).
- `lib/schedule/dayPrep.ts`: `linkStatus` يكمّل سطر الموعد من الروابط (بند اليوم، المخبر بالمعرّف، موافقة الكتالوج، نقص المواد)؛ و`startGaps` لتنبيه «بدء الزيارة».

## الجلسة الجارية (2026-12-20، الدفعة 1 من 7 — الخطة في `ROADMAP-AI.md` القسم 7)

- `lib/visit/liveSession.ts` (نقي): سجل البطاقات `LIVE_CARDS` (`key/title/icon/show(appt)`) و`liveCardsFor` و`canOpenLive` (= على الكرسي: `isInChair`) و`liveNoteValue/liveNoteChanged` و`liveItemLabels`. كل بطاقة جديدة سطر في السجل + فرع في `card()` داخل الورقة.
- `components/clinic/live/LiveSessionSheet.tsx`: ورقة تُفتح من `TodayFlow` (عند «بدء الزيارة» ومن زر «الجلسة» في `ChairNow`). تحفظ في `Appointment.liveNote` بعد 700ms من آخر كتابة وفورًا عند الإغلاق/الإنهاء؛ و`VisitSheet` يملأ ملاحظته منها. لا تغيير في `completeVisit` قبل الدفعة 7.
- الاختبار: `scripts/tests/visit/test-live-session1.ts`.
- **الدفعة 2:** `LIVE_CARDS` يأخذ `LiveCtx` (الموعد، `birthYear`، `canPhotos`، `canStock`، `hasSupplies`) فتقرّر كل بطاقة ظهورها؛ البطاقات في `components/clinic/live/`: `LiveCoopCard` (→ `extra.pedo.coop`)، `LiveSuppliesCard` (→ `Appointment.liveSkipSupply`، والخصم الفعلي في `VisitSheet` فقط)، `LivePhotosCard` (صور بـ`apptId`). `VisitSheet` يملأ `skipSupply` والتعاون منها. الاختبار: `scripts/tests/visit/test-live-session2.ts`.
- **الدفعة 3:** بطاقة `endo` في `LIVE_CARDS` (تظهر لـ`visitTypes` فيها endo ولمن `canPatients`) ← `LiveEndoCard` تحرّر `Patient.endoCanals` عبر `setToothCanals` (من `lib/dental/endoCanals.ts`) وتكتب نصّها في `extra.endo.canals` والمادة في `extra.endo.material`؛ المنطق النقي في `lib/visit/liveEndo.ts` (`canalsChanged` لا يحفظ قائمة فارغة فلا محو تلقائي). الاختبار: `scripts/tests/visit/test-live-session3.ts`.
- **الدفعتان 4 و5:** بطاقات `crowns` و`implant` و`ortho` في `LIVE_CARDS` (تظهر بـ`visitTypes`؛ `crowns` بلا شرط صلاحية، ونسخ المادة/اللون للمخبر بـ`canLab`). تكتب في `Appointment.extra.<type>` عبر `useExtraDraft` (`components/clinic/live/`) و`withExtra` من `lib/visit/liveExtra.ts` (الدمج يقرأ `extra` الحالي من المخزن لحظة الحفظ). حقول جديدة اختيارية: `extra.crowns.material/shade` و`extra.implant.torque`. المخبر: `crownLabTarget` (المربوط أو الطلب المفتوح الوحيد) و`labSyncPatch` (لا ينسخ إلا لحالة `impression`). «املأ من آخر جلسة» = `fillFromLast` فوق `remembered` مع استثناء موعد اليوم. الاختبار: `scripts/tests/visit/test-live-session4.ts` و`test-live-session5.ts`.
- **الدفعتان 6 و7:** `lib/visit/liveRx.ts` (نقية: اقتراح الوصفات الجاهزة حسب الإجراء `rxSetsFor`، ختم `sessionId`، `visitRx`، `linesToSave` يمنع تكرار الدواء في الزيارة، ومسودة في الذاكرة) و`components/clinic/live/LiveRxCard.tsx` (يعيد استعمال `RxAssist`؛ يحفظ بتأكيد الحساسية). `lib/visit/liveDetail.ts` (سطر «من الجلسة» يُلحق بملاحظة الجلسة المنجزة في `planVisit`) و`lib/visit/liveFinish.ts` (`crownLabDrafts` ← `VisitOptions.labs` ← `createCrownLabs` في `visitFlow.ts` بحالة «انطباع» ومعرّف الزيارة؛ و`visitNextSteps` المشتركة بين `VisitSheet` وبطاقة `LiveNextCard`). البطاقتان `rx` و`next` آخر `LIVE_CARDS` (`canRx`، `hasNext`). الاختبار: `test-live-session6.ts` و`test-live-session7.ts`.

## 13) الطبيب المسؤول وحالة الخطة (خطة التطوير — مرحلة 1)
- **الطبيب المسؤول**: `Patient.doctorId` (معرّف عضو العيادة) و`Patient.doctorName` (نسخة الاسم لتبقى معروضة بلا اتصال). الأعضاء الصالحون: دور طبيب أو مالك (`lib/patients/doctors.ts` نقي). جلب الأعضاء `hooks/clinic/useDoctors.ts` (ذاكرة مؤقتة بالجلسة، فشل الجلب = قائمة فارغة). الواجهة: `DoctorPicker` في `patient-form`، و`DoctorFilterRow` في `PatientsPane`/`PatientsTab` عبر `usePatientList` (`doctor`/`setDoctor`). كلاهما يختفي في العيادة ذات الطبيب الواحد. لا يوجد بعد تقييد صلاحيات «يرى مرضاه فقط».
- **حالة الخطة**: `TreatmentPlan.status?` (يدوي: مسودة/موافق عليها/ملغاة)، و«قيد التنفيذ/منتهية» تُشتقّان من البنود في `lib/treatment/planStatus.ts#planStatus` (اقرأ الحالة منه دائمًا). تظهر شارة على `PlanCard` يضغطها من يملك صلاحية الخطط لتغيير الحالة. «موافق عليها» هنا يدوية مؤقتًا، وتُستبدل بموافقة المريض الفعلية في المرحلة 5. `planStatusCounts` جاهزة لتقارير المرحلة 6.
- الاختبار: `scripts/tests/treatment/test-phase1.ts`. الخطة الكاملة: `docs/PLAN.md`.

## 14) سجل التشخيصات (خطة التطوير — مرحلة 2)
- **البيانات**: `Patient.diagnoses?: DiagnosisRecord[]` داخل المريض نفسه، فيُزامَن ويُنسخ احتياطيًا ويخضع لصلاحية `clinic_patients` دون جدول جديد. السجل: `{id, date, defId, name (نسخة الاسم), teeth? (FDI)، option?, note?, planned?}`.
- **الكتالوج**: `Settings.diagnosisCatalog` (null = الافتراضي في `constants/diagnosis.ts`)، كل بند `{id, name, scope: tooth|general, options?, procedure?}`. إعداد مستخدم يُزامَن مثل `procedures` (ليس من `CLINIC_SETTING_KEYS`). تعديله من `clinic/diagnosis-catalog` (زر في الإعدادات ← المظهر).
- **المنطق النقي** `lib/treatment/diagnosis.ts`: `makeRecord` (بند السن يحتاج سنًّا، العام يتجاهل الأسنان، الخيار من خيارات البند فقط)، `planItemsFor` (بند لكل سن بالإجراء المقترح وسعر القائمة، ويتخطى البند المفتوح المطابق، والكشف/التنظيف لا ينشئ بندًا)، `sortRecords`, `recordLabel`, `parseOptions`.
- **الواجهة** `clinic/diagnosis?patientId=`: مخطط الأسنان بتحديد متعدد (`highlight`) + اختيار التشخيص والدرجة + ملاحظة، وسجل بزر «إنشاء بنود خطة» (يعلّم السجل `planned`) وحذف. المدخل: زر «سجل التشخيصات» أعلى تبويب «الأسنان» (لمن يرى الأقسام الطبية). الشاشة الأقدم `clinic/exams` (فحص ICD-10) تبقى كما هي.
- الاختبار: `scripts/tests/treatment/test-phase2.ts`.

## المرحلة 3: قوالب الخطط و«مؤكد»
- **قوالب الخطط** (`lib/treatment/planTemplates.ts` نقية، مختبَرة في `scripts/tests/treatment/test-phase3.ts`): `PlanTemplate {id, name, items:[{procedure, teeth?, cost}]}` في `Settings.planTemplates` (شخصية كقوالب الجلسات والوصفات: ليست من `CLINIC_SETTING_KEYS` فتُزامَن مع `user_settings`). لا تحمل خصمًا ولا حالة إنجاز ولا مراحل (`flow/dueOn`)، فهذه تخص مريضًا بعينه.
  - **حفظ**: «المزيد ← حفظ كقالب» في `PlanCard` ← `SaveTemplateSheet` (مع «تراجع»). **إدارة** (إعادة تسمية/حذف) في `clinic/templates.tsx` لمن يملك `clinic_treatment_plans`.
  - **تطبيق** (`ApplyTemplateSheet`، زر «خطة من قالب» في `clinic/plan.tsx`): ينشئ **خطة جديدة دائمًا** (لا يُلصق في خطة قائمة). `itemsFromTemplate` سنّ لكل بند؛ التكلفة المحفوظة تغلب والصفر يؤخذ من قائمة الأسعار.
  - **جاهزة بالنطاق**: `archItems(scope, procedure, patient, ...)` — «الفم كاملاً/العلوي/السفلي» × إجراء يختاره الطبيب ← بند لكل سنّ بسعر قائمة الأسعار. رحى العقل مستبعدة افتراضيًا (خيار تضمين)، السنّ `missing` في المخطط يُتخطّى ويُبلَّغ به، اللبنية بأسنانها (20)، **المختلطة ترجع null** (لا نخمّن ما بزغ؛ يحدّد الطبيب يدويًا). لا محتوى طبي مفروض.
- **«مؤكد» للموعد** (`lib/schedule/apptConfirm.ts` نقية): **ليست قيمة جديدة في `AppointmentStatus`** — 44 موضعًا يقرأ `scheduled` (needs، conflicts، clinicLink، الربط…) وإضافتها كانت ستُخفي المواعيد المؤكدة منها. سابقتها «بدأ العلاج» (`chairTime.ts`): علامة `confirmedAt` فوق «مجدول»، يعرضها `statusMetaOf(a)` (+`CONFIRMED_META` في `constants/clinic.ts`) في TodayFlow وDaySchedule وDayTab وDayColumns وملف المريض.
  - **فتح واتساب ≠ تأكيد المريض**: زر واتساب في «تأكيد مواعيد الغد» يختم `confirmAskedAt` («أُرسل») فقط؛ و«أكّد» (بيد السكرتير بعد ردّ المريض) يختم `confirmedAt`؛ «إلغاء» يمسحهما.
  - **التغيير يمسح التأكيد**: `updateAppointment` يمرّر الرقعة عبر `withConfirmReset` فتغيير التاريخ أو الوقت يمسح العلامتين (كان لموعد آخر). لا ترحيل: الحقلان اختياريان.

## المرحلة 4: فترات الشفاء
- **الحقل**: `PlanItem.rest?: {n, unit: "d"|"w"|"m"}` = راحة بعد إنجاز البند قبل **البند التالي مباشرة** في الخطة (زرع ← 3 أشهر ← طبعة). تُدخَل في `ItemSheet` (تُوضع على آخر بند من أسنان الدفعة الواحدة) أو تُعدَّل من سطر البند (`RestSheet`). القوالب (`PlanTemplateItem.rest`) تحملها كذلك.
- **لا تاريخ مخزَّن** (`lib/treatment/healing.ts` نقية، `scripts/tests/treatment/test-phase4.ts`): انتهاء الشفاء = تاريخ جلسة إنجاز البند السابق (`sessionId`) + الراحة، فتعديل الراحة أو «تراجع عن الإنجاز» يعيد الحساب وحده بلا ترحيل. الأشهر تقويمية وتُقصّ لآخر الشهر.
- **الاستحقاق الفعلي** `effectiveDue` = الأبعد من `dueOn` (مسارات `workflows.ts`) وانتهاء الراحة. سابق غير منجز أو بلا جلسة **لا يحجب** (لا نعرف متى يبدأ الشفاء).
- **الربط**: `computeNeeds` يستعمل الاستحقاق الفعلي (تُبنى خريطة الجلسات فقط إن وُجدت راحة في أي خطة) ← البند المحجوب يظهر في «يحتاجون موعدًا» حين يدخل نافذة الـ7 أيام ويحمل «بعد فترة الشفاء/انتهت فترة الشفاء». زر التقويم في سطر البند يملأ التاريخ بالاستحقاق الفعلي. `appointment-form` يحذّر (`healingConflicts` ← `apptWarnings`) عند حجز بند قبل انتهاء شفائه، ويسمح بالمتابعة.
- **الخط الزمني** (`planTimeline` + `plan/PlanTimeline.tsx`، زر «الخط الزمني» في بطاقة الخطة): صف لكل بند بحالته `done|booked|healing|late|ready` وراحات بين الصفوف، و«أقرب موعد تالٍ» = أول بند مفتوح غير محجوز بترتيب الخطة. عرض فقط.


- ملف المريض: أرقام الموعد القادم والخطة والرصيد في مكان واحد هو `PatientStatusHeader`، وتعريف «الموعد القادم» في `lib/patients/nextAppt.ts`. شارة «الرصيد» بالترويسة تظهر في غير «نظرة» فقط.
- أزرار ملف المريض: صف أيقونات واحد (موعد، دفعة، اتصال، واتساب، المزيد). «المزيد»: وصفة وصورة ومستندات. «حذف المريض» في `patient-form` فقط.
- `MiniTeethMap`: خريطة صغيرة أول «نظرة» (الحالة باللون، وبنود الخطة المفتوحة بنقطة)، والضغط يفتح قسم «الأسنان» على السن.
- ألوان المعنى (`design/bento.ts`): `appt` للمواعيد، `money` للمال، `lab` للمخبر. لا لون حسب ترتيب البطاقة (`toneAt`) في العيادة.
- قائمة المرضى بالهاتف (`PatientsTabBento`): سطر لكل مريض (الحرف، الاسم، الهاتف، المتبقي، مثلث التنبيه). السحب: واتساب/اتصال.

## ربط المال (2026-12-24)
`lib/money/linkMoney.ts` (نقية): `LabOrder.expenseId` لمصروف الأجرة، و`applyToInstallments/unpayInstallment` (دفعة واحدة قد تسدّد عدة أقساط). السؤال في `hooks/money/useInstallmentAsk.ts`. الاختبار: `scripts/tests/money/test-link-money.ts`.

- ملف المريض (`patient/PatientSections`): «أقسام المريض» = التقويم/اللثة/المخبر لمن له بيانات أو إجراءات تناسبها (`lib/patients/fileSuggest.visibleFiles`) + «إضافة ملف»؛ `ToothLinks` (الخطة والفحوصات والتشخيصات) أعلى «الأسنان»؛ `PatientPapers` (الموافقات والمستندات) أسفل «نظرة».
- **خطة العلاج اختيارية** (`Settings.usePlans`، من إعدادات العيادة المشتركة، ترحيل 0027): الواجهة تقرأ الخطط عبر `hooks/clinic/usePlansOn.useActivePlans` فتكون فارغة عند الإطفاء، ولا يُنشئ الحجز أو التشخيص بنودًا، و`VisitSheet` يعرض «كلفة الزيارة» (`VisitOptions.charge` ← جلسة). أي قارئ خطط جديد للعرض يستعمل `useActivePlans`. البيانات القديمة لا تُمس.
-  بعد إنهاء الزيارة (بلا حجز مختار): `AfterVisitSheet`. `/clinic/search` يعيد تصدير `/search`.

- 2026-12-27: بطاقات «نظرة» في ملف المريض بشكل bento (تشمل ملخص المريض في نموذج الموعد وشريط التنبيه الطبي في شاشات العيادة). لا تغيير في البيانات أو المنطق.
