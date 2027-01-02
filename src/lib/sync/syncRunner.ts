import { forgetClinicLocal, syncAll } from "@/lib/sync/cloudSync";
import { getLocalClinic, setLocalClinic, useOrg } from "@/lib/account/clinicOrg";

/**
 * مزامنة كاملة لحساب مسجّل: تحدّد العيادة النشطة، وتفرّغ بيانات العيادة المحلية إن كانت تخص عيادة أخرى
 * (تبديل عيادة، أو إزالة العضو منها)، ثم تسحب وترفع. تفشل (دون مسح شيء) إن تعذّر تحميل العيادات.
 */
export async function runSync(userId: string, forceOrg = false): Promise<void> {
  await useOrg.getState().load(userId, forceOrg);
  const active = useOrg.getState().active();
  if (!active) throw new Error("لا توجد عيادة لهذا الحساب");

  const local = await getLocalClinic();
  if (local && local !== active.id) {
    await forgetClinicLocal(userId, local);
  }
  if (local !== active.id) await setLocalClinic(active.id);

  await syncAll(userId, active.id, active.ownerId === userId);
}

/** تبديل العيادة النشطة: يرفع التغييرات الحالية أولًا (يتوقف إن فشل ذلك كي لا تضيع بيانات) ثم يبدّل */
export async function switchClinic(userId: string, toId: string): Promise<void> {
  const cur = useOrg.getState().active();
  if (cur && cur.id === toId) return;
  if (cur) await syncAll(userId, cur.id, cur.ownerId === userId);
  await useOrg.getState().setActive(toId);
  await runSync(userId);
}
