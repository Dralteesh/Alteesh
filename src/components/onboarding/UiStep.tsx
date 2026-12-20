import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { BLOCKS } from "@/store/useHomeLayout";
import type { IconName } from "@/constants/shiftTypes";
import { Dots } from "./Dots";
import { LaterButton } from "./OnboardingContext";
import type { Step } from "./constants";

type Props = {
  step: Step;
  shown: Record<string, boolean>;
  onToggleBlock: (id: string) => void;
  showTasks: boolean;
  onToggleTasks: () => void;
  onNext: () => void;
  onBack: () => void;
};

export function UiStep(p: Props) {
  return (
    <Screen title="الرئيسية" subtitle="ماذا تريد أن يظهر عند فتح التطبيق؟">
      <Dots step={p.step} />
      <Card>
        <Text w="semi" className="mb-1">
          ماذا تريد أن يظهر في الرئيسية؟
        </Text>
        <Text className="text-xs text-muted mb-3 leading-5">
          المحدَّد يظهر، وما لا يهمّك اضغطه لإخفائه. يمكن تغيير ذلك وترتيب الكتل لاحقًا من تحرير الرئيسية.
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {BLOCKS.map((b) => (
            <Chip key={b.id} label={b.title} icon={b.icon as IconName} selected={!!p.shown[b.id]} onPress={() => p.onToggleBlock(b.id)} />
          ))}
          <Chip label="مهام اليوم" icon="checkbox-outline" selected={p.showTasks} onPress={p.onToggleTasks} />
        </View>
      </Card>
      <View className="h-3" />
      <Button label="التالي" icon="arrow-back" onPress={p.onNext} />
      <LaterButton step={p.step} />
      <View className="h-2" />
      <Button label="رجوع" variant="ghost" onPress={p.onBack} />
    </Screen>
  );
}
