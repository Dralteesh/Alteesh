import { Clr } from "@/design/ui";
import { addToPhoneCalendar } from "@/lib/nativeExtras";
import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/ui/Text";
import type { Patient } from "@/types";
import { BBtn } from "@/components/bento/kit";
import { B } from "@/design/bento";
import { useClinicBento } from "@/hooks/useBento";

type Props = {
  existing: boolean;
  patient: Patient | undefined;
  patientId: string | undefined;
  date: string | undefined;
  startTime: string | undefined;
  procedure: string;
  duration: number;
  notes: string;
  onSave: () => void;
  onWait: () => void;
  onDelete: () => void;
};

/** شريط الحفظ السفلي */
export function SaveBar({ existing, patient, patientId, date, startTime, procedure, duration, notes, onSave, onWait, onDelete }: Props) {
  const insets = useSafeAreaInsets();
  const bento = useClinicBento();
  const toCalendar = () => {
    if (patient && date && startTime) addToPhoneCalendar({ title: `${patient.name} — ${procedure}`, date, startTime, durationMin: duration, notes: notes.trim() || undefined });
  };
  if (bento) {
    const missing = [!patientId ? "المريض" : null, !date || !startTime ? "اليوم والوقت" : null].filter(Boolean).join("، ");
    return (
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: B.page, borderTopWidth: 1, borderTopColor: B.line2, paddingHorizontal: 16, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 10), gap: 6 }}>
        {!existing && missing ? <Text numberOfLines={1} style={{ fontSize: 12, color: B.muted }}>{`ينقص: ${missing}`}</Text> : null}
        <View style={{ flexDirection: "row", gap: 6 }}>
          <BBtn label="حفظ الموعد" icon="checkmark" big onPress={onSave} />
          {!existing ? <BBtn label="للانتظار" variant="soft" flex={false} big onPress={onWait} /> : null}
          {patient && date && startTime ? <BBtn label="للتقويم" variant="soft" flex={false} big onPress={toCalendar} /> : null}
          {existing ? <BBtn label="حذف" variant="bad" flex={false} big onPress={onDelete} /> : null}
        </View>
      </View>
    );
  }
  return (
    <View
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: Clr.surface,
        borderTopWidth: 1,
        borderTopColor: Clr.line,
        paddingHorizontal: 16,
        paddingTop: 10,
        paddingBottom: Math.max(insets.bottom, 10),
      }}
    >
      {!existing && (!patientId || !date || !startTime) ? (
        <Text className="text-xs text-muted mb-2" numberOfLines={1}>
          {`ينقص: ${[!patientId ? "المريض" : null, !date || !startTime ? "اليوم والوقت" : null].filter(Boolean).join("، ")}`}
        </Text>
      ) : null}
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Button label="حفظ الموعد" icon="checkmark" type="private" onPress={onSave} />
        </View>
        {!existing ? <Button label="للانتظار" icon="hourglass-outline" variant="soft" onPress={onWait} /> : null}
        {patient && date && startTime ? (
          <Button
            label="للتقويم"
            icon="calendar-outline"
            variant="soft"
            onPress={() => addToPhoneCalendar({ title: `${patient.name} — ${procedure}`, date, startTime, durationMin: duration, notes: notes.trim() || undefined })}
          />
        ) : null}
        {existing ? <Button label="حذف" variant="danger" icon="trash-outline" onPress={onDelete} /> : null}
      </View>
    </View>
  );
}
