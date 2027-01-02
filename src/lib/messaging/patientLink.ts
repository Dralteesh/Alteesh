/**
 * رابط المريض (4.5): دوال نقية (بلا React ولا شبكة). الصفحة العامة في public-page/ والخادم في الترحيل 0021.
 */
import { fmtDateFull, fmtTime } from "@/lib/common/dates";

/** عنوان صفحة المريض على Cloudflare Pages (انظر public-page/README-AR.md) */
export const PATIENT_PAGE_URL = "https://clinic.dr-alteesh.workers.dev";

export type LinkResponse = "confirmed" | "change";

/** صف رابط كما يقرؤه الطبيب من الخادم */
export type ApptLink = {
  appt_id: string;
  token: string;
  revoked: boolean;
  expires_at: string;
  response: LinkResponse | null;
  response_pref: string | null;
  response_note: string | null;
  responded_at: string | null;
};

export const linkUrl = (token: string, base: string = PATIENT_PAGE_URL): string =>
  `${base.replace(/\/+$/, "")}/?t=${encodeURIComponent(token)}`;

/** الاسم الأول فقط: خصوصية المريض في الصفحة العامة */
export function firstName(full: string): string {
  return (full ?? "").trim().split(/\s+/)[0] ?? "";
}

/** ينتهي الرابط بعد الموعد بيوم كامل (يبدأ اليوم الثاني بعد التاريخ UTC) */
export function expiryISO(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 2)).toISOString();
}

export function linkMessage(v: { name: string; clinic?: string; date: string; time: string; url: string }): string {
  const clinic = v.clinic?.trim() ? ` في ${v.clinic.trim()}` : "";
  return (
    `السلام عليكم ${firstName(v.name)}، موعدك${clinic} ${fmtDateFull(v.date)} الساعة ${fmtTime(v.time)}.\n` +
    `افتح الرابط لتأكيد حضورك أو طلب تغيير الموعد:\n${v.url}`
  );
}

export type LinkStatus = { kind: "none" | "sent" | "confirmed" | "change" | "revoked"; detail?: string };

/** حالة الرابط للعرض بجانب الموعد */
export function linkStatus(l: ApptLink | undefined, now: number = Date.now()): LinkStatus {
  if (!l) return { kind: "none" };
  if (l.revoked || new Date(l.expires_at).getTime() < now) return { kind: "revoked" };
  if (l.response === "confirmed") return { kind: "confirmed" };
  if (l.response === "change") {
    const bits = [l.response_pref, l.response_note].filter((x): x is string => !!x && x.trim() !== "");
    return { kind: "change", detail: bits.join(" — ") || undefined };
  }
  return { kind: "sent" };
}
