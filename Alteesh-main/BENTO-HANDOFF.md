# تسليم عمل bento للعيادة (لأي مساعد/مطوّر يكمل)

## الحالة
- **أُنجز (المرحلة 1):** خيار `clinicUi` في إعدادات العيادة، `src/design/bento.ts`، `src/components/bento/{kit,BIcon,icons}`، 47 أيقونة في `assets/bento`، وتلوين المكوّنات المشتركة تلقائيًا داخل مسارات العيادة.
- **أُنجز من المرحلة 2 (دفعة 1):** Expenses، DailyClose، Search. (دفعة 2): Invoices، Installments، Inventory. (دفعة 3): Lab، Sterilization، Rx. (دفعة 4): Profit، Reports، Waitlist.
- **(دفعة 5):** Tools (`ToolsSheetBento`)، Patients (`PatientsTabBento`). لم تُشغَّل (لا حزم).
- **(دفعة 6):** تبويبا «اليوم» (فرع bento داخل `DayTab`) و«المالية» (`MoneyTabBento`). لم تُشغَّل.
- **(دفعة 7):** ترويسة تبويب العيادة (أرقام، روابط، تنبيه) وبطاقة «القادم». لم تُشغَّل.
- **(دفعة 8):** ملف المريض: أرقام الترويسة وبطاقة «القادم والإجراءات» (أقسام الملف نفسها ملوّنة تلقائيًا فقط). لم تُشغَّل.
- **(دفعة 9):** المتابعات (بطاقات القوائم وأرقام الترويسة)، نموذج الموعد (أرقام الترويسة وشريط الحفظ؛ الأقسام ملوّنة تلقائيًا). لم تُشغَّل.
- **(دفعة 10):** بطاقات «نظرة» في ملف المريض. لم تُشغَّل.
- **(دفعة 11):** شاشة `clinic/today` (بطاقات bento). لم تُشغَّل.
- **(دفعة 12):** قسما «الدفعات» و«الجلسات» في ملف المريض (`PatientPaymentsBento`، `PatientSessionsBento`؛ يختارهما `PaymentsSection`/`SessionsSection` عند bento). لم تُشغَّل.
- **(دفعة 13):** قسما «الأسنان» و«الصور» في ملف المريض (فروع bento داخل `TeethSection` و`PhotosSection`: بطاقات وتنبيهات وشرائح؛ المخطط والمعرض والعارض والمقارنة كما هي). لم تُشغَّل.
- **(دفعة 14):** نموذج الموعد (`appointment-form`): فروع bento في `PatientCard` و`ProcedureSection` و`WhenSection` و`NotesSection` و`AdvanceSection` (حقول وشرائح مسطّحة بدل الأقسام المطويّة)؛ شريط الحفظ والترويسة سبقا (دفعة 9)، ومخطط الأسنان وإعدادات النوع وخطة العلاج تتلوّن تلقائيًا. لم تُشغَّل.
- **(دفعة 15):** شاشات بلا تصميم: `link-payments`، `link-appts`، `drugs`، `templates` (فرع bento داخل الشاشة نفسها بعد الخطافات، بنفس المنطق والبيانات؛ ترويسة بأرقام وبطاقات ملوّنة). لم تُشغَّل.
- **(دفعة 16):** `insights` (ملف `InsightsBento`: ترويسة بالمقبوض وعدم الحضور، بطاقات الحضور والجنس، قوائم العلاجات والأسنان والأيام والأعمار، وتقسيم الدخل) و`prices` (فرع bento داخل الشاشة: قائمة الأسعار والحزم، إخفاء/حذف بحجم لمس 44، زر «بند جديد» سفلي). تحقّق: `npx tsc --noEmit` نظيف.
- **(دفعة 17):** `exams`، `consents`، `patient-docs`، `import` (فروع bento داخل الشاشة نفسها بعد الخطافات؛ بطاقات ملوّنة، أزرار لمس 44، الأوراق والتوقيع كما هي). `tsc` نظيف. لم تُشغَّل على جهاز.
- **(دفعة 18):** `plan` (ترويسة بالخطط والبنود المنجزة، زر «خطة جديدة» سفلي، حالة فارغة؛ `PlanCard`/`PlanSummaryCard` تتلوّن تلقائيًا)، `ortho` (زر حفظ سفلي، بطاقة «للزيارة القادمة»، سجل الزيارات)، `perio` (القائمة ومحرّر القياسات بأزرار أسنان 44 وحقول `BInput`). `tsc` نظيف. لم تُشغَّل على جهاز.
- **(دفعة 19):** `patient-form` (زر حفظ سفلي bento بدل الشريط؛ الحقول في بطاقات ملوّنة تلقائيًا) و`clinic-members` (فرع bento: العيادة الحالية، الأعضاء، الدعوة، الإدارة وسجل النشاط، الانضمام). `tsc` نظيف. لم تُشغَّل على جهاز.
- **(دفعة 20):** `procedures`: صفوف bento (خلفية `B.light`، زوايا 24، مقبض السحب والحذف 44) بنفس `ROW_H` ومنطق السحب دون تغيير؛ زر «إجراء جديد» سفلي. لم تُشغَّل على جهاز، فجرّب السحب خصوصًا.
- **(دفعة 21):** `settings` (ترويسة بالعملة والتذكير، عناوين أقسام bento، زر الحذف `BBtn`؛ اللوحات المشتركة تتلوّن تلقائيًا).
- **المتبقي:** لا شاشات عيادة بلا نسخة bento. المطلوب الآن تجربة الدفعات 5 إلى 21 على جهاز (لم يُشغَّل شيء منها)، ثم إصلاح ما يظهر.
 شاشات بلا تصميم: patient-form، settings، procedures (فيها سحب لإعادة الترتيب بارتفاع ثابت فتحتاج عناية)، clinic-members. تصميم ApptForm فيه «إرسال رابط تأكيد بعد الحفظ» ولا يوجد مقابله في التطبيق فلم يُضف. (التحقق: `npm install --ignore-scripts --no-package-lock` ثم `npx tsc --noEmit` و`npm test`؛ `npm ci` يفشل لأن package-lock غير متزامن مع package.json.)
