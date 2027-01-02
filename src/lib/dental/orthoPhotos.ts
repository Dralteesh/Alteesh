/**
 * دفعة ortho3 (ب7): صور التقويم بخطوات موجّهة. دوال نقية بلا React ولا مخازن، وبلا تغيير في شكل البيانات:
 * الصورة العادية `PatientPhoto` بنمط «ortho» ووصفها (`caption`) = اسم الزاوية، والمرحلة = نوع الصورة (قبل/أخرى/بعد).
 * فلا ملف جديد ولا مفتاح تخزين، وتبقى المعارض والمقارنة والنسخة الاحتياطية كما هي.
 */
import type { PatientPhoto, PhotoKind } from "@/lib/patients/photoModel";

export type OrthoView = {
  id: string;
  /** اسم الزاوية: يُحفظ وصفًا للصورة، فلا تغيّره بعد الاستعمال */
  label: string;
  /** كيف تُلتقط (جملة واحدة للمساعد على الشاشة) */
  tip: string;
  group: "face" | "mouth";
};

/** القالب الثابت: ثلاث زوايا للوجه وخمس للفم */
export const ORTHO_VIEWS: OrthoView[] = [
  { id: "face-front", label: "وجه أمامي", group: "face", tip: "المريض ينظر للأمام وشفتاه مرتخيتان، والكاميرا بمستوى العينين وعلى بعد متر تقريبًا." },
  { id: "face-smile", label: "وجه أمامي مبتسم", group: "face", tip: "نفس الوضعية السابقة مع ابتسامة طبيعية تُظهر الأسنان." },
  { id: "face-side", label: "وجه جانبي", group: "face", tip: "المريض يلتفت جانبًا بحيث تظهر الأذن، والعينان لأفق مستقيم والأسنان مطبقة." },
  { id: "mouth-front", label: "فم أمامي", group: "mouth", tip: "الأسنان مطبقة والشفتان مبعدتان بمبعد الشفة، والكاميرا عمودية على الأسنان الأمامية." },
  { id: "mouth-right", label: "فم جانبي أيمن", group: "mouth", tip: "الأسنان مطبقة والمبعد يشدّ الخد الأيمن، وتظهر الأنياب والأضراس الخلفية." },
  { id: "mouth-left", label: "فم جانبي أيسر", group: "mouth", tip: "مثل الأيمن لجهة الخد الأيسر." },
  { id: "arch-upper", label: "قوس علوي", group: "mouth", tip: "الفم مفتوح على اتساعه والمرآة تعكس سقف الفم، وتُصوَّر المرآة من الأعلى." },
  { id: "arch-lower", label: "قوس سفلي", group: "mouth", tip: "الفم مفتوح واللسان مرفوع للخلف، والمرآة أو الكاميرا تُظهر القوس السفلي كله." },
];

/** مراحل التصوير. كل مرحلة تُحفظ بنوع الصورة المقابل ليعمل قبل/بعد المعتاد */
export const ORTHO_STAGES: { id: "start" | "mid" | "end"; label: string; kind: PhotoKind }[] = [
  { id: "start", label: "قبل العلاج", kind: "before" },
  { id: "mid", label: "أثناء العلاج", kind: "other" },
  { id: "end", label: "بعد العلاج", kind: "after" },
];

export type OrthoStageId = (typeof ORTHO_STAGES)[number]["id"];
export const orthoStageKind = (id: OrthoStageId): PhotoKind => ORTHO_STAGES.find((s) => s.id === id)!.kind;

/** الزاوية التي تمثّلها صورة (من وصفها)، أو undefined إن لم تكن من القالب */
export const orthoViewOf = (p: Pick<PatientPhoto, "caption" | "type">): OrthoView | undefined => (p.type === "ortho" && p.caption ? ORTHO_VIEWS.find((v) => v.label === p.caption) : undefined);

export type OrthoSetRow = { view: OrthoView; photo?: PatientPhoto };
export type OrthoSetStatus = {
  rows: OrthoSetRow[];
  done: number;
  total: number;
  /** أول زاوية ناقصة (الخطوة الحالية) أو undefined إن اكتمل الطقم */
  next?: OrthoView;
};

/**
 * حالة طقم صور مريض في مرحلة وتاريخ معيّنين: لكل زاوية أحدث صورة التُقطت لها.
 * «الطقم» = صور هذا المريض بنمط ortho ونوع المرحلة وتاريخ الالتقاط نفسه.
 */
export function orthoSetStatus(photos: PatientPhoto[], patientId: string, stage: OrthoStageId, date: string): OrthoSetStatus {
  const kind = orthoStageKind(stage);
  const mine = photos.filter((p) => p.patientId === patientId && p.type === "ortho" && p.kind === kind && p.takenAt === date);
  const rows = ORTHO_VIEWS.map((view) => ({ view, photo: mine.filter((p) => p.caption === view.label).sort((a, b) => b.createdAt - a.createdAt)[0] }));
  const done = rows.filter((r) => r.photo).length;
  return { rows, done, total: rows.length, next: rows.find((r) => !r.photo)?.view };
}

export type OrthoSetSummary = { stage: OrthoStageId; date: string; done: number; total: number };

/** أحدث طقم مُلتقَط للمريض لكل مرحلة (للسطر الملخّص في القسم) */
export function orthoSetSummaries(photos: PatientPhoto[], patientId: string): OrthoSetSummary[] {
  const out: OrthoSetSummary[] = [];
  for (const st of ORTHO_STAGES) {
    const kind = st.kind;
    const dates = [...new Set(photos.filter((p) => p.patientId === patientId && p.type === "ortho" && p.kind === kind && orthoViewOf(p)).map((p) => p.takenAt))].sort().reverse();
    if (!dates[0]) continue;
    const s = orthoSetStatus(photos, patientId, st.id, dates[0]);
    out.push({ stage: st.id, date: dates[0], done: s.done, total: s.total });
  }
  return out;
}

export const orthoSetLine = (s: OrthoSetSummary, fmt: (iso: string) => string): string =>
  `${ORTHO_STAGES.find((x) => x.id === s.stage)!.label} (${fmt(s.date)}): ${s.done} من ${s.total} صور`;
