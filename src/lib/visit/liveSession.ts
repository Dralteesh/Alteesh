/**
 * «الجلسة الجارية» (اقتراح المالك 2026-12-20): ورقة تُفتح عند «بدء الزيارة» وتجمع كل ما يخص الجلسة في مكان واحد
 * بدل التنقل بين الشاشات، وتُحفظ أولًا بأول بمعرّف الزيارة. دوال نقية بلا React ولا مخازن (قابلة للاختبار).
 *
 * خطة الدفعات (من الأسهل للأصعب، كل دفعة ≤ 400 سطر، وتُنفَّذ بقول المالك «تابع»):
 *  1. الهيكل (أُنجزت): الورقة + شريط الحالة (المؤقت، المريض، التنبيهات الطبية، بنود اليوم) + بطاقة الملاحظات بالحفظ التلقائي.
 *  2. (أُنجزت) بطاقات الصور (قبل/بعد) والمواد المستهلكة وتعاون الطفل.
 *  3. (أُنجزت) بطاقة العصب: أطوال القنوات داخل الورقة + تذكّر آخر قياس + المبرد والمادة.
 *  4. (أُنجزت) بطاقة التعويضات: المرحلة والمادة ولون السن، وتُنسخ لطلب المخبر المربوط إن لم يُرسل بعد.
 *  5. (أُنجزت) بطاقتا الزرع (النظام/القياس/Lot/العزم) والتقويم (العمل/السلك/المطاطات/الفترة) + «املأ من آخر جلسة».
 *  6. (أُنجزت) الوصفة داخل الورقة باقتراحات حسب الإجراء وربط بمعرّف الجلسة (`lib/visit/liveRx.ts`).
 *  7. (أُنجزت) الخطوة التالية عند الإنهاء: جمع البطاقات في completeVisit (`liveDetail`)، معاينة المتابعة، وتحويل لون التاج إلى طلب مخبر (`lib/visit/liveFinish.ts`).
 *
 * كل بطاقة جديدة = سطر في `LIVE_CARDS` (+ مكوّنها)، فلا تتغيّر الورقة نفسها.
 */
import { isInChair } from "@/lib/schedule/chairTime";
import { itemTeeth } from "@/lib/treatment/clinicLink";
import { isChild } from "@/lib/dental/pedoCare";
import { visitTypes } from "@/lib/patients/typeVisit";
import { cleanVisitNote } from "@/lib/visit/visitPlan";
import type { Appointment, TreatmentPlan } from "@/types";

/** مفاتيح البطاقات */
export type LiveCardKey = "notes" | "photos" | "supplies" | "coop" | "endo" | "crowns" | "implant" | "ortho" | "rx" | "next";

/** ما تحتاجه البطاقة لتقرّر ظهورها: الموعد، وعمر المريض، وصلاحيات المستخدم، وهل للإجراء مواد */
export type LiveCtx = { appt: Appointment; birthYear?: number; canPhotos: boolean; canStock: boolean; hasSupplies: boolean; /** يعدّل ملف المريض (قياسات الأقنية تُحفظ فيه) */ canPatients?: boolean; /** يعدّل طلبات المخبر (المادة واللون تُنسخ لطلب لم يُرسل) */ canLab?: boolean; /** يكتب الوصفات (بطاقة «الوصفة») */ canRx?: boolean; /** للخطوة التالية ما يُعرض (متابعة أو مرحلة أو طلب مخبر) */ hasNext?: boolean };

export type LiveCardDef = {
  key: LiveCardKey;
  title: string;
  /** اسم أيقونة من Ionicons */
  icon: string;
  show: (c: LiveCtx) => boolean;
};

/** طفل: أقل من 13 أو زيارة أطفال (فلورايد/سدّ/إعدادات أطفال) — نفس تعريف ورقة «إنهاء الزيارة» */
export const isKidVisit = (appt: Appointment, birthYear: number | undefined): boolean => isChild(birthYear) || visitTypes(appt, birthYear).includes("pedo");

/** بالترتيب الذي تُعرض به: الملاحظات ثم ما يخص نوع العمل ثم الصور ثم الوصفة (آخر الجلسة) ثم الخطوة التالية */
export const LIVE_CARDS: LiveCardDef[] = [
  { key: "notes", title: "ملاحظات الجلسة", icon: "create-outline", show: () => true },
  { key: "endo", title: "قنوات العصب", icon: "git-branch-outline", show: (c) => !!c.canPatients && visitTypes(c.appt, c.birthYear).includes("endo") },
  { key: "crowns", title: "التعويضات", icon: "ribbon-outline", show: (c) => visitTypes(c.appt, c.birthYear).includes("crowns") },
  { key: "implant", title: "الزرع", icon: "construct-outline", show: (c) => visitTypes(c.appt, c.birthYear).includes("implant") },
  { key: "ortho", title: "التقويم", icon: "options-outline", show: (c) => visitTypes(c.appt, c.birthYear).includes("ortho") },
  { key: "coop", title: "تعاون الطفل", icon: "happy-outline", show: (c) => isKidVisit(c.appt, c.birthYear) },
  { key: "supplies", title: "المواد المستهلكة", icon: "cube-outline", show: (c) => c.canStock && c.hasSupplies },
  { key: "photos", title: "صور الجلسة", icon: "camera-outline", show: (c) => c.canPhotos },
  { key: "rx", title: "الوصفة", icon: "medkit-outline", show: (c) => !!c.canRx },
  { key: "next", title: "الخطوة التالية", icon: "arrow-forward-circle-outline", show: (c) => !!c.hasNext },
];

/** البطاقات التي تخص هذه الجلسة بترتيب العرض */
export const liveCardsFor = (c: LiveCtx): LiveCardDef[] => LIVE_CARDS.filter((d) => d.show(c));

/** يبدّل مادة بين «مستعملة» و«لا تُخصم» (قائمة المواد المستثناة تُحفظ في الموعد: `liveSkipSupply`) */
export function toggleSkipSupply(cur: string[] | undefined, itemId: string): string[] {
  const list = cur ?? [];
  return list.includes(itemId) ? list.filter((x) => x !== itemId) : [...list, itemId];
}

/** الورقة تُفتح فقط لمن هو على الكرسي الآن (وصل + بدأ + لم تُنجَز زيارته) */
export const canOpenLive = (a: Pick<Appointment, "status" | "startedAt" | "visitDone"> | undefined): boolean => !!a && isInChair(a);

/** ملاحظة الجلسة بعد التنظيف (قصّ الفراغات والطول)؛ فارغة ← undefined فتُمسح */
export const liveNoteValue = (s: string): string | undefined => cleanVisitNote(s);

/** هل ما في الحقل يختلف عمّا هو محفوظ؟ (لا حفظ بلا تغيير حقيقي) */
export const liveNoteChanged = (draft: string, saved: string | undefined): boolean => (liveNoteValue(draft) ?? "") !== (saved ?? "");

/** بنود الخطة المرتبطة بالموعد كنصوص «إجراء • سن 16،26» لشريط الحالة */
export function liveItemLabels(appt: Pick<Appointment, "patientId" | "planItemIds">, plans: TreatmentPlan[]): string[] {
  const ids = new Set(appt.planItemIds ?? []);
  if (!ids.size) return [];
  const out: string[] = [];
  for (const pl of plans) {
    if (pl.patientId !== appt.patientId) continue;
    for (const it of pl.items) {
      if (!ids.has(it.id) || it.done) continue;
      const t = itemTeeth(it);
      out.push(`${it.procedure}${t.length ? ` • سن ${t.join("،")}` : ""}`);
    }
  }
  return out;
}
