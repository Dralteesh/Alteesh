// اختبار شامل آلي على ويندوز (CI فقط): يُشغَّل البرنامج مرتين على مجلد بيانات واحد.
//  الخطوة 1: بذر البيانات، اختيار كلمة مرور، إضافة مريض، فحص الملفات على القرص، نسخة احتياطية.
//  الخطوة 2: بعد إعادة التشغيل: البيانات باقية، DPAPI يفك الأسرار، القفل يرفض الخاطئة ويقبل الصحيحة، الاستعادة.
// النتائج في <dir>/e2e-out (JSON + لقطات + سجل). كود الخروج 0 فقط إن نجحت كل الفحوص.
const fs = require("node:fs");
const path = require("node:path");

const PATIENT = "مريض اختبار E2E";
const PASS = "Test-pass-123";

exports.run = async function run({ win, app, getStore, backupRoot, dir, step, safeStorage }) {
  const wc = win.webContents;
  const out = path.join(dir, "e2e-out");
  fs.mkdirSync(out, { recursive: true });
  const log = [];
  const results = [];
  const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail: String(detail).slice(0, 400) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitFor = async (fn, ms = 30000) => {
    const t = Date.now();
    while (Date.now() - t < ms) {
      try {
        if (await fn()) return true;
      } catch {}
      await sleep(300);
    }
    return false;
  };
  const text = () => wc.executeJavaScript("document.body.innerText");
  const shot = async (n) => fs.writeFileSync(path.join(out, `${step}-${n}.png`), (await wc.capturePage()).toPNG());
  const key = (k) => {
    for (const type of ["keyDown", "keyUp"]) wc.sendInputEvent({ type, keyCode: k });
  };
  const type = async (s) => {
    wc.focus();
    await wc.insertText(s);
  };
  // يفرّغ حقل الإدخال ويكتب فيه عبر DOM (يتحمّل ضياع التركيز بعد محاولة فاشلة) ثم يعيد القيمة الحالية للتحقق
  const setField = async (value) => {
    await wc.executeJavaScript(`(()=>{const el=document.querySelector('input');if(!el)return;el.focus();const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(el,'');el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await wc.insertText(value);
    return wc.executeJavaScript(`(document.querySelector('input')||{}).value`);
  };
  const store = () => "globalThis.__planner.useClinic.getState()";

  wc.on("console-message", (...a) => {
    const d = a[0];
    log.push(typeof d?.message === "string" ? `[${d.level}] ${d.message}` : `[${a[1]}] ${a[2]}`);
  });
  const finish = (code) => {
    fs.writeFileSync(path.join(out, `e2e-${step}.json`), JSON.stringify({ step, results }, null, 2));
    fs.writeFileSync(path.join(out, `console-${step}.txt`), log.join("\n"));
    app.exit(code);
  };
  const guard = setTimeout(() => {
    check("انتهت المهلة الكلية", false, "240s");
    finish(1);
  }, 240000);

  try {
    check("حماية ويندوز (DPAPI/safeStorage) متاحة", safeStorage.isEncryptionAvailable());
    const dataDir = path.join(dir, "data");

    if (step === "3") {
      // بدء من فراغ كما سيفعل مستخدم حقيقي: لا بيانات تجريبية، ثم قفل ثم الإعداد الأول
      check("شاشة اختيار كلمة المرور تظهر عند أول تشغيل", await waitFor(async () => (await text()).includes("اختر كلمة مرور"), 30000));
      await sleep(1000);
      await type(PASS);
      key("Tab");
      await type(PASS);
      key("Enter");
      check("ظهر رمز الاسترداد", await waitFor(async () => (await text()).includes("رمز الاسترداد"), 20000));
      await wc.executeJavaScript(`(()=>{const el=[...document.querySelectorAll('div,button')].filter(e=>e.textContent.trim()==='كتبته، متابعة').pop();if(el)el.click();})()`);
      check("فُتح التطبيق بعد حفظ الرمز", await waitFor(async () => !(await text()).includes("رمز الاسترداد"), 10000));
      const onboarding = await waitFor(() => wc.executeJavaScript("location.pathname.includes('onboarding')"), 20000);
      await sleep(1500);
      await shot("onboarding");
      const snippet = (await text()).replace(/\s+/g, " ").slice(0, 300);
      check("يُفتح الإعداد الأول (شاشة onboarding) لا العيادة", onboarding, `${await wc.executeJavaScript("location.pathname")} | ${snippet}`);
      check("لا مرضى تجريبيين عند البدء من فراغ", (await wc.executeJavaScript(`${store()}.patients.length`)) === 0);
      const files = fs.existsSync(dataDir) ? fs.readdirSync(dataDir) : [];
      check("لم تُنشأ بذرة تجريبية على القرص", !log.some((l) => l.includes("[planner] patients=")), files.join(","));
    } else if (step === "1") {
      check("البرنامج حمّل وبُذر 40 مريضًا", await waitFor(() => log.some((l) => l.includes("[planner] patients=40"))), log.slice(-5).join(" | "));
      await sleep(1500);
      await shot("setup");
      check("شاشة اختيار كلمة المرور تظهر", (await text()).includes("اختر كلمة مرور"));
      await type(PASS);
      key("Tab");
      await type(PASS);
      key("Enter");
      check("ظهر رمز الاسترداد", await waitFor(async () => (await text()).includes("رمز الاسترداد"), 20000), (await text()).slice(0, 200));
      await shot("code");
      const code = (await text()).match(/[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}/)?.[0];
      check("رمز الاسترداد بالصيغة الصحيحة", !!code, code);
      await wc.executeJavaScript(`(()=>{const el=[...document.querySelectorAll('div,button')].filter(e=>e.textContent.trim()==='كتبته، متابعة').pop();if(el)el.click();})()`);
      check("فُتح التطبيق بعد حفظ الرمز", await waitFor(async () => !(await text()).includes("رمز الاسترداد"), 10000));
      await sleep(1500);
      await shot("open");
      check("متجر المرضى متاح للاختبار", await wc.executeJavaScript("!!globalThis.__planner"));
      await wc.executeJavaScript(`${store()}.addPatient({name:${JSON.stringify(PATIENT)},phone:"0900000000"})`);
      await sleep(3000); // كتابة الحفظ على القرص
      const n = await wc.executeJavaScript(`${store()}.patients.length`);
      check("41 مريضًا بعد الإضافة", n === 41, n);

      const files = fs.existsSync(dataDir) ? fs.readdirSync(dataDir) : [];
      check("ملفات البيانات والأسرار على القرص", files.some((f) => f.endsWith(".kv")) && files.includes("secrets.json"), files.join(","));
      const plain = files.filter((f) => f.endsWith(".kv")).some((f) => fs.readFileSync(path.join(dataDir, f), "utf8").includes(PATIENT));
      check("اسم المريض غير ظاهر نصًا صريحًا على القرص", !plain);
      const sec = JSON.parse(fs.readFileSync(path.join(dataDir, "secrets.json"), "utf8"));
      check("كل الأسرار بصيغة مشفّرة من ويندوز (v10)", Object.keys(sec).length > 0 && Object.values(sec).every((v) => Buffer.from(String(v), "base64").slice(0, 3).toString() === "v10"), Object.keys(sec).join(","));

      await wc.executeJavaScript(`planner.notify.schedule({id:"e2e-n",title:"تذكير اختبار",body:"نص التذكير",at:Date.now()+3600000})`);
      check("تذكير مجدول يظهر في القائمة", (await wc.executeJavaScript("planner.notify.list()")).some((i) => i.id === "e2e-n"));
      getStore().secretSet("e2e.secret", "سر-DPAPI");
      getStore().set("e2e.marker", "before");
      const bk = getStore().backupTo(backupRoot());
      check("النسخة الاحتياطية أُنشئت", bk.created === true, JSON.stringify(bk));
      fs.writeFileSync(path.join(out, "state.json"), JSON.stringify({ backup: bk.dir }));
    } else {
      const state = JSON.parse(fs.readFileSync(path.join(out, "state.json"), "utf8"));
      check("بعد إعادة التشغيل: 41 مريضًا (البيانات بقيت على القرص)", await waitFor(() => log.some((l) => l.includes("[planner] patients=41"))), log.filter((l) => l.includes("[planner]")).join(" | "));
      check("سر مشفّر بـDPAPI يُفك بعد إعادة التشغيل", getStore().secretGet("e2e.secret") === "سر-DPAPI");
      await sleep(1500);
      await shot("locked");
      check("البرنامج مقفل عند الفتح", (await text()).includes("Planner مقفل"));
      await type("wrong-pass-1");
      key("Enter");
      check("كلمة مرور خاطئة تُرفض برسالة", await waitFor(async () => (await text()).includes("غير صحيحة"), 15000));
      await shot("wrong");
      const typed = await setField(PASS);
      key("Enter");
      const opened = await waitFor(async () => !(await text()).includes("Planner مقفل"), 15000);
      if (!opened) await shot("right-failed");
      check("كلمة المرور الصحيحة تفتح", opened, `قيمة الحقل قبل Enter: ${JSON.stringify(typed)}; النص: ${(await text()).replace(/\s+/g, " ").slice(0, 160)}`);
      await sleep(1500);
      await shot("unlocked");
      check("المريض المضاف قبل الإغلاق موجود", await wc.executeJavaScript(`${store()}.patients.some(p=>p.name===${JSON.stringify(PATIENT)})`));

      const nl = await wc.executeJavaScript("planner.notify.list()");
      check("التذكير المجدول بقي بعد إعادة التشغيل (محفوظ ومشفّر)", nl.some((i) => i.id === "e2e-n"), JSON.stringify(nl).slice(0, 120));
      const secRaw = fs.readFileSync(path.join(dir, "data", "secrets.json"), "utf8");
      check("نص التذكير غير ظاهر صريحًا على القرص", !secRaw.includes("تذكير اختبار"));
      await wc.executeJavaScript(`planner.notify.cancel("e2e-n")`);
      // التطبيق نفسه يجدول تذكيراته (مواعيد، صلاة...) عبر الجسر، فلا نتوقع قائمة فارغة: المهم أن تذكير الاختبار اختفى
      const after = await wc.executeJavaScript("planner.notify.list()");
      check("إلغاء التذكير (يبقى ما جدوله التطبيق نفسه)", !after.some((i) => i.id === "e2e-n"), `المتبقي ${after.length}: ${after.slice(0, 4).map((i) => i.id).join(" | ")}`);
      let pack = "";
      try {
        pack = getStore().exportPortable("E2E-transfer-pw-1");
        const info = getStore().inspectPortable(pack, "E2E-transfer-pw-1");
        check("النسخة المشفّرة القابلة للنقل تُنشأ وتُفحص (فكّ DPAPI فعليًا)", Object.keys(info.files).length > 0 && Object.keys(info.secrets).length > 0 && !pack.includes(PATIENT), `ملفات=${Object.keys(info.files).length} أسرار=${Object.keys(info.secrets).length}`);
      } catch (e) {
        check("النسخة المشفّرة القابلة للنقل تُنشأ وتُفحص (فكّ DPAPI فعليًا)", false, e.stack || e);
      }
      // استعادة نسخة احتياطية (كما يفعل خيار القائمة): تغيير ثم استعادة ثم فحص
      getStore().set("e2e.marker", "after");
      check("القيمة تغيّرت قبل الاستعادة", getStore().get("e2e.marker") === "after");
      win.destroy();
      const r = getStore().restoreFrom(state.backup, backupRoot());
      check("الاستعادة أعادت القيمة القديمة", getStore().get("e2e.marker") === "before" && r.restored > 0, JSON.stringify(r));
    }
  } catch (e) {
    check("اختبار شامل: خطأ غير متوقع", false, e && e.stack ? e.stack : e);
  } finally {
    clearTimeout(guard);
    finish(results.every((r) => r.ok) ? 0 : 1);
  }
};
