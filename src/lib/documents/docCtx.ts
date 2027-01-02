import { todayISO } from "@/lib/common/dates";
import type { DocCtx } from "@/lib/documents/pdfHtml";
import { useSettings } from "@/store/settings/useSettings";

/**
 * رقم المستند التالي بصيغة RX-2026-0007: عدّاد لكل (نوع، سنة) يُحفظ في الإعدادات.
 * يُستدعى عند بناء المستند للتصدير (الضغط على زر PDF).
 */
export function nextDocNo(kind: string): string {
  const s = useSettings.getState();
  const y = new Date().getFullYear();
  const key = `${kind}-${y}`;
  const n = (s.docSeq?.[key] ?? 0) + 1;
  s.update({ docSeq: { ...(s.docSeq ?? {}), [key]: n } });
  return `${key}-${String(n).padStart(4, "0")}`;
}

/** سياق مستندات PDF من إعدادات العيادة (الاسم، الهوية، الشعار، الختم، اللغة، الترقيم) */
export function buildDocCtx(): DocCtx {
  const s = useSettings.getState();
  return {
    clinicName: s.clinicName,
    doctorName: s.doctorName,
    logo: s.clinicLogo || undefined,
    currency: s.currency,
    dateISO: todayISO(),
    phone: s.clinicPhone || undefined,
    address: s.clinicAddress || undefined,
    license: s.clinicLicense || undefined,
    specialty: s.clinicSpecialty || undefined,
    stamp: s.clinicStamp || undefined,
    lang: s.docLang ?? "ar",
    nextNo: nextDocNo,
  };
}
