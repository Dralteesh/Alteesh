import { useMemo, useState } from "react";
import { ReportsTabs } from "@/components/clinic/reports/ReportsTabs";
import { View } from "react-native";
import { BBar, BChip, BChipRow, BGrid, BInput, BListCard, BListRow, BScreen, BSub, BTile, BTileHead, BBig } from "@/components/bento/kit";
import { Text } from "@/components/ui/Text";
import { B } from "@/design/bento";
import { useTheme } from "@/hooks/ui/useTheme";
import { fmtMoney, toWesternDigits } from "@/lib/common/format";
import { ageBuckets, genderCounts, noShowRate, splitIncome, topProcedures, topTeeth, weekdayCounts } from "@/lib/money/insights";
import { periodRange, type Period } from "@/lib/money/reports";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";

const DAYS = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
const PERIODS: { value: Period | "all"; label: string }[] = [
  { value: "week", label: "أسبوع" },
  { value: "month", label: "شهر" },
  { value: "year", label: "سنة" },
  { value: "all", label: "الكل" },
];

/** سطر نصي صغير حين لا بيانات في القسم */
function EmptyLine({ text }: { text: string }) {
  return <Text style={{ fontSize: 14, color: B.muted, textAlign: "center", paddingVertical: 16 }}>{text}</Text>;
}

