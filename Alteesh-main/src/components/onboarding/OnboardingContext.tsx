import { createContext, useContext } from "react";
import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import type { Step } from "./constants";

/** إجراءات «أكمل لاحقًا» و«إنهاء الآن» تُمرَّر بالسياق كي لا تتغيّر خصائص كل خطوة */
export type OnboardingActions = {
  /** تخطّي الخطوة بالقيم الافتراضية والانتقال لما بعدها */
  later: (s: Step) => void;
  /** إنهاء الإعداد الآن: الباقي افتراضي ويُسجَّل في بطاقة «أكمل إعدادك» */
  finishNow: () => void;
  /** هل يظهر «إنهاء الآن» في هذه الخطوة؟ */
  canFinishNow: (s: Step) => boolean;
};

export const OnboardingCtx = createContext<OnboardingActions | null>(null);

/** زر «أكمل لاحقًا» أسفل الخطوة (يُوضَع قبل «رجوع») */
export function LaterButton({ step }: { step: Step }) {
  const a = useContext(OnboardingCtx);
  if (!a) return null;
  return (
    <>
      <View className="h-2" />
      <Button label="أكمل لاحقًا" variant="soft" icon="time-outline" onPress={() => a.later(step)} />
    </>
  );
}

/** رابط «إنهاء الآن» في أعلى الخطوة (بجانب النقاط) */
export function FinishNowLink({ step }: { step: Step }) {
  const a = useContext(OnboardingCtx);
  if (!a || !a.canFinishNow(step)) return null;
  return (
    <Pressable onPress={a.finishNow} hitSlop={8} accessibilityRole="button" accessibilityLabel="إنهاء الإعداد الآن" style={{ minHeight: 44, justifyContent: "center", alignSelf: "center" }}>
      <Text className="text-xs text-muted" w="semi">
        إنهاء الآن وإكمال الباقي لاحقًا
      </Text>
    </Pressable>
  );
}
