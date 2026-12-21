import { View } from "react-native";
import { Text } from "@/components/ui/Text";
import type { AlarmChallengeData } from "@/types";
import { MathChallenge } from "./MathChallenge";

/** مهام الكاميرا تُحمَّل عند الحاجة، فلا ينهار التطبيق إن غابت الوحدة الأصلية */
export function CameraKind({ kind, data, onSolved }: { kind: "qr" | "photo"; data?: AlarmChallengeData; onSolved: () => void }) {
  let mod: typeof import("../CameraChallenges") | null = null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require("../CameraChallenges");
  } catch {
    mod = null;
  }
  if (!mod || (kind === "qr" && !data?.qr)) {
    return (
      <View className="items-center">
        <Text className="text-red-100 text-sm mb-2">{mod ? "لم يُسجَّل كود لهذا المنبّه، حُلّ المسائل" : "الكاميرا غير متاحة، حُلّ المسائل"}</Text>
        <MathChallenge onSolved={onSolved} />
      </View>
    );
  }
  if (kind === "qr") return <mod.QrChallenge expected={data?.qr as string} onSolved={onSolved} />;
  return <mod.PhotoChallenge onSolved={onSolved} />;
}
