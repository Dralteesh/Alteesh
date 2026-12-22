import { BAlert, BChip, BChipRow, BLabel } from "@/components/bento/kit";
import { View } from "react-native";
import { DateField, TimeField } from "@/components/pickers";
import { DURATIONS } from "@/constants/clinic";
import { fmtTime } from "@/lib/dates";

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
        <DateField label={existing ? "التاريخ" : "التاريخ (يلزم عند التثبيت)"} value={date} onChange={(v) => v && setDate(v)} placeholder="اختر التاريخ" />
        <TimeField label={endTime ? `الوقت (ينتهي ${fmtTime(endTime)})` : "الوقت (يلزم عند التثبيت)"} value={startTime} onChange={setStartTime} />
        {tried && (!date || !startTime) ? <BAlert tone="bad" text="حدّد اليوم والوقت" /> : null}
        <View>
          <BLabel>المدة بالدقائق</BLabel>
          <BChipRow>
            {DURATIONS.map((d) => (
              <BChip key={d} label={`${d} د`} selected={duration === d} onPress={() => setDuration(d)} />
            ))}
          </BChipRow>
        </View>
      </View>
    );
}
