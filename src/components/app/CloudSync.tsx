import { useEffect } from "react";
import { syncPhotos } from "@/lib/sync/photoSync";
import { AppState } from "react-native";
import { getOwner } from "@/lib/sync/cloudSync";
import { useOrg } from "@/lib/account/clinicOrg";
import { runSync } from "@/lib/sync/syncRunner";
import { isOnline, onNetworkBack } from "@/lib/platform/nativeExtras";
import { useAuth } from "@/store/account/useAuth";
import { useDevice } from "@/store/settings/useDevice";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { usePlanner } from "@/store/personal/usePlanner";
import { usePrayerLog } from "@/store/prayer/usePrayerLog";
import { useQuranPrefs } from "@/store/prayer/useQuranPrefs";
import { useSettings } from "@/store/settings/useSettings";
import { useWeather } from "@/store/personal/useWeather";

/** مكوّن بلا واجهة: يزامن مع Supabase عند الدخول وعند عودة التطبيق وبعد كل تغيير (بمهلة 3 ثوانٍ). */
export function CloudSync() {
  const init = useAuth((s) => s.init);
  const userId = useAuth((s) => s.session?.user.id);
  const setSync = useAuth((s) => s.setSync);

  useEffect(() => init(), [init]);

  // بعد كل مزامنة ناجحة: صور المرضى أيضًا (لا شيء إن لم تُفعَّل)
  const lastSyncAt = useAuth((s) => s.lastSyncAt);
  useEffect(() => {
    if (userId && lastSyncAt) void syncPhotos(userId).catch((e) => console.log("[planner] photo sync", String(e)));
  }, [userId, lastSyncAt]);
  // عند الخروج نمسح مؤشرات العيادة المحمّلة في الذاكرة
  useEffect(() => {
    if (!userId) useOrg.getState().reset();
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const run = async () => {
      // لا نزامن حتى يؤكَّد أن بيانات الجهاز تخص هذا الحساب (يتم من شاشة الحساب)
      if ((await getOwner()) !== userId) return;
      if (!(await isOnline())) {
        if (!cancelled) setSync({ syncStatus: "error", syncError: "لا يوجد اتصال بالإنترنت، ستتم المزامنة تلقائيًا عند عودته." });
        return;
      }
      setSync({ syncStatus: "syncing", syncError: null });
      try {
        // في اليوم المختار (أو أول فتح بعده) تُجرى مزامنة كاملة
        const { autoSyncDay, lastAutoSyncAt = 0, set } = useDevice.getState();
        const from = new Date();
        from.setHours(0, 0, 0, 0);
        if (autoSyncDay !== undefined) from.setDate(from.getDate() - ((from.getDay() - autoSyncDay + 7) % 7));
        const due = autoSyncDay !== undefined && lastAutoSyncAt < from.getTime();
        await runSync(userId, due);
        if (due) set({ lastAutoSyncAt: Date.now() });
        if (!cancelled) setSync({ syncStatus: "ok", lastSyncAt: Date.now() });
      } catch (e: any) {
        if (!cancelled) setSync({ syncStatus: "error", syncError: e?.message ?? "تعذّرت المزامنة" });
      }
    };
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(run, 3000);
    };

    run();
    const unsubs = [
      usePlanner.subscribe(schedule),
      useClinic.subscribe(schedule),
      useSettings.subscribe(schedule),
      useExtras.subscribe(schedule),
      // نتجاهل تغيّرات الحقول المحلية فقط (التخزين المؤقت، رقم الصفحة) كي لا تتكرر الطلبات
      usePrayerLog.subscribe((s, p) => {
        if (s.done !== p.done) schedule();
      }),
      useQuranPrefs.subscribe((s, p) => {
        if (s.fontSize !== p.fontSize || s.paper !== p.paper || s.tajweed !== p.tajweed || s.bookmarks !== p.bookmarks) schedule();
      }),
      useWeather.subscribe((s, p) => {
        if (s.cities !== p.cities || s.units !== p.units || s.rainAlert !== p.rainAlert || s.severeAlert !== p.severeAlert) schedule();
      }),
    ];
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") run();
    });
    const offNet = onNetworkBack(run);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      unsubs.forEach((u) => u());
      sub.remove();
      offNet();
    };
  }, [userId, setSync]);

  return null;
}
