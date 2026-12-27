import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { Dots } from "./Dots";
import type { Step } from "./constants";

type Props = {
  step: Step;
  busy: boolean;
  lockOn: boolean;
  onToggleLock: () => void;
  onDone: () => void;
  onBack: () => void;
};

export function AppStep({ step, busy, lockOn, onToggleLock, onDone, onBack }: Props) {
  return (
    <Screen title="آخر خطوة" subtitle="حماية بيانات المرضى">
      <Dots step={step} />
      <Card>
        <Text w="semi" className="mb-1">
          قفل التطبيق
        </Text>
        <Text className="text-xs text-muted mb-3 leading-5">
          يطلب البصمة أو رمز الهاتف عند فتح التطبيق لحماية بيانات المرضى. يُجرَّب مرة قبل التفعيل.
        </Text>
        <Button
          label={lockOn ? "القفل مفعّل — إيقاف" : "تفعيل القفل"}
          icon={lockOn ? "lock-closed" : "finger-print"}
          variant={lockOn ? "soft" : "outline"}
          onPress={onToggleLock}
        />
      </Card>
      <View className="h-3" />
      <Button label="ابدأ الاستخدام" icon="checkmark" disabled={busy} onPress={onDone} />
      <View className="h-2" />
      <Button label="رجوع" variant="ghost" onPress={onBack} />
    </Screen>
  );
}
