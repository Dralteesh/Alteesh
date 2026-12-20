import { Clr } from "@/design/ui";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { Text } from "@/components/ui/Text";
import { LOCATION_RADIUS_DEFAULT, distanceM } from "@/lib/alarmChallenge";
import type { AlarmChallengeData } from "@/types";
import { MathChallenge } from "./MathChallenge";

/** اذهب إلى الموقع المحدّد. إن تعذّر تحديد الموقع يُستبدل بالمسائل الحسابية حتى لا يبقى المنبّه بلا مخرج */
export function LocationChallenge({ data, onSolved }: { data?: AlarmChallengeData; onSolved: () => void }) {
  const [dist, setDist] = useState<number | null>(null);
  const [fallback, setFallback] = useState(false);
  const radius = data?.radius ?? LOCATION_RADIUS_DEFAULT;
  const hasTarget = typeof data?.lat === "number" && typeof data?.lng === "number";

  useEffect(() => {
    if (!hasTarget) {
      setFallback(true);
      return;
    }
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tick = async () => {
      try {
        const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (!alive) return;
        const d = distanceM(p.coords.latitude, p.coords.longitude, data!.lat as number, data!.lng as number);
        setDist(d);
        if (d <= radius) {
          onSolved();
          return;
        }
      } catch {
        if (alive) {
          setFallback(true);
          return;
        }
      }
      if (alive) timer = setTimeout(tick, 4000);
    };
    (async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (!perm.granted) throw new Error("denied");
        await tick();
      } catch {
        if (alive) setFallback(true);
      }
    })();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (fallback) {
    return (
      <View className="items-center">
        <Text className="text-red-100 text-sm mb-2">تعذّر تحديد الموقع، حُلّ المسائل بدلًا منه</Text>
        <MathChallenge onSolved={onSolved} />
      </View>
    );
  }
  return (
    <View className="items-center">
      <Ionicons name="location" size={64} color={Clr.white} />
      <Text w="semi" className="text-white text-lg mt-3">
        اذهب إلى الموقع المحدّد
      </Text>
      <Text w="bold" className="text-white text-4xl mt-2" style={{ fontVariant: ["tabular-nums"] }}>
        {dist == null ? "…" : dist >= 1000 ? `${(dist / 1000).toFixed(1)} كم` : `${Math.round(dist)} م`}
      </Text>
      <Text className="text-red-100 text-sm mt-1">يُوقَف المنبّه عند الوصول (ضمن {radius} م)</Text>
    </View>
  );
}
