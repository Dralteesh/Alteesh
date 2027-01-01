# خريطة الكود (اقرأها أولًا)

| المكان | ما فيه |
|---|---|
| `src/app/` | الشاشات (المسار = اسم الملف): `(tabs)/` التبويبات، `clinic/` شاشات العيادة |
| `src/components/` | قطع الواجهة؛ `clinic/` و`home/` و`bento/` (شكل العيادة) و`ui/` المشتركة |
| `src/lib/` | المنطق بلا واجهة. ابحث بالاسم: `clinic*` و`*sync*` و`backup*` و`money*` و`prayer*` |
| `src/store/` | البيانات المحفوظة (`useClinic` العيادة، `useSettings` الإعدادات) |
| `src/hooks/` · `src/types/` · `src/design/` | خطافات، أنواع البيانات، الألوان |
| `src/web/` | بدائل نسخة ويندوز والمتصفح (يربطها `metro.config.js`) |
| `src/vendor/` | كود خارجي؛ لا تعدّله إلا لضرورة |
| `src/_dormant/` | أرشيف غير مستعمل |
| `supabase/migrations/` | تحديثات قاعدة البيانات بالترتيب |
| `scripts/` | الفحوصات (`npm test` و`scripts/check-types.sh`) |
| `public-page/` · `desktop/` · `plugins/` | صفحة رابط المريض، ويندوز، إعدادات بناء أندرويد |

## ملفات الملاحظات
- التعليمات: `CLAUDE.md` (و`AGENTS.md` و`GEMINI.md`). المتبقي: `ROADMAP-AI.md`. المنجز: `CHANGES-AR.md`. سجل العمل: `WORKLOG.md`.
- البنية: `ARCHITECTURE.md` و`docs/ARCHITECTURE-CLINIC.md`. الباقي في `docs/`، والقديم في `docs/archive/` (للرجوع فقط).

## قواعد
- الرفع لا يحذف الملفات: أي نقل أو حذف يُضاف إلى خطوة Remove obsolete files في `.github/workflows/`.
- بعض الفحوصات تقرأ مسارات الملفات نصًا؛ نقل ملف كود يلزمه تحديثها.
