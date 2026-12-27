import { View } from "react-native";
import { Clr } from "@/design/ui";
import { STEPS, type Step } from "./constants";
import { FinishNowLink } from "./OnboardingContext";

export function Dots({ step }: { step: Step }) {
  const at = STEPS.indexOf(step === "join" ? "account" : step === "me" ? "clinic" : step);
  return (
    <View className="mb-4">
      <View className="flex-row justify-center gap-2">
        {STEPS.map((s, i) => (
          <View key={s} style={{ width: i === at ? 26 : 8, height: 8, borderRadius: 4, backgroundColor: i <= at ? Clr.navy : Clr.line2 }} />
        ))}
      </View>
      <FinishNowLink step={step} />
    </View>
  );
}
