import { BChip, BChipRow, BLabel } from "@/components/bento/kit";
import { View } from "react-native";
import { DictateField } from "@/components/DictateField";
import { STATUS_META } from "@/constants/clinic";
import { type AppointmentStatus } from "@/types";

export function NotesSection({ existing, notes, setNotes, status, setStatus }: { existing: boolean; notes: string; setNotes: (v: string) => void; status: AppointmentStatus; setStatus: (s: AppointmentStatus) => void }) {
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
