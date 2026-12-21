// G1 (مسح كامل للجهاز) + G2 (صفحة الخصوصية العامة): npx --yes tsx scripts/test-g1g2.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ERASE_STEPS, ERASE_WORD, backupNotice, eraseDeviceLines, isEraseWord, isKeptInDocDir } from "../src/lib/eraseModel";
import { legalPageHtml } from "../src/lib/legalPage";
import { PRIVACY, TERMS } from "../src/lib/legal";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};
const root = join(__dirname, "..");
const rd = (f: string) => readFileSync(join(root, f), "utf8");

// ── منطق نقي ──
ok("كلمة التأكيد تتجاهل المسافات وترفض غيرها", isEraseWord(` ${ERASE_WORD} `) && !isEraseWord("") && !isEraseWord("حذف"));
ok("SQLite وملفات النظام تُستثنى، وغيرها يُمسح", isKeptInDocDir("SQLite") && isKeptInDocDir(".expo-internal") && !isKeptInDocDir("patient-photos") && !isKeptInDocDir("docs") && !isKeptInDocDir("knowledge") && !isKeptInDocDir("quran"));
const now = Date.parse("2026-12-21T00:00:00Z");
ok("لا نسخة = تحذير", backupNotice(undefined, now).warn);
ok("نسخة قديمة (10 أيام) = تحذير بالعدد", backupNotice(now - 10 * 86_400_000, now).warn && backupNotice(now - 10 * 86_400_000, now).text.includes("10"));
ok("نسخة حديثة = بلا تحذير", !backupNotice(now - 86_400_000, now).warn);
ok("نص الأثر يذكر المرضى والصور ومفتاح التشفير وعدم التراجع", /المرضى/.test(eraseDeviceLines().join()) && /مفتاح التشفير/.test(eraseDeviceLines().join()) && /لا يمكن التراجع/.test(eraseDeviceLines().join()));

// ── ترتيب خطوات المسح في الشيفرة ──
const era = rd("src/lib/eraseAll.ts");
const idx = ERASE_STEPS.filter((s) => s !== "signal").map((s) => era.indexOf(`step("${s}"`));
ok("كل الخطوات موجودة", idx.every((i) => i > 0));
ok("الترتيب memory ثم native ثم secure ثم files", idx.every((v, i) => i === 0 || v > idx[i - 1]));
ok("الذاكرة تُصفَّر قبل تفريغ التخزين (لا يُعاد كتابتها)", era.indexOf("wipeLocal()") < era.indexOf(`step("secure"`));
ok("يشمل المستندات والمعرفة والأماكن", ["useDocs.setState", "useKnowledge.setState", "usePlaces.setState"].every((x) => era.includes(x)));
ok("يلغي المنبّهات والإشعارات المجدولة والبصمة", era.includes("syncAlarms([], [])") && era.includes("cancelAllScheduledNotificationsAsync") && era.includes("disableQuick"));
ok("يمسح مجلد التطبيق والكاش", era.includes("FileSystem.documentDirectory") && era.includes("FileSystem.cacheDirectory"));
ok("فشل خطوة لا يوقف الباقي (try داخل step)", /const step = async[\s\S]*?try \{[\s\S]*?catch/.test(era));

const sec = rd("src/lib/secureStore.ts");
const er = sec.slice(sec.indexOf("export async function eraseAllSecure"));
ok("المسح الآمن: يلغي المؤجَّل ثم يفرّغ SQLite وAsyncStorage ثم يحذف المفتاح الرئيسي", er.indexOf("pending.clear()") < er.indexOf("kvClear()") && er.indexOf("kvClear()") < er.indexOf("AsyncStorage.clear()") && er.indexOf("AsyncStorage.clear()") < er.indexOf("deleteItemAsync(KEY_NAME)") && er.includes("masterCache = null"));
ok("kvClear يحذف كل الصفوف", rd("src/lib/kvdb.ts").includes('DELETE FROM kv"'));

// ── الواجهة ──
const acc = rd("src/app/account.tsx");
const card = rd("src/components/settings/EraseDeviceCard.tsx");
ok("الوضع المحلي: القسم في شاشة الحساب قبل الدخول فقط", acc.includes("<EraseDeviceSection />") && acc.indexOf("<EraseDeviceSection />") < acc.indexOf("DeletionBanner\n"));
ok("خطوتان وكلمة تأكيد قبل المسح", card.includes("isEraseWord(word)") && card.includes("eraseAllDeviceData()") && card.includes("setStep(2)"));
ok("تنبيه النسخة الاحتياطية في الحذفين", card.includes("<BackupNotice />") && rd("src/components/settings/DeleteAccountCard.tsx").includes("<BackupNotice />"));
ok("حذف الحساب يستخدم المسح الكامل ثم إعادة التشغيل", rd("src/components/settings/DeleteAccountCard.tsx").includes("finishErase"));

// ── G2: الصفحات العامة مطابقة للنص ──
ok("privacy.html مطابقة لنص التطبيق", rd("public-page/privacy.html") === legalPageHtml("سياسة الخصوصية", PRIVACY));
ok("terms.html مطابقة لنص التطبيق", rd("public-page/terms.html") === legalPageHtml("شروط الاستخدام", TERMS));
ok("النص المهرَّب: لا HTML خام", !legalPageHtml("<x>", [{ title: "<b>", body: "a&b" }]).includes("<b>"));
ok("نص الخصوصية يذكر الحذف والمسح الكامل", PRIVACY.some((s) => s.title === "الحذف" && s.body.includes("مسح بيانات الجهاز")));
const hd = rd("public-page/_headers");
ok("الصفحتان العامتان قابلتان للفهرسة (إزالة noindex)", /\/privacy\.html\n\s+! X-Robots-Tag/.test(hd) && /\/terms\.html\n\s+! X-Robots-Tag/.test(hd));
ok("رابط الصفحة العامة في شاشة الخصوصية", rd("src/components/LegalScreen.tsx").includes("publicUrl") && rd("src/app/privacy.tsx").includes("privacy.html"));
process.exit(failed ? 1 : 0);
