import { BChip, BChipRow, BLabel } from "@/components/bento/kit";
import { View } from "react-native";
import { DictateField } from "@/components/ui/DictateField";
import { STATUS_META } from "@/constants/clinic";
import { type AppointmentStatus } from "@/types";

/** حالة الموعد (عند التعديل فقط): ظاهرة دائمًا، لا تُطوى */
export function StatusSection({ status, setStatus }: { status: AppointmentStatus; setStatus: (s: AppointmentStatus) => void }) {
  return (
    <View style={{ marginTop: 12 }}>
      <BLabel>الحالة</BLabel>
      <BChipRow>
        {(Object.keys(STATUS_META) as AppointmentStatus[]).map((s) => (
          <BChip key={s} label={STATUS_META[s].label} selected={status === s} onPress={() => setStatus(s)} />
        ))}
      </BChipRow>
    </View>
  );
}

export function NotesSection({ notes, setNotes }: { notes: string; setNotes: (v: string) => void }) {
  return (
      <View style={{ marginTop: 12, gap: 8 }}>
        <DictateField label="ملاحظات" value={notes} onChangeText={setNotes} multiline />
      </View>
    );
}
