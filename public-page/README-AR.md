# صفحة المريض (Cloudflare)

صفحة ثابتة واحدة (`index.html`) يفتحها المريض من رابط الواتساب. لا بناء ولا أوامر.

## النشر (مرة واحدة)
1. أنشئ حسابًا مجانيًا على dash.cloudflare.com (بلا بطاقة).
2. Compute ← Workers & Pages ← Create application ← Import a repository ← المستودع `Dralteesh/dp` (الفرع `main`).
3. اسم المشروع `clinic`، Build command فارغ، Deploy command كما هو `npx wrangler deploy`. الإعداد كله في `wrangler.jsonc` بجذر المستودع.
4. بعد النشر انسخ العنوان الذي يعرضه Cloudflare (هو `clinic.dr-alteesh.workers.dev`) وضعه في `PATIENT_PAGE_URL` داخل `src/lib/clinic/patientLink.ts`.
5. كل رفع إلى `main` يحدّث الصفحة تلقائيًا.

الصفحة لا تحمل أسرارًا: المفتاح فيها هو المفتاح العام نفسه الموجود في التطبيق، والحماية في القاعدة (الدالتان في الترحيل 0021).
