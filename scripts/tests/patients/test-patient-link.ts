/** رابط المريض: npx --yes tsx --tsconfig <paths> scripts/tests/patients/test-patient-link.ts */
import { expiryISO, firstName, linkMessage, linkStatus, linkUrl, type ApptLink } from "../../../src/lib/messaging/patientLink";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

eq("عنوان الرابط", linkUrl("abc", "https://x.pages.dev/"), "https://x.pages.dev/?t=abc");
eq("الاسم الأول فقط", firstName("  أحمد  محمد علي "), "أحمد");
eq("اسم فارغ", firstName(""), "");
eq("ينتهي بعد الموعد بيوم كامل", expiryISO("2026-12-31"), "2027-01-02T00:00:00.000Z");

const msg = linkMessage({ name: "أحمد محمد", clinic: "Alteesh Clinic", date: "2026-12-20", time: "10:30", url: "https://x/?t=1" });
eq("الرسالة بلا اسم العائلة", msg.includes("محمد"), false);
eq("الرسالة فيها الرابط والعيادة", msg.includes("https://x/?t=1") && msg.includes("Alteesh Clinic"), true);
eq("بلا عيادة: لا «في» فارغة", linkMessage({ name: "س", date: "2026-12-20", time: "10:30", url: "u" }).includes(" في "), false);

const base: ApptLink = { appt_id: "a", token: "t", revoked: false, expires_at: "2030-01-01T00:00:00Z", response: null, response_pref: null, response_note: null, responded_at: null };
const NOW = Date.parse("2026-12-12T00:00:00Z");
eq("لا رابط", linkStatus(undefined, NOW), { kind: "none" });
eq("أُرسل", linkStatus(base, NOW), { kind: "sent" });
eq("أكّد", linkStatus({ ...base, response: "confirmed" }, NOW), { kind: "confirmed" });
eq("طلب تغيير مع تفصيل", linkStatus({ ...base, response: "change", response_pref: "مساءً", response_note: "سفر" }, NOW), { kind: "change", detail: "مساءً — سفر" });
eq("طلب تغيير بلا تفصيل", linkStatus({ ...base, response: "change" }, NOW), { kind: "change", detail: undefined });
eq("ملغى", linkStatus({ ...base, revoked: true, response: "confirmed" }, NOW), { kind: "revoked" });
eq("منتهٍ", linkStatus({ ...base, expires_at: "2026-12-01T00:00:00Z" }, NOW), { kind: "revoked" });

console.log(failed ? `\n✗ فشل ${failed}` : "\n✓ كل اختبارات رابط المريض نجحت");
process.exit(failed ? 1 : 0);
