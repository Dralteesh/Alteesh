// واجهة حذف الحساب (B16 الجزء 2): npx --yes tsx scripts/tests/security/test-account-deletion.ts
// الخادم نفسه مفحوص في scripts/tests/security/test-delete-account.mjs (يحتاج PGlite).
import { readFileSync } from "fs";
import { CONFIRM_WORD, GRACE_DAYS, daysLeft, impactLines, isConfirmWord, transferCandidates } from "../../../src/lib/account/accountDeletion";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};
const src = (f: string) => readFileSync(`${__dirname}/../../../src/${f}`, "utf8");

// ── المرشحون للنقل: أطباء فقط، دون صاحب الطلب ──
const members = [
  { uid: "me", role: "owner", name: "أنا", email: null },
  { uid: "d1", role: "doctor", name: "د. سلمى", email: "s@x.invalid" },
  { uid: "d2", role: "doctor", name: "", email: "omar@x.invalid" },
  { uid: "s1", role: "secretary", name: "رنا", email: null },
  { uid: "n1", role: "nurse", name: "ممرضة", email: null },
];
const cands = transferCandidates(members, "me");
ok("المرشحون أطباء فقط", cands.length === 2 && cands.every((c) => ["d1", "d2"].includes(c.uid)));
ok("السكرتيرة والممرضة والمالك مستبعدون", !cands.some((c) => ["s1", "n1", "me"].includes(c.uid)));
ok("الاسم من البريد حين يغيب", cands.find((c) => c.uid === "d2")?.name === "omar");
ok("طبيب هو أنا لا يُعرض", transferCandidates([{ uid: "me", role: "doctor", name: "x", email: null }], "me").length === 0);

// ── الأيام المتبقية ──
const now = Date.parse("2026-12-21T00:00:00Z");
ok("120 يومًا بعد الطلب", daysLeft("2027-04-20T00:00:00Z", now) === GRACE_DAYS);
ok("يُقرَّب للأعلى", daysLeft("2026-12-21T00:00:01Z", now) === 1);
ok("لا سالب بعد الموعد", daysLeft("2026-12-01T00:00:00Z", now) === 0);
ok("تاريخ غير صالح أو غائب = null", daysLeft("غير تاريخ", now) === null && daysLeft(null, now) === null);

// ── كلمة التأكيد ──
ok("الكلمة الصحيحة تُقبل (مع مسافات جانبية)", isConfirmWord(`  ${CONFIRM_WORD} `));
ok("غيرها مرفوض", !isConfirmWord("") && !isConfirmWord("حذف الحساب") && !isConfirmWord("delete"));

// ── نص الأثر ──
const j = (a: string[]) => a.join("\n");
ok("المالك مع طبيب: النقل لا يعود", /تنتقل ملكية «س» إلى د\. سلمى/.test(j(impactLines({ role: "owner", clinicName: "س", transferName: "د. سلمى" }))));
ok("المالك بلا طبيب: أرشفة 120 يومًا", /تُؤرشف «س»/.test(j(impactLines({ role: "owner", clinicName: "س" }))) && j(impactLines({ role: "owner", clinicName: "س" })).includes(String(GRACE_DAYS)));
ok("العضو يغادر وسجلاته لمالكها", /تغادر «س».*لمالكها/.test(j(impactLines({ role: "member", clinicName: "س" }))));
ok("تنبيه التغييرات غير المرفوعة", j(impactLines({ role: "none", pending: 3 })).includes("3 تغييرًا لم يُرفع"));
ok("لا تنبيه حين لا معلّق", !j(impactLines({ role: "none", pending: 0 })).includes("لم يُرفع"));
ok("عدة عيادات مع نقل: الباقي يُؤرشف", j(impactLines({ role: "owner", clinicName: "س", transferName: "د", ownedCount: 2 })).includes("الأخرى"));

// ── ترتيب الخطوات في الواجهة (فحص نصي) ──
const card = src("components/settings/DeleteAccountCard.tsx");
const at = (s: string) => card.indexOf(s);
ok("الطلب على الخادم قبل المسح المحلي", at("await requestAccountDeletion(") > 0 && at("await requestAccountDeletion(") < at("await eraseAllDeviceData()"));
ok("المسح قبل تسجيل الخروج", at("await eraseAllDeviceData()") < at("supabase.auth.signOut()"));
ok("المسح الكامل يشمل حالة المزامنة (التراجع يسحب كل شيء)", !card.includes("forgetSyncState") && src("lib/data/eraseAll.ts").includes("eraseAllSecure"));
const run = card.slice(card.indexOf("const run = async"));
const tryAt = run.indexOf("try {");
const catchAt = run.indexOf("catch (e)");
ok("فشل الطلب لا يمسح شيئًا (الطلب ثم المسح داخل try)", tryAt > 0 && run.indexOf("await requestAccountDeletion(") > tryAt && run.indexOf("await eraseAllDeviceData()") > run.indexOf("await requestAccountDeletion(") && run.indexOf("await eraseAllDeviceData()") < catchAt);
ok("رسالة الفشل تطمئن أن شيئًا لم يُمسح", run.slice(catchAt).includes("لم يتغيّر شيء"));
ok("الزر لا يعمل دون كلمة التأكيد", card.includes("!isConfirmWord(word)") && card.includes("if (!isConfirmWord(word) || busy) return;"));
ok("اختيار الطبيب من أطباء العيادة", card.includes("transferCandidates(await listMembers(mine.id), userId)"));
ok("المرشح null = أرشفة", card.includes("requestAccountDeletion(pick)") && card.includes("useState<string | null>(null)"));
ok("زر التراجع يستدعي cancelAccountDeletion", card.includes("await cancelAccountDeletion()"));

const acc = src("app/account.tsx");
ok("الشاشة تعرض اللافتة والقسم", acc.includes("<DeletionBanner") && acc.includes("<DeleteAccountSection"));
ok("القسم يختفي والحساب مجدول", acc.includes("{due ? null : <DeleteAccountSection"));
ok("بعد التراجع تُعاد المزامنة", /onUndone=\{\(\) => \{\s*setDue\(null\);\s*void syncNow\(/.test(acc));
ok("القسم داخل نسخة المسجَّل فقط", acc.indexOf("<DeleteAccountSection") > acc.indexOf('title="الحساب والأمان"'));

const org = src("lib/account/clinicOrg.ts");
ok("الدوال الثلاث تنادي RPC بالأسماء الصحيحة", ["request_account_deletion", "cancel_account_deletion", "account_deletion_due"].every((n) => org.includes(`rpc("${n}"`)));
ok("المعامل transfer_to يطابق 0024", org.includes("transfer_to: transferTo") && readFileSync(`${__dirname}/../../../supabase/migrations/0024_delete_account.sql`, "utf8").includes("request_account_deletion(transfer_to uuid"));
process.exit(failed ? 1 : 0);