- **المتبقي (المرحلة 2):** نسخة bento مخصّصة لكل شاشة، بالنمط الموصوف أدناه. لم يُشغَّل التطبيق ولا الاختبارات في بيئة الكتابة (لا حزم)، فشغّل `npx tsc --noEmit` و`npm test` بعد كل دفعة.
- مراجع التصميم: `docs/bento-design/` (ملفات `*.dc.html` ولقطاتها في `shots/` و`canvas.json` وفيه الملاحظات).

## ربط الشاشات بالتصاميم
| التصميم | الملف في التطبيق |
|---|---|
| Today / Patients / Finance | تبويب العيادة `src/app/(tabs)/clinic.tsx` + `components/clinic/hub/*` |
| Tools | `components/clinic/ClinicToolsSheet.tsx` |
| Patient | `app/clinic/patient/[id].tsx` |
| Followups, Waitlist, Search | `followups.tsx`, `waitlist.tsx`, `search.tsx` |
| ApptForm | `appointment-form.tsx` |
| Expenses, Invoices, Installments, DailyClose, Profit, Reports | الملفات المماثلة الاسم في `app/clinic/` |
| Inventory, Lab, Sterilization, Rx | `inventory.tsx`, `lab.tsx`, `sterilization.tsx`, `prescription-form.tsx` |
| بلا تصميم (تُبنى بروح النظام) | today, plan, patient-form, patient-docs, exams, consents, perio, ortho, insights, import, settings, link-payments, link-appts, prices, procedures, drugs, templates, clinic-members |

---

# مهمة: نسخة bento لشاشات العيادة (تطبيق Expo/React Native عربي RTL)

