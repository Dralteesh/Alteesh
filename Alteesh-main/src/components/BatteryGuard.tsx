import { useEffect } from "react";
import { AppState } from "react-native";
import { nextAlarmFire } from "@/lib/alarm";
import { batteryInfo } from "@/lib/nativeExtras";
import { useAlarms } from "@/store/useAlarms";
import { useToast } from "@/store/useToast";
import { toWesternDigits } from "@/lib/format";

const LOW = 0.2;
const HORIZON_H = 10;
const REPEAT_MS = 3 * 3600_000;
let lastWarn = 0;

/** مكوّن بلا واجهة: ينبّه إن كانت البطارية ضعيفة وغير موصولة بالشاحن وهناك منبّه خلال الساعات القادمة */
export function BatteryGuard() {
  const alarms = useAlarms((s) => s.alarms);

  useEffect(() => {
    let off = false;
    const check = async () => {
      if (off || Date.now() - lastWarn < REPEAT_MS) return;
      const b = await batteryInfo();
      if (!b || b.charging || b.level > LOW) return;
      const now = new Date();
      const next = nextAlarmFire(alarms, now);
      if (!next || next.at.getTime() - now.getTime() > HORIZON_H * 3600_000) return;
      lastWarn = Date.now();
      const hh = String(next.at.getHours()).padStart(2, "0");
      const mm = String(next.at.getMinutes()).padStart(2, "0");
      useToast.getState().show(
        `البطارية ${toWesternDigits(String(Math.round(b.level * 100)))}٪ ولديك منبّه «${next.label || "منبّه"}» الساعة ${hh}:${mm}. اشحن هاتفك كي لا يفوتك.`,
        { tone: "warn", ms: 10000 },
      );
    };
    check();
    const t = setInterval(check, 5 * 60_000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") check();
    });
    return () => {
      off = true;
      clearInterval(t);
      sub.remove();
    };
  }, [alarms]);

  return null;
}
