import { View } from "react-native";
import { Clr } from "@/design/ui";
import { Logo } from "@/components/app/Logo";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { Dots } from "./Dots";
import type { Step } from "./constants";

type Props = {
  step: Step;
  clinicName: string;
  setClinicName: (v: string) => void;
  clinicLogo: string;
  setClinicLogo: (v: string) => void;
  doctorName: string;
  setDoctorName: (v: string) => void;
  specialty: string;
  setSpecialty: (v: string) => void;
  phone: string;
  setPhone: (v: string) => void;
  address: string;
  setAddress: (v: string) => void;
  onChoosePhoto: () => void;
  onNext: () => void;
  onBack: () => void;
};

export function ClinicStep(p: Props) {
  return (
    <Screen title="عيادتك" subtitle="يظهر هذا في التطبيق والمستندات ورسائل المرضى">
      <Dots step={p.step} />
      <Card>
        <View className="flex-row items-center gap-3 mb-4">
          <Logo uri={p.clinicLogo} size={76} icon="storefront" bg={Clr.good} />
          <View className="flex-1">
            <Text w="semi">شعار العيادة</Text>
            <Text className="text-xs text-muted mb-2">اختياري — يمكن تغييره لاحقًا</Text>
            <View className="flex-row gap-2">
              <View className="flex-1">
                <Button label={p.clinicLogo ? "تغيير" : "اختيار صورة"} icon="image" variant="soft" small onPress={p.onChoosePhoto} />
              </View>
              {p.clinicLogo ? (
                <View className="flex-1">
                  <Button label="إزالة" icon="trash-outline" variant="ghost" small onPress={() => p.setClinicLogo("")} />
                </View>
              ) : null}
            </View>
          </View>
        </View>
        <Field label="اسم العيادة *" value={p.clinicName} onChangeText={p.setClinicName} placeholder="عيادة د. ..." />
        <Field label="اسم الطبيب" value={p.doctorName} onChangeText={p.setDoctorName} placeholder="د. ..." />
        <Field label="الاختصاص" value={p.specialty} onChangeText={p.setSpecialty} placeholder="طبيب أسنان — جراحة الفم والفكين" />
        <Field label="هاتف العيادة" value={p.phone} onChangeText={p.setPhone} keyboardType="phone-pad" placeholder="+963 ..." />
        <Field label="العنوان" value={p.address} onChangeText={p.setAddress} placeholder="المدينة - الشارع - بجانب ..." />
        <Text className="text-xs text-muted leading-5">الهاتف والعنوان والاختصاص تظهر في ترويسة الوصفات والفواتير (اتركها فارغة لإخفائها).</Text>
      </Card>
      <View className="h-3" />
      <Button label="التالي" icon="arrow-back" onPress={p.onNext} />
      <View className="h-2" />
      <Button label="رجوع" variant="ghost" onPress={p.onBack} />
    </Screen>
  );
}
