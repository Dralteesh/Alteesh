# WEB0 — إثبات فكرة نسخة الويب للآيفون

## إعداد Cloudflare (مرة واحدة)
1. Workers & Pages ← Create ← Import a repository ← `Dralteesh/dp`.
2. Project name: `dentist-web`
3. Build command: `bash scripts/build-web-trial.sh`
4. Deploy command: `npx wrangler deploy -c wrangler.webapp.jsonc`
5. Deploy.

مشروع `clinic` القديم لا يُلمس.

## القبول على الآيفون
- يفتح الرابط في Safari وتظهر «عيادة تجريبية» ومرضى وهميون.
- العربية سليمة والاتجاه من اليمين، ولا شريط جانبي.
- فتح ملف مريض وإضافة موعد.
- طبيعي في هذه المرحلة: إعادة التحميل تمحو ما كُتب، ولا دخول ولا مزامنة ولا عمل دون إنترنت.
