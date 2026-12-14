import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip, Segmented } from "@/components/ui/Chip";
import { Field, FieldRow } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Dots } from "./Dots";
import { LaterButton } from "./OnboardingContext";
import { CURRENCIES, DAYS, FROM_OPTS, TO_OPTS, type Step } from "./constants";

type Props = {
  step: Step;
  workDays: number[];
  onToggleDay: (d: number) => void;
  workFrom: string;
  setWorkFrom: (v: string) => void;
  workTo: string;
  setWorkTo: (v: string) => void;
  currency: string;
  setCurrency: (v: string) => void;
  usd: string;
  setUsd: (v: string) => void;
  docLang: "ar" | "both";
  setDocLang: (v: "ar" | "both") => void;
  onNext: () => void;
  onBack: () => void;
};

export function WorkStep(p: Props) {
  return (
    <Screen title="الدوام والمالية" subtitle="تُحجز المواعيد التلقائية ضمن دوامك فقط">
      <Dots step={p.step} />
      <Card>
        <FieldRow label="أيام الدوام (غير المحدّدة عطلة)">
          <View className="flex-row flex-wrap gap-2">
            {DAYS.map((x) => (
              <Chip key={x.d} label={x.label} selected={p.workDays.includes(x.d)} onPress={() => p.onToggleDay(x.d)} />
            ))}
          </View>
        </FieldRow>
        <FieldRow label="بداية الدوام">
          <View className="flex-row flex-wrap gap-2">
            {FROM_OPTS.map((t) => (
              <Chip key={t} label={t} selected={p.workFrom === t} onPress={() => p.setWorkFrom(t)} />
            ))}
          </View>
        </FieldRow>
        <FieldRow label="نهاية الدوام">
          <View className="flex-row flex-wrap gap-2">
            {TO_OPTS.map((t) => (
              <Chip key={t} label={t} selected={p.workTo === t} onPress={() => p.setWorkTo(t)} />
            ))}
          </View>
        </FieldRow>
      </Card>
      <View className="h-3" />
      <Card>
        <FieldRow label="عملة العيادة">
          <View className="flex-row flex-wrap gap-2">
            {CURRENCIES.map((c) => (
              <Chip key={c} label={c} selected={p.currency === c} onPress={() => p.setCurrency(c)} />
            ))}
          </View>
        </FieldRow>
        <Field label="أو اكتب رمز عملتك" value={p.currency} onChangeText={p.setCurrency} placeholder="ل.س" />
        {p.currency.trim() !== "$" ? (
          <Field
            label="سعر الدولار بعملتك (اختياري)"
            value={p.usd}
            onChangeText={p.setUsd}
            keyboardType="decimal-pad"
            placeholder="مثال: 15000"
            hint="لتسعير الإجراءات والدفع بالدولار. يمكن تركه فارغًا."
          />
        ) : null}
        <FieldRow label="لغة المستندات">
          <Segmented
            value={p.docLang}
            onChange={p.setDocLang}
            options={[
              { value: "ar", label: "عربي فقط" },
              { value: "both", label: "عربي + English" },
            ]}
          />
        </FieldRow>
      </Card>
      <View className="h-3" />
      <Button label="التالي" icon="arrow-back" onPress={p.onNext} />
      <LaterButton step={p.step} />
      <View className="h-2" />
      <Button label="رجوع" variant="ghost" onPress={p.onBack} />
    </Screen>
  );
}
