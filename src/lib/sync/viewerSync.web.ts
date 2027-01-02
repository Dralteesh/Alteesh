// نافذة العرض (ويندوز): حين تحفظ النافذة الرئيسية متجرًا، يبلغنا main.js باسم المفتاح فنعيد تحميل المتجر من القرص.
// إعادة التحميل تُحدث كتابة راجعة من zustand-persist، لكن main.js يتجاهل أي كتابة من نافذة العرض، فلا حلقة ولا تعارض.
import { useClinic } from "@/store/clinic/useClinic";
import { useDocs } from "@/store/personal/useDocs";
import { useExtras } from "@/store/clinic/useExtras";
import { usePatientPhotos } from "@/store/clinic/usePatientPhotos";
import { useSettings } from "@/store/settings/useSettings";

type Rehydratable = { persist: { getOptions(): { name?: string }; rehydrate(): Promise<void> | void } };
type Planner = { viewer?: boolean; kv?: { onChange?: (cb: (key: string) => void) => () => void } };

export function startViewerSync(): () => void {
  const p = (globalThis as { planner?: Planner }).planner;
  if (!p?.viewer || !p.kv?.onChange) return () => {};
  const stores = [useClinic, useExtras, useSettings, usePatientPhotos, useDocs] as unknown as Rehydratable[];
  const byName = new Map<string, Rehydratable>();
  for (const s of stores) {
    const n = s.persist?.getOptions().name;
    if (n) {
      byName.set(n, s);
      byName.set(`as:${n}`, s); // المتاجر على AsyncStorage تُحفظ بالبادئة as: (src/web/asyncStorage.js)
    }
  }
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const off = p.kv.onChange((key) => {
    const s = byName.get(key);
    if (!s) return;
    // الكتابة المؤجَّلة تصل دفعات؛ ننتظر لحظة ثم نقرأ مرة واحدة
    clearTimeout(timers.get(key));
    timers.set(
      key,
      setTimeout(() => {
        timers.delete(key);
        void Promise.resolve(s.persist.rehydrate()).catch(() => undefined);
      }, 400),
    );
  });
  return () => {
    off();
    for (const t of timers.values()) clearTimeout(t);
  };
}
