import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { Dots } from "./Dots";
import type { Step } from "./constants";

type Props = {
  step: Step;
  doctorName: string;
  setDoctorName: (v: string) => void;
  onNext: () => void;
};

export function MeStep({ step, doctorName, setDoctorName, onNext }: Props) {
  return (
    <Screen title="اسمك" subtitle="يظهر في الوصفات والمستندات التي تصدرها">
      <Dots step={step} />
      <Card>
        <Field label="اسم الطبيب" value={doctorName} onChangeText={setDoctorName} placeholder="د. ..." />
        <Text className="text-xs text-muted leading-5">اسمك شخصي. بيانات العيادة (الاسم والشعار والهاتف والعنوان) أخذتها من مالك العيادة.</Text>
      </Card>
      <View className="h-3" />
      <Button label="التالي" icon="arrow-back" onPress={onNext} />
    </Screen>
  );
}
