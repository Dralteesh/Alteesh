import { useClinicBento } from "@/hooks/useBento";
import { BChip, BChipRow, BLabel } from "@/components/bento/kit";
import { View } from "react-native";
import { Chip } from "@/components/ui/Chip";
import { Section } from "@/components/ui/Section";
import { DictateField } from "@/components/DictateField";
import { FieldRow } from "@/components/ui/Field";
import { STATUS_META } from "@/constants/clinic";
import { type AppointmentStatus } from "@/types";

export function NotesSection({ existing, notes, setNotes, status, setStatus }: { existing: boolean; notes: string; setNotes: (v: string) => void; status: AppointmentStatus; setStatus: (s: AppointmentStatus) => void }) {
  const bento = useClinicBento();
  if (bento) {
    return (
      <View style={{ marginTop: 12, gap: 8 }}>
        <DictateField label="ملاحظات" value={notes} onChangeText={setNotes} multiline />
        {existing ? (
          <View>
            <BLabel>الحالة</BLabel>
            <BChipRow>
              {(Object.keys(STATUS_META) as AppointmentStatus[]).map((s) => (
                <BChip key={s} label={STATUS_META[s].label} selected={status === s} onPress={() => setStatus(s)} />
              ))}
            </BChipRow>
          </View>
        ) : null}
      </View>
    );
  }
  return (
    <Section title={existing ? "ملاحظات والحالة" : "ملاحظات"} badge={notes.trim().slice(0, 24) || "لا ملاحظات"} defaultOpen={!!existing || !!notes.trim()}>
      <DictateField label="ملاحظات" value={notes} onChangeText={setNotes} multiline />
      {existing ? (
        <FieldRow label="الحالة">
          <View className="flex-row flex-wrap gap-2">
            {(Object.keys(STATUS_META) as AppointmentStatus[]).map((s) => (
              <Chip key={s} label={STATUS_META[s].label} selected={status === s} color={STATUS_META[s].hex} onPress={() => setStatus(s)} />
            ))}
          </View>
        </FieldRow>
      ) : null}
    </Section>
  );
}
