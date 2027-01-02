import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { countPending, getOwner } from "@/lib/sync/cloudSync";
import { useOrg } from "@/lib/account/clinicOrg";
import { runSync } from "@/lib/sync/syncRunner";
import { useAuth } from "@/store/account/useAuth";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { usePlanner } from "@/store/personal/usePlanner";
import { useSettings } from "@/store/settings/useSettings";

/** يُظهر عدد ما لم يصل السحابة بعد، واللمس يرسله الآن. يختفي حين يكون كل شيء مرسَلًا */
export function WebSyncBadge() {
  const userId = useAuth((s) => s.session?.user.id);
  const status = useAuth((s) => s.syncStatus);
  const lastSyncAt = useAuth((s) => s.lastSyncAt);
  const setSync = useAuth((s) => s.setSync);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    // مرة واحدة على الآيفون: لا تنبيهات في نسخة المتصفح
    if (!userId || (globalThis as any).planner) return;
    try {
      if (localStorage.getItem("dp.noAlertsSeen")) return;
      window.alert("نسخة الآيفون لا ترسل تنبيهات ولا تذكيرات (المواعيد، الأدوية، الصلاة). اعتمد على تطبيق آخر للتذكير.");
      localStorage.setItem("dp.noAlertsSeen", "1");
    } catch {}
  }, [userId]);

  useEffect(() => {
    // في ويندوز (جسر planner) لا يظهر
    if (!userId || (globalThis as any).planner) return setPending(0);
    let off = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const count = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        try {
          if ((await getOwner()) !== userId) return;
          const n = await countPending(userId, useOrg.getState().active()?.id ?? null);
          if (!off) setPending(n);
        } catch {}
      }, 800);
    };
    count();
    const unsubs = [usePlanner, useClinic, useExtras, useSettings].map((s) => s.subscribe(count));
    return () => {
      off = true;
      clearTimeout(timer);
      unsubs.forEach((u) => u());
    };
  }, [userId, status, lastSyncAt]);

  if (!userId || !pending) return null;

  const send = async () => {
    if (status === "syncing") return;
    setSync({ syncStatus: "syncing", syncError: null });
    try {
      await runSync(userId);
      setSync({ syncStatus: "ok", lastSyncAt: Date.now() });
    } catch (e: any) {
      setSync({ syncStatus: "error", syncError: e?.message ?? "تعذّرت المزامنة" });
    }
  };

  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 96, alignItems: "center" }}>
      <Pressable onPress={send} accessibilityRole="button" style={{ backgroundColor: "#8A4B00", borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8 }}>
        <Text style={{ color: "#fff" }}>{status === "syncing" ? "جارٍ الإرسال…" : `لم يُرسَل بعد: ${pending}`}</Text>
      </Pressable>
    </View>
  );
}
