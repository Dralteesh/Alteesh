import { useEffect, useState } from "react";
import { View } from "react-native";
import { CharacterCheer } from "@/components/brand/CharacterCheer";
import { CharacterSleep } from "@/components/brand/CharacterSleep";
import { CharacterWave } from "@/components/brand/CharacterWave";
import { SHOW_MASCOTS } from "@/components/brand/mascotFlag";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";

export type TodayMood =
  | { kind: "empty" }
  | { kind: "first"; who: string; time: string }
  | { kind: "done"; onClose?: () => void };

/**
 * شخصية شاشة اليوم في العيادة: تنام في اليوم الفارغ، وتلوّح عند أول موعد (قبل إنجاز أي زيارة)،
 * وتحتفل عند إنهاء كل المواعيد مع اختصار «إغلاق اليوم». التلويح يتوقف بعد 4 ثوانٍ توفيرًا للبطارية.
 */
export function TodayMascot({ mood }: { mood: TodayMood }) {
  const [wave, setWave] = useState(true);
  useEffect(() => {
    if (mood.kind !== "first") return;
    setWave(true);
    const t = setTimeout(() => setWave(false), 4000);
    return () => clearTimeout(t);
  }, [mood.kind]);

  return (
    <Card className="mb-3">
      <View className="flex-row items-center gap-3">
        {SHOW_MASCOTS ? (
          <View style={{ width: 72, alignItems: "center" }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {mood.kind === "empty" ? <CharacterSleep size={72} /> : mood.kind === "first" ? <CharacterWave width={60} wave={wave} /> : <CharacterCheer width={60} />}
          </View>
        ) : null}
        <View className="flex-1">
          {mood.kind === "empty" ? (
            <>
              <Text w="semi">يوم هادئ</Text>
              <Text className="text-sm text-muted">لا مواعيد اليوم. اضغط «موعد جديد» أو راجع «يحتاجون موعدًا».</Text>
            </>
          ) : mood.kind === "first" ? (
            <>
              <Text w="semi">يوم موفّق</Text>
              <Text className="text-sm text-muted">أول موعد اليوم: {mood.who} الساعة {mood.time}</Text>
            </>
          ) : (
            <>
              <Text w="semi">أنهيت كل مواعيد اليوم</Text>
              <Text className="text-sm text-muted">عمل رائع! راجع الحساب ثم أغلق اليوم.</Text>
              {mood.onClose ? (
                <View className="mt-2 self-start">
                  <Button label="إغلاق اليوم" icon="lock-closed" small onPress={mood.onClose} />
                </View>
              ) : null}
            </>
          )}
        </View>
      </View>
    </Card>
  );
}
