import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip, Segmented } from "@/components/ui/Chip";
import { FieldRow } from "@/components/ui/Field";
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
  uiMode: "classic" | "planner";
  setUiMode: (v: "classic" | "planner") => void;
  shown: Record<string, boolean>;
  onToggleBlock: (id: string) => void;
  showTasks: boolean;
  onToggleTasks: () => void;
  onNext: () => void;
  onBack: () => void;
};

export function UiStep(p: Props) {
  return (
    <Screen title="الواجهة" subtitle="كيف تريد أن يبدو التطبيق؟">
      <Dots step={p.step} />
      <Card>
        <FieldRow label="واجهة التطبيق">
          <Segmented
            value={p.uiMode}
            onChange={p.setUiMode}
            options={[
              { value: "classic", label: "الكلاسيكية" },
              { value: "planner", label: "الجديدة (المنظّم)" },
            ]}
          />
        </FieldRow>
        <Text className="text-xs text-muted leading-5">يمكن التبديل بينهما لاحقًا من الإعدادات.</Text>
      </Card>
      {p.uiMode === "classic" ? (
        <>
          <View className="h-3" />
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
        </>
      ) : null}
      <View className="h-3" />
      <Button label="التالي" icon="arrow-back" onPress={p.onNext} />
      <LaterButton step={p.step} />
      <View className="h-2" />
      <Button label="رجوع" variant="ghost" onPress={p.onBack} />
    </Screen>
  );
}
