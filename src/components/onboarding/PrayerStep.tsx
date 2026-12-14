import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip, Segmented } from "@/components/ui/Chip";
import { FieldRow } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { PRAYER_METHODS } from "@/lib/prayer";
import type { PrayerMethodKey } from "@/types";
import { Dots } from "./Dots";
import { LaterButton } from "./OnboardingContext";
import type { Step } from "./constants";

type Props = {
  step: Step;
  busy: boolean;
  placeName: string | null;
  onLocate: () => void;
  method: PrayerMethodKey;
  setMethod: (v: PrayerMethodKey) => void;
  madhab: "shafi" | "hanafi";
  setMadhab: (v: "shafi" | "hanafi") => void;
  notifOk: boolean | null;
  onAskNotifications: () => void;
  onNext: () => void;
  onBack: () => void;
};

export function PrayerStep(p: Props) {
  return (
    <Screen title="الموقع والصلاة" subtitle="مواقيت الصلاة والقبلة والطقس">
      <Dots step={p.step} />
      <Card>
        <Text w="semi" className="mb-1">
          الموقع
        </Text>
        <Text className="text-xs text-muted mb-3 leading-5">
          لضبط المواقيت والقبلة والطقس على مدينتك. إن تخطّيته يُستعمل موقع افتراضي ويمكن تغييره من إعدادات الصلاة.
        </Text>
        <Button
          label={p.placeName ? `الموقع: ${p.placeName} — تحديث` : "تحديد موقعي تلقائيًا"}
          icon="location"
          variant={p.placeName ? "soft" : "solid"}
          disabled={p.busy}
          onPress={p.onLocate}
        />
      </Card>
      <View className="h-3" />
      <Card>
        <FieldRow label="طريقة حساب المواقيت">
          <View className="flex-row flex-wrap gap-2">
            {(Object.keys(PRAYER_METHODS) as PrayerMethodKey[]).map((k) => (
              <Chip key={k} label={PRAYER_METHODS[k].label} selected={p.method === k} onPress={() => p.setMethod(k)} />
            ))}
          </View>
        </FieldRow>
        <FieldRow label="المذهب (وقت العصر)">
          <Segmented
            value={p.madhab}
            onChange={p.setMadhab}
            options={[
              { value: "shafi", label: "جمهور (ظل مثل)" },
              { value: "hanafi", label: "حنفي (ظلان)" },
            ]}
          />
        </FieldRow>
      </Card>
      <View className="h-3" />
      <Card>
        <Text w="semi" className="mb-1">
          الإشعارات
        </Text>
        <Text className="text-xs text-muted mb-3 leading-5">لتذكير المواعيد والصلاة والمنبّهات.</Text>
        <Button
          label={p.notifOk ? "الإشعارات مفعّلة" : p.notifOk === false ? "مرفوضة — فعّلها من إعدادات الهاتف" : "السماح بالإشعارات"}
          icon={p.notifOk ? "checkmark-circle" : "notifications"}
          variant={p.notifOk ? "soft" : "outline"}
          onPress={p.onAskNotifications}
        />
      </Card>
      <View className="h-3" />
      <Button label="التالي" icon="arrow-back" disabled={p.busy} onPress={p.onNext} />
      <LaterButton step={p.step} />
      <View className="h-2" />
      <Button label="رجوع" variant="ghost" onPress={p.onBack} />
    </Screen>
  );
}
