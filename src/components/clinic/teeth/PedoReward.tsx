import { View } from "react-native";
import { CharacterCheer } from "@/components/brand/CharacterCheer";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import type { Reward } from "@/lib/dental/pedoCare";

/**
 * د5: مكافأة الطفل بعد «إنهاء الزيارة»: الشخصية تحتفل مع ملصق اليوم ورسالة قصيرة تُعرض للطفل ومرافقه.
 * تُعرض فوق الشاشة ويُغلقها الطبيب بزر «تم». لا تخزّن شيئًا (الملصق يُحسب من رقم الزيارة).
 */
export function PedoReward({ reward, onClose }: { reward: Reward | null; onClose: () => void }) {
  return (
    <Sheet visible={!!reward} onClose={onClose} title="مكافأة الطفل">
      {reward ? (
        <View style={{ alignItems: "center", gap: 8, paddingVertical: 8 }}>
          <CharacterCheer width={150} />
          <Text style={{ fontSize: 56, lineHeight: 68 }} accessibilityLabel="ملصق المكافأة">
            {reward.sticker}
          </Text>
          <Text w="bold" style={{ fontSize: 20, textAlign: "center" }}>
            {reward.title}
          </Text>
          <Text className="text-muted" style={{ textAlign: "center" }}>
            {reward.text}
          </Text>
          <View style={{ alignSelf: "stretch", marginTop: 8 }}>
            <Button label="تم" icon="checkmark" type="private" onPress={onClose} />
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}
