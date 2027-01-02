import { BAlert, BChip, BChipRow, BLabel } from "@/components/bento/kit";
import { View } from "react-native";
import { DateField, TimeField } from "@/components/ui/pickers";
import { DURATIONS } from "@/constants/clinic";
import { fmtTime } from "@/lib/common/dates";

type Props = {
  existing: boolean;
  tried: boolean;
  date: string | undefined;
  setDate: (v: string) => void;
  startTime: string | undefined;
  setStartTime: (v: string) => void;
  endTime: string | undefined;
  duration: number;
  setDuration: (m: number) => void;
};

export function WhenSection({ existing, tried, date, setDate, startTime, setStartTime, endTime, duration, setDuration }: Props) {
  return (
      <View style={{ marginTop: 12, gap: 8 }}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <DateField label={existing ? "التاريخ" : "اليوم"} value={date} onChange={(v) => v && setDate(v)} placeholder="اختر اليوم" />
          </View>
          <View style={{ flex: 1 }}>
            <TimeField label="الوقت" value={startTime} onChange={setStartTime} />
          </View>
        </View>
        {tried && (!date || !startTime) ? <BAlert tone="bad" text="حدّد اليوم والوقت" /> : null}
        <View>
          <BLabel>{endTime ? `المدة (ينتهي ${fmtTime(endTime)})` : "المدة"}</BLabel>
          <BChipRow>
            {DURATIONS.map((d) => (
              <BChip key={d} label={`${d} د`} selected={duration === d} onPress={() => setDuration(d)} />
            ))}
          </BChipRow>
        </View>
      </View>
    );
}
