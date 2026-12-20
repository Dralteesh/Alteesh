import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Card } from "@/components/ui/Card";
import { Segmented } from "@/components/ui/Chip";
import { SectionHeader } from "@/components/ui/EmptyState";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { useTheme } from "@/hooks/useTheme";
import { fmtUsd } from "@/lib/currency";
import { fmtMoney } from "@/lib/format";
import { buildReport, periodRange, topDebtors, type Period } from "@/lib/reports";
import { currencySummary, filterByDoctor, planStatusReport } from "@/lib/reportBreakdown";
import type { DoctorFilter } from "@/lib/doctors";
import { DoctorFilterRow } from "@/components/clinic/DoctorFilterRow";
import { CurrencyCards, PlanStatusCard } from "@/components/clinic/reports/ReportExtras";
import { useClinic } from "@/store/useClinic";
import { useSettings } from "@/store/useSettings";
import { useRole, withAccess } from "@/hooks/useRole";
import { useClinicBento } from "@/hooks/useBento";
import { ReportsBento } from "@/components/bento/screens/ReportsBento";

const PERIODS: { value: Period; label: string }[] = [
  { value: "today", label: "اليوم" },
  { value: "week", label: "الأسبوع" },
  { value: "month", label: "الشهر" },
  { value: "year", label: "السنة" },
];

function Stat({ label, value, bg, fg }: { label: string; value: string; bg: string; fg: string }) {
  return (
    <View className="flex-1 rounded-2xl p-3" style={{ backgroundColor: bg }}>
      <Text className="text-xs" style={{ color: fg }}>
        {label}
      </Text>
      <Text w="bold" style={{ color: fg }}>
        {value}
      </Text>
    </View>
  );
}

