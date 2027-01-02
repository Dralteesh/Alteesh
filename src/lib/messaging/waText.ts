import { renderWa, type WaTemplateId, type WaVars } from "@/lib/messaging/waTemplates";
import { useSettings } from "@/store/settings/useSettings";

/** نص رسالة واتساب جاهز: قالب المستخدم (أو الافتراضي) بقيم المتغيّرات. اسم العيادة من الإعدادات إن لم يُمرَّر */
export function waText(id: WaTemplateId, vars: WaVars): string {
  const s = useSettings.getState();
  return renderWa(id, s.waTemplates, { clinic: s.clinicName || undefined, ...vars });
}
