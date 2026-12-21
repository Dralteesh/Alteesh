import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { isHiddenBlock } from "@/lib/launchHidden";
import { BLOCKS } from "@/store/useHomeLayout";
import type { IconName } from "@/constants/shiftTypes";
import { Dots } from "./Dots";
import { LaterButton } from "./OnboardingContext";
import type { Step } from "./constants";

type Props = {
  step: Step;
  /** false: مستخدم قديم على واجهة Planner، فلا كتل رئيسية لتحديدها هنا */
  homeEditable: boolean;
  shown: Record<string, boolean>;
  onToggleBlock: (id: string) => void;
  showTasks: boolean;
  onToggleTasks: () => void;
  onNext: () => void;
  onBack: () => void;
};

export function UiStep(p: Props) {
  return (
    <Screen title="الشاشة الرئيسية" subtitle="ماذا تريد أن يظهر أول ما تفتح التطبيق؟">
      <Dots step={p.step} />
      {p.homeEditable ? (
        <Card>
          <Text w="semi" className="mb-1">
            ماذا تريد أن يظهر في الرئيسية؟
          </Text>
          <Text className="text-xs text-muted mb-3 leading-5">
            المحدَّد يظهر، وما لا يهمّك اضغطه لإخفائه. يمكن تغيير ذلك وترتيب الكتل لاحقًا من تحرير الرئيسية.
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {BLOCKS.filter((b) => !isHiddenBlock(b.id)).map((b) => (
              <Chip key={b.id} label={b.title} icon={b.icon as IconName} selected={!!p.shown[b.id]} onPress={() => p.onToggleBlock(b.id)} />
            ))}
            <Chip label="مهام اليوم" icon="checkbox-outline" selected={p.showTasks} onPress={p.onToggleTasks} />
          </View>
        </Card>
      ) : (
        <Card>
          <Text className="text-xs text-muted leading-5">شاشتك الرئيسية جاهزة، ويمكن ضبطها لاحقًا من الإعدادات.</Text>
        </Card>
      )}
      <View className="h-3" />
      <Button label="التالي" icon="arrow-back" onPress={p.onNext} />
      <LaterButton step={p.step} />
      <View className="h-2" />
      <Button label="رجوع" variant="ghost" onPress={p.onBack} />
    </Screen>
  );
}