/** إحصاءات العيادة بشكل bento: العلاجات والأسنان والأيام والأعمار والجنس وعدم الحضور وتقسيم الدخل (بيانات ودوال الكلاسيكي نفسها) */
export function InsightsBento() {
  useTheme();
  const [period, setPeriod] = useState<Period | "all">("month");
  const patients = useClinic((s) => s.patients);
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);
  const appointments = useClinic((s) => s.appointments);
  const currency = useSettings((s) => s.currency);
  const split = useSettings((s) => s.incomeSplit);
  const update = useSettings((s) => s.update);
  const r = period === "all" ? null : periodRange(period);

  const procs = useMemo(() => topProcedures(sessions, r), [sessions, period]); // eslint-disable-line react-hooks/exhaustive-deps
  const teeth = useMemo(() => topTeeth(sessions, r), [sessions, period]); // eslint-disable-line react-hooks/exhaustive-deps
  const days = useMemo(() => weekdayCounts(appointments, r), [appointments, period]); // eslint-disable-line react-hooks/exhaustive-deps
  const ns = useMemo(() => noShowRate(appointments, r), [appointments, period]); // eslint-disable-line react-hooks/exhaustive-deps
  const ages = useMemo(() => ageBuckets(patients), [patients]);
  const g = useMemo(() => genderCounts(patients), [patients]);
  const collected = useMemo(
    () => payments.filter((p) => !r || (p.date >= r.from && p.date <= r.to)).reduce((a, p) => a + p.amount, 0),
    [payments, period], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const parts = splitIncome(collected, split.doctorPct, split.materialsPct);
  const num = (s: string) => Math.max(0, Math.min(100, Number(toWesternDigits(s)) || 0));

  const decided = ns.done + ns.missed;
  const pct = Math.round(ns.rate * 100);
  const procMax = Math.max(1, ...procs.map((p) => p.n));
  const teethMax = Math.max(1, ...teeth.map((t) => t.n));
  const daysMax = Math.max(1, ...days);
  const agesMax = Math.max(1, ...ages.map((a) => a.n));

  return (
    <BScreen
      title="إحصاءات"
      subtitle="العلاجات والمرضى"
      back
      stats={[
        { label: "المقبوض", value: fmtMoney(collected, currency) },
        { label: "عدم الحضور", value: decided > 0 ? `${pct}٪` : "—" },
      ]}
    >
      <ReportsTabs active="insights" />
      <BChipRow>
        {PERIODS.map((p) => (
          <BChip key={p.value} label={p.label} selected={period === p.value} onPress={() => setPeriod(p.value)} />
        ))}
      </BChipRow>

      <BGrid>
        <BTile tone={ns.rate > 0.2 ? "bad" : "good"} span={3}>
          <BTileHead label="الحضور" icon="calendar-clock" tone={ns.rate > 0.2 ? "bad" : "good"} />
          <BBig size={22} tone={ns.rate > 0.2 ? "bad" : "good"}>
            {pct}% عدم حضور
          </BBig>
          <BSub tone={ns.rate > 0.2 ? "bad" : "good"} size={12}>
            {ns.missed} لم يحضروا من {decided} موعد محسوم
          </BSub>
        </BTile>
        <BTile tone="beige" span={3}>
          <BTileHead label="الجنس" icon="people" tone="beige" />
          <BBig size={18} tone="beige">
            ذكور {g.male} • إناث {g.female}
          </BBig>
          {g.unknown ? (
            <BSub tone="beige" size={12}>
              غير مسجّل {g.unknown}
            </BSub>
          ) : null}
        </BTile>
      </BGrid>

      <BListCard title="العلاجات الأكثر تنفيذًا">
        {procs.length === 0 ? (
          <EmptyLine text="لا بيانات في هذه الفترة." />
        ) : (
          procs.map((p, i) => (
            <BListRow key={p.key} title={p.key} sub={`${p.n} مرة`} value={fmtMoney(p.sum, currency)} last={i === procs.length - 1} />
          ))
        )}
      </BListCard>

      <BListCard title="الأسنان الأكثر معالجة">
        {teeth.length === 0 ? (
          <EmptyLine text="لا بيانات في هذه الفترة." />
        ) : (
          <View style={{ paddingVertical: 6, gap: 4 }}>
            {teeth.map((t) => (
              <BBar key={t.key} label={`سن ${t.key}`} value={t.n} max={teethMax} valueLabel={String(t.n)} />
            ))}
          </View>
        )}
      </BListCard>

      <BListCard title="المواعيد حسب اليوم">
        {days.every((n) => n === 0) ? (
          <EmptyLine text="لا بيانات في هذه الفترة." />
        ) : (
          <View style={{ paddingVertical: 6, gap: 4 }}>
            {days.map((n, i) => (
              <BBar key={DAYS[i]} label={DAYS[i]} value={n} max={daysMax} tone="accent" valueLabel={String(n)} />
            ))}
          </View>
        )}
      </BListCard>

      <BListCard title="أعمار المرضى">
        {ages.length === 0 ? (
          <EmptyLine text="لا بيانات." />
        ) : (
          <View style={{ paddingVertical: 6, gap: 4 }}>
            {ages.map((a) => (
              <BBar key={a.label} label={a.label} value={a.n} max={agesMax} valueLabel={String(a.n)} />
            ))}
          </View>
        )}
      </BListCard>

      <BTile tone="light">
        <BTileHead label="تقسيم الدخل" icon="pie" />
        <BSub numberOfLines={3} size={12}>
          يُطبَّق على المقبوض في الفترة المختارة ({fmtMoney(collected, currency)}). الباقي بعد الحصتين للعيادة.
        </BSub>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <BInput
            style={{ flex: 1 }}
            label="نسبة الطبيب %"
            value={String(split.doctorPct || "")}
            onChangeText={(v) => update({ incomeSplit: { ...split, doctorPct: num(v) } })}
            keyboardType="number-pad"
            placeholder="0"
          />
          <BInput
            style={{ flex: 1 }}
            label="نسبة المواد %"
            value={String(split.materialsPct || "")}
            onChangeText={(v) => update({ incomeSplit: { ...split, materialsPct: num(v) } })}
            keyboardType="number-pad"
            placeholder="0"
          />
        </View>
        {split.doctorPct + split.materialsPct > 0 ? (
          <View style={{ marginTop: 4 }}>
            <BListRow title="الطبيب" value={fmtMoney(parts.doctor, currency)} />
            <BListRow title="المواد" value={fmtMoney(parts.materials, currency)} />
            <BListRow title="العيادة" value={fmtMoney(parts.clinic, currency)} last />
          </View>
        ) : null}
      </BTile>
    </BScreen>
  );
}