/** تقارير العيادة: مقبوضات، مستحقات، إجراءات، حضور، وأكبر الذمم */
function ReportsClassic() {
  useTheme();
  const router = useRouter();
  const seesProfit = useRole().can("@analytics");
  const currency = useSettings((s) => s.currency);
  const allPatients = useClinic((s) => s.patients);
  const allSessions = useClinic((s) => s.sessions);
  const allPayments = useClinic((s) => s.payments);
  const allAppointments = useClinic((s) => s.appointments);
  const allExpenses = useClinic((s) => s.expenses);
  const allPlans = useClinic((s) => s.plans);
  const [period, setPeriod] = useState<Period>("month");
  const [doctor, setDoctor] = useState<DoctorFilter>("all");
  // فلتر الطبيب: كل الأرقام أدناه تخص مرضاه فقط (المصاريف العامة تُستبعد)
  const { patients, sessions, payments, appointments, expenses, plans } = useMemo(
    () => filterByDoctor({ patients: allPatients, sessions: allSessions, payments: allPayments, appointments: allAppointments, expenses: allExpenses, plans: allPlans }, doctor),
    [allPatients, allSessions, allPayments, allAppointments, allExpenses, allPlans, doctor],
  );

  const report = useMemo(
    () => buildReport(period, { sessions, payments, appointments, patients, expenses }),
    [period, sessions, payments, appointments, patients, expenses],
  );
  const debtors = useMemo(() => topDebtors(patients, sessions, payments), [patients, sessions, payments]);
  const totalDebt = useMemo(() => topDebtors(patients, sessions, payments, 100000).reduce((a, d) => a + d.balance, 0), [patients, sessions, payments]);
  const range = periodRange(period);
  const byCurrency = useMemo(() => currencySummary({ payments, sessions, expenses }, range), [payments, sessions, expenses, range.from, range.to]);
  const planRows = useMemo(() => planStatusReport(plans), [plans]);

  const max = Math.max(1, ...report.series.map((s) => s.value));
  const green = TYPE_META.private.hex;
  const a = report.appointments;
  const apptTotal = a.done + a.no_show + a.cancelled + a.other;
  const procSum = Math.max(1, report.byProcedure.reduce((x, p) => x + p.total, 0));

  return (
    <Screen title="التقارير" subtitle={`${range.from} → ${range.to}`} back>
      <DoctorFilterRow value={doctor} onChange={setDoctor} />
      <Segmented value={period} onChange={setPeriod} options={PERIODS} />
      {doctor !== "all" ? <Text className="text-xs text-muted mt-1.5 mx-1">الأرقام لمرضى هذا الاختيار فقط؛ المصاريف العامة (غير المنسوبة لخطة) غير محسوبة.</Text> : null}

      <View className="flex-row gap-2.5 mt-4">
        <Stat label="المقبوض" value={fmtMoney(report.collected, currency)} bg={TYPE_META.private.soft} fg={TYPE_META.private.inkHex} />
        <Stat label="المستحق (جلسات)" value={fmtMoney(report.charged, currency)} bg={TYPE_META.hospital.soft} fg={TYPE_META.hospital.inkHex} />
      </View>
      {report.collectedUsd > 0 ? (
        <Text className="text-xs text-muted mt-1.5 mx-1">منه بالدولار: {fmtUsd(report.collectedUsd)}</Text>
      ) : null}
      {report.pending !== 0 ? <Text className="text-xs text-muted mt-1.5 mx-1">معلّقة (لم تُستلم بعد، غير داخلة في المقبوض): {fmtMoney(report.pending, currency)}</Text> : null}
      {seesProfit ? (
      <View className="flex-row gap-2.5 mt-2.5">
        <Stat label="المصاريف" value={fmtMoney(report.expenses, currency)} bg={Clr.warnBg} fg={Clr.warnInk} />
        <Stat
          label="الصافي (مقبوض - مصاريف)"
          value={fmtMoney(report.net, currency)}
          bg={report.net >= 0 ? Clr.goodBg : Clr.badBg}
          fg={report.net >= 0 ? Clr.good : Clr.bad}
        />
      </View>
      ) : null}
      <View className="flex-row gap-2.5 mt-2.5">
        <Stat label="الجلسات" value={String(report.sessionsCount)} bg={Clr.bgSoft} fg={Clr.ink} />
        <Stat label="مرضى جدد" value={String(report.newPatients)} bg={Clr.bgSoft} fg={Clr.ink} />
        <Stat label="ذمم كل المرضى" value={fmtMoney(totalDebt, currency)} bg={Clr.badBg} fg={Clr.bad} />
      </View>

      <CurrencyCards rows={byCurrency} currency={currency} seesProfit={seesProfit} />
      <PlanStatusCard rows={planRows} currency={currency} />

      <SectionHeader title={period === "year" ? "المقبوض لكل شهر" : "المقبوض لكل يوم"} />
      <Card>
        {report.collected === 0 ? (
          <Text className="text-sm text-muted text-center py-6">لا دفعات في هذه الفترة</Text>
        ) : (
          <View className="flex-row items-end justify-between" style={{ height: 120 }}>
            {report.series.map((s, i) => (
              <View key={i} className="items-center" style={{ flex: 1 }}>
                <View
                  style={{
                    width: report.series.length > 16 ? 5 : 14,
                    height: Math.max(s.value > 0 ? 4 : 1, (s.value / max) * 100),
                    borderRadius: 4,
                    backgroundColor: s.value > 0 ? green : Clr.line3,
                  }}
                />
                {report.series.length <= 16 ? (
                  <Text className="text-[10px] text-muted mt-1">{s.label}</Text>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </Card>

      <SectionHeader title="حسب الإجراء" />
      <Card>
        {report.byProcedure.length === 0 ? (
          <Text className="text-sm text-muted text-center py-4">لا جلسات في هذه الفترة</Text>
        ) : (
          report.byProcedure.map((p) => (
            <View key={p.name} className="mb-2.5">
              <View className="flex-row justify-between">
                <Text w="semi" className="text-sm">
                  {p.name} <Text className="text-xs text-muted">({p.count}) • متوسط {fmtMoney(p.total / Math.max(1, p.count), currency)} • {Math.round((p.total / procSum) * 100)}٪</Text>
                </Text>
                <Text className="text-sm" style={{ fontVariant: ["tabular-nums"] }}>
                  {fmtMoney(p.total, currency)}
                </Text>
              </View>
              <View className="h-1.5 rounded-full bg-slate-100 mt-1 overflow-hidden">
                <View
                  style={{
                    width: `${Math.max(3, (p.total / Math.max(1, report.byProcedure[0].total)) * 100)}%`,
                    height: 6,
                    backgroundColor: TYPE_META.hospital.hex,
                  }}
                />
              </View>
            </View>
          ))
        )}
      </Card>

      <SectionHeader title="المواعيد" />
      <Card>
        {apptTotal === 0 ? (
          <Text className="text-sm text-muted text-center py-4">لا مواعيد في هذه الفترة</Text>
        ) : (
          <View className="flex-row justify-between">
            {[
              { l: "تمت", v: a.done },
              { l: "لم يحضر", v: a.no_show },
              { l: "ملغاة", v: a.cancelled },
              { l: "أخرى", v: a.other },
            ].map((x) => (
              <View key={x.l} className="items-center flex-1">
                <Text w="bold" className="text-xl">
                  {x.v}
                </Text>
                <Text className="text-xs text-muted">{x.l}</Text>
              </View>
            ))}
          </View>
        )}
        {apptTotal > 0 && a.no_show > 0 ? (
          <Text className="text-xs text-muted mt-2 text-center">
            نسبة عدم الحضور {Math.round((a.no_show / apptTotal) * 100)}٪
          </Text>
        ) : null}
      </Card>

      <SectionHeader title="أكبر الذمم" />
      <Card>
        {debtors.length === 0 ? (
          <Text className="text-sm text-muted text-center py-4">لا ذمم مستحقة 🎉</Text>
        ) : (
          debtors.map((d) => (
            <Pressable
              key={d.patient.id}
              onPress={() => router.push({ pathname: "/clinic/patient/[id]", params: { id: d.patient.id } })}
              className="flex-row justify-between py-2 border-b border-line"
            >
              <Text w="semi">{d.patient.name}</Text>
              <Text w="bold" className="text-base" style={{ color: Clr.bad, minWidth: 96, textAlign: "right", fontVariant: ["tabular-nums"] }}>
                {fmtMoney(d.balance, currency)}
              </Text>
            </Pressable>
          ))
        )}
      </Card>
    </Screen>
  );
}

/** يختار النسخة حسب «شكل شاشات العيادة» في الإعدادات */
function ReportsScreen() {
  return useClinicBento() ? <ReportsBento /> : <ReportsClassic />;
}

export default withAccess(ReportsScreen, "clinic_payments");