## الأرض
- جذر المشروع: <جذر المشروع>  (الكود في `src/src/...`، الاستيراد بـ `@/` = `src/src/`)
- تصاميم المستخدم (HTML + لقطات): `docs/bento-design/*.dc.html` ولقطاتها `docs/bento-design/shots/*.png` (اقرأ اللقطة بأداة Read، واقرأ الـHTML لتأخذ الأبعاد والألوان والأحجام بدقة). أيقونات bento الثلاثية الأبعاد في `src/assets/bento` وتُستعمل عبر `BIcon`.
- اقرأ أولًا: `ARCHITECTURE-CLINIC.md` (قواعد العيادة) و`CLAUDE.md`. اللغة: عربية، المستخدم طبيب أسنان.

## الفكرة
للتطبيق الآن خياران لشكل شاشات العيادة (`useSettings.clinicUi`: "classic" | "bento"). الكلاسيكي موجود وممنوع كسره. نبني **النسخة bento** بالتزام صارم بتصاميم المستخدم: ألوان، أبعاد (زوايا 24، حشوة 10×12، فجوة 8، شبكة 6 أعمدة، ترويسة كحلية بزاوية سفلية 32، أقل لمس 44، حقل 48)، وأسلوب البطاقات المتمدّدة بأيقونات ثلاثية الأبعاد.

## ما بُني مسبقًا (لا تعدّله؛ اقرأه)
- `src/design/bento.ts`: `B` (ألوان تنقلب ليليًا)، `BS` (قياسات)، `toneStyle`, `toneAt(i)` (فاتح←بيج←أزرق).
- `src/components/bento/kit.tsx`: `BScreen, BGrid, BTile, BTileHead, BBig, BSub, BActions, BBtn, BPill, BChip, BChipRow, BSectionTitle, BListCard, BListRow, BLabel, BInput, BSwitchRow, BBar, BEmpty, BAlert, BHeadLink`. `BIcon` + `BentoIconName` (من `components/bento/icons.ts`).
- `src/components/ui/Screen.tsx`: داخل مسارات العيادة وعند اختيار bento يتحوّل تلقائيًا إلى `BScreen`، ويقبل الخصائص `stats, topStart, topEnd, headExtra, cta, clinic` (تُتجاهل في الكلاسيكي). كذلك `Card, Chip, Segmented, Button, IconButton, Field, FieldRow, SectionHeader, EmptyState, Sheet, Fab, DateField/TimeField, CollapsibleSection` تتلوّن bento تلقائيًا داخل `BentoContext`. لذلك المكوّنات القديمة (الأوراق السفلية، النماذج) تبقى صالحة داخل شاشة bento.
- `src/hooks/useBento.ts`: `useClinicBento()` (هل اختار المستخدم bento؟) للتبديل بين النسختين، و`useBento()` (داخل غلاف bento).

## نمط التركيب (إلزامي)
في ملف المسار (مثلًا `src/app/clinic/expenses.tsx`):
```tsx
import { useClinicBento } from "@/hooks/useBento";
import { ExpensesBento } from "@/components/bento/screens/ExpensesBento";
function ExpensesClassic() { /* الكود الأصلي كما هو، بلا أي تعديل منطقي */ }
export default function ExpensesScreen() { return useClinicBento() ? <ExpensesBento /> : <ExpensesClassic />; }
```
(أبقِ اسم الدالة المصدَّرة الأصلي؛ إن كانت الدالة الأصلية تُستورد من مكان آخر احفظ التصدير). نسخ bento في `src/components/bento/screens/<Name>Bento.tsx`. ما يخص شاشة واحدة يبقى في ملفها. لا تعدّل `kit.tsx` ولا `design/bento.ts` ولا مكوّنات `ui/` ولا المخازن ولا `lib/` (منطق). إن احتجت شيئًا ناقصًا من الكيت فابنِه محليًا داخل ملف شاشتك وأخبرني في تقريرك.
شاشات تحتاج تعديلًا أصغر (لا تصميم لها): إن كانت نسخة الكلاسيكي بعد التلوين التلقائي مقبولة لكن ترويسة/ترتيب بطاقاتها لا يوافق روح bento فابنِ لها نسخة bento كذلك (بطاقات BTile/BListCard وأزرار BBtn) بالقياس نفسه؛ إن كانت نماذج طويلة جدًا (حقول كثيرة) فيكفي تغليفها بـBScreen عبر Screen (تلقائي) مع تجميع الحقول في Card ونقل الزر الرئيسي إلى `cta`.

