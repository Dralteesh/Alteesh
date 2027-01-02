import { useState } from "react";
import { View } from "react-native";
import { Chip } from "@/components/ui/Chip";
import { FieldRow } from "@/components/ui/Field";
import { Text } from "@/components/ui/Text";
import { DISEASES, MEDS, hasItem, toggleItem, type MedGroup } from "@/lib/patients/medHistory";
import type { AlertFlag } from "@/types";

type Props = { text: string; onText: (t: string) => void; flags: AlertFlag[]; onFlags: (f: AlertFlag[]) => void };

/** أمراض وأدوية المريض بالنقر بدل الكتابة؛ تُضاف لنص «التنبيهات الطبية» وتفعّل التصنيف المناسب */
export function MedHistoryPicker({ text, onText, flags, onFlags }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (item: Parameters<typeof toggleItem>[2]) => {
    const r = toggleItem(text, flags, item);
    onText(r.text);
    onFlags(r.flags);
  };
  const group = (g: MedGroup) => (
    <FieldRow key={g.title} label={g.title}>
      <View className="flex-row flex-wrap gap-2">
        {g.items.map((i) => (
          <Chip key={i.text} label={i.text} selected={hasItem(text, i)} onPress={() => toggle(i)} />
        ))}
      </View>
    </FieldRow>
  );
  return (
    <View>
      {group(DISEASES)}
      <FieldRow label="أدوية يتناولها المريض (اضغط ما ينطبق)">
        <View className="flex-row flex-wrap gap-2 mb-1">
          {MEDS.map((g) => (
            <Chip key={g.title} label={g.title} selected={open === g.title} onPress={() => setOpen(open === g.title ? null : g.title)} />
          ))}
        </View>
      </FieldRow>
      {MEDS.filter((g) => g.title === open).map(group)}
      <Text className="text-xs text-muted mb-3">دواء غير موجود؟ اكتبه في خانة «تنبيهات طبية» أعلاه.</Text>
    </View>
  );
}