## قواعد جودة (المستخدم يطلب: متناسق، مرتّب، خالٍ من الأخطاء والعثرات)
1. **لا تفقد أي ميزة**: قبل الكتابة اسرد كل وظائف الشاشة الكلاسيكية (أزرار، أوراق، فلاتر، حالات فارغة، صلاحيات `useRole().can(...)`، وضع الخصوصية `useHideMoney/fmtMoneyP`، عملة الإعدادات، تأكيدات الحذف، اختصارات، تحميل/خطأ). كلها تبقى متاحة في bento. التصميم يعرض بيانات تجريبية فقط: استبدلها ببيانات حقيقية من المخازن نفسها وبالدوال نفسها التي يستعملها الكلاسيكي (نسّق المال بنفس دوال الكلاسيكي ولا تكتب «$» ثابتة).
2. **حالات الحافة**: قوائم فارغة (`BEmpty`)، أسماء طويلة (`numberOfLines`)، أرقام كبيرة، بدون هاتف، مريض محذوف، قيم undefined، سنة/تاريخ غير صالح.
3. **RTL**: `flexDirection:"row"` فقط (الاتجاه معكوس تلقائيًا). لا `textAlign` يمين/يسار إلا للحقول (`inputAlign()` داخل `BInput` جاهز). استعمل `start/end` لا `left/right`.
4. **اللمس**: أي عنصر قابل للضغط ≥44dp؛ استورد `Pressable` من `@/components/ui/Press`؛ كل ScrollView/FlatList جديد `keyboardShouldPersistTaps="handled"`. ممنوع `Pressable` من react-native مباشرة.
5. **النص**: `Text` من `@/components/ui/Text` (w="bold|semi|regular")؛ الألوان من `B` ولا ألوان ثابتة جديدة (استثناء: ألوان حالة من `B`).
6. **الأداء**: لا حساب ثقيل داخل الرسم بلا `useMemo`؛ FlatList للقوائم الطويلة (أكثر من ~30 عنصرًا) داخل `scroll={false}`.
7. **الخطافات**: لا خطاف داخل شرط/حلقة؛ لا `require` ديناميكي؛ لا تستورد ملفات غير موجودة. تحقّق بالبحث أن كل استيراد وكل خاصية متجر موجودة فعلًا.
8. **TypeScript صارم**: ممنوع `any` إلا حيث يستعمله الكود الأصلي. بعد الانتهاء شغّل `bash /tmp/claude-0/-home-claude/99dbb633-7bf1-5272-ab85-aa23dc2b507a/scratchpad/tc/check.sh` (يطبع الأخطاء الجديدة فقط؛ الصامت = نظيف) وأصلح كل ما يخص ملفاتك. (البيئة بلا node_modules فلا يمكن تشغيل التطبيق.)
9. التسمية: ملفات المكوّنات PascalCase، التعليقات بالعربية، وأي نص ظاهر للمستخدم بالعربية.
10. لا تنشئ أي ملفات خارج `src/src` و`src/assets/bento`، ولا تحذف شيئًا. لا تلمس ملفات ليست في قائمتك.

## ما تعيده في ردّك (مختصر)
- الملفات التي أنشأتها/عدّلتها.
- جدول تكافؤ: ميزة الكلاسيكي ← أين في bento.
- أي انحراف عن التصميم (ولماذا) وأي نقص في الكيت واجهته، وأي شك لم تستطع التحقق منه.
