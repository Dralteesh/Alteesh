import { useMemo, useState } from "react";
import { Alert, View } from "react-native";
import { useRouter } from "expo-router";
import { BBig, BChip, BChipRow, BGrid, BListCard, BListRow, BScreen, BSub, BTile, BTileHead } from "@/components/bento/kit";
import { Text } from "@/components/ui/Text";
import { B } from "@/design/bento";
import { useRole } from "@/hooks/useRole";
import { useTheme } from "@/hooks/useTheme";
import { fmtUsd } from "@/lib/currency";
import { shareXlsx, type SheetData } from "@/lib/exportXlsx";
import { fmtMoney } from "@/lib/format";
import { buildReport, periodRange, topDebtors, type Period } from "@/lib/reports";
import { currencySummary, filterByDoctor, planStatusReport } from "@/lib/reportBreakdown";
import type { DoctorFilter } from "@/lib/doctors";
import { DoctorFilterRow } from "@/components/clinic/DoctorFilterRow";
import { curMoney, curTitle } from "@/components/clinic/reports/ReportExtras";
import { useClinic } from "@/store/useClinic";
import { useSettings } from "@/store/useSettings";

const PERIODS: { value: Period; label: string; revenue: string }[] = [
  { value: "today", label: "اليوم", revenue: "إيراد اليوم" },
  { value: "week", label: "الأسبوع", revenue: "إيراد الأسبوع" },
  { value: "month", label: "الشهر", revenue: "إيراد الشهر" },
  { value: "year", label: "السنة", revenue: "إيراد السنة" },
];

/** سطر نصي صغير حين لا بيانات في القسم */
function EmptyLine({ text }: { text: string }) {
  return <Text style={{ fontSize: 13, color: B.muted, textAlign: "center", paddingVertical: 16 }}>{text}</Text>;
}

/** تقارير العيادة بشكل bento: ترويسة (مرضى جدد/عدم حضور)، بطاقات الإيراد، المقبوض لكل يوم، الإجراءات، المواعيد، أكبر الذمم */
export function ReportsBento() {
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
  const [busy, setBusy] = useState(false);

  const report = useMemo(
    () => buildReport(period, { sessions, payments, appointments, patients, expenses }),
    [period, sessions, payments, appointments, patients, expenses],
  );
  /** كل الذمم (للمجموع)؛ المعروض أكبر 8 كما في الكلاسيكي */
  const allDebtors = useMemo(() => topDebtors(patients, sessions, payments, 100000), [patients, sessions, payments]);
  const debtors = useMemo(() => allDebtors.slice(0, 8), [allDebtors]);
  const totalDebt = useMemo(() => allDebtors.reduce((a, d) => a + d.balance, 0), [allDebtors]);
  const range = periodRange(period);
  const byCurrency = useMemo(() => currencySummary({ payments, sessions, expenses }, range), [payments, sessions, expenses, range.from, range.to]);
  const planRows = useMemo(() => planStatusReport(plans), [plans]);

  const a = report.appointments;
  const apptTotal = a.done + a.no_show + a.cancelled + a.other;
  const noShowPct = apptTotal > 0 ? Math.round((a.no_show / apptTotal) * 100) : 0;
  const procSum = Math.max(1, report.byProcedure.reduce((x, p) => x + p.total, 0));
  const procMax = Math.max(1, report.byProcedure[0]?.total ?? 1);
  const seriesMax = Math.max(1, ...report.series.map((s) => s.value));
  const revenueLabel = PERIODS.find((p) => p.value === period)?.revenue ?? "الإيراد";

  /** تصدير Excel (كما في تصميم التقارير). المصاريف والصافي لا تدخل الملف لمن لا يملك صلاحية الربح */
  const excel = async () => {
    if (busy) return;
    setBusy(true);
    const summary: (string | number)[][] = [
      ["البند", "القيمة"],
      ["الفترة", `${range.from} → ${range.to}`],
      ["المقبوض", report.collected],
      ["المستحق (جلسات)", report.charged],
    ];
    if (seesProfit) summary.push(["المصاريف", report.expenses], ["الصافي (مقبوض - مصاريف)", report.net]);
    summary.push(["الجلسات", report.sessionsCount], ["مرضى جدد", report.newPatients], ["ذمم كل المرضى", totalDebt]);
    const sheets: SheetData[] = [
      { name: "الملخص", rows: summary },
      { name: "حسب الإجراء", rows: [["الإجراء", "العدد", "الإجمالي"], ...report.byProcedure.map((p) => [p.name, p.count, p.total])] },
      { name: "المقبوض", rows: [["الفترة", "المقبوض"], ...report.series.map((s) => [s.label, s.value])] },
      { name: "المواعيد", rows: [["الحالة", "العدد"], ["تمت", a.done], ["لم يحضر", a.no_show], ["ملغاة", a.cancelled], ["أخرى", a.other]] },
      {
        name: "حسب العملة",
        rows: [["العملة", "المقبوض", "معلّقة", "المستحق", ...(seesProfit ? ["المصاريف", "الصافي"] : [])], ...byCurrency.map((r) => [r.cur === "USD" ? "دولار" : currency, r.collected, r.pending, r.charged, ...(seesProfit ? [r.expenses, r.net] : [])])],
      },
      { name: "الخطط حسب الحالة", rows: [["الحالة", "العدد", "القيمة", "المنجز"], ...planRows.map((r) => [r.label, r.count, r.total, r.done])] },
      { name: "الذمم", rows: [["المريض", "المتبقي"], ...allDebtors.map((d) => [d.patient.name, d.balance])] },
    ];
    const err = await shareXlsx(sheets, `تقارير-${period}-${range.from}`);
    setBusy(false);
    if (err) Alert.alert("Excel", err);
  };

  return (
    <BScreen
      title="التقارير"
      subtitle={`${range.from} → ${range.to}`}
      back
      stats={[
        { label: "مرضى جدد", value: report.newPatients },
        { label: "عدم حضور", value: apptTotal > 0 ? `${noShowPct}٪` : "—" },
      ]}
      cta={{ label: "تصدير Excel", onPress: excel, loading: busy }}
    >
      <DoctorFilterRow value={doctor} onChange={setDoctor} />
      <BChipRow>
        {PERIODS.map((p) => (
          <BChip key={p.value} label={p.label} selected={period === p.value} onPress={() => setPeriod(p.value)} />
        ))}
      </BChipRow>

      <BGrid>
        <BTile tone="blue" span={3}>
          <BTileHead label={revenueLabel} icon="report" tone="blue" />
          <BBig size={24} tone="blue">
            {fmtMoney(report.collected, currency)}
          </BBig>
          {report.collectedUsd > 0 ? (
            <BSub tone="blue" numberOfLines={1} size={12}>
              منه بالدولار: {fmtUsd(report.collectedUsd)}
            </BSub>
          ) : null}
        </BTile>
        <BTile tone="beige" span={3}>
          <BTileHead label="قيمة العلاج" icon="pie" tone="beige" />
          <BBig size={24} tone="beige">
            {fmtMoney(report.charged, currency)}
          </BBig>
        </BTile>
        {seesProfit ? (
          <>
            <BTile tone="warn" span={3}>
              <BTileHead label="المصاريف" icon="wallet" tone="warn" />
              <BBig size={22} tone="warn">
                {fmtMoney(report.expenses, currency)}
              </BBig>
            </BTile>
            <BTile tone={report.net >= 0 ? "good" : "bad"} span={3}>
              <BTileHead label="الصافي (مقبوض - مصاريف)" icon="growth" tone={report.net >= 0 ? "good" : "bad"} />
              <BBig size={22} tone={report.net >= 0 ? "good" : "bad"}>
                {fmtMoney(report.net, currency)}
              </BBig>
            </BTile>
          </>
        ) : null}
        <BTile tone="light" span={3}>
          <BTileHead label="الجلسات" icon="chair" tone="light" />
          <BBig size={22} tone="light">
            {String(report.sessionsCount)}
          </BBig>
        </BTile>
        <BTile tone="bad" span={3}>
          <BTileHead label="ذمم كل المرضى" icon="debt-clock" tone="bad" />
          <BBig size={22} tone="bad">
            {fmtMoney(totalDebt, currency)}
          </BBig>
        </BTile>
      </BGrid>

      {doctor !== "all" ? <Text style={{ fontSize: 12, color: B.muted }}>الأرقام لمرضى هذا الاختيار فقط؛ المصاريف العامة (غير المنسوبة لخطة) غير محسوبة.</Text> : null}
      {report.pending !== 0 ? <Text style={{ fontSize: 12, color: B.muted }}>معلّقة (لم تُستلم، غير داخلة في الإيراد): {fmtMoney(report.pending, currency)}</Text> : null}

      {byCurrency.map((r) => (
        <BListCard key={r.cur} title={`الملخص ${curTitle(r.cur, currency)}`}>
          <BListRow title="المقبوض (مستلم)" value={curMoney(r.cur, r.collected, currency)} />
          {r.pending !== 0 ? <BListRow title="معلّقة (لم تُستلم)" value={curMoney(r.cur, r.pending, currency)} /> : null}
          <BListRow title="المستحق (جلسات)" value={curMoney(r.cur, r.charged, currency)} last={!seesProfit} />
          {seesProfit ? <BListRow title="المصاريف" value={curMoney(r.cur, r.expenses, currency)} /> : null}
          {seesProfit ? <BListRow title="الصافي" value={curMoney(r.cur, r.net, currency)} last /> : null}
        </BListCard>
      ))}

      <BListCard title="الخطط حسب الحالة">
        {planRows.every((r) => r.count === 0) ? (
          <EmptyLine text="لا خطط علاج" />
        ) : (
          planRows.map((r, i) => <BListRow key={r.status} title={`${r.label} (${r.count})`} value={fmtMoney(r.total, currency)} last={i === planRows.length - 1} />)
        )}
      </BListCard>

      <BListCard title={period === "year" ? "المقبوض لكل شهر" : "المقبوض لكل يوم"}>
        {report.collected === 0 ? (
          <EmptyLine text="لا دفعات في هذه الفترة" />
        ) : (
          <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", height: 124, paddingVertical: 8 }}>
            {report.series.map((s, i) => (
              <View key={i} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end" }}>
                <View
                  style={{
                    width: report.series.length > 16 ? 5 : 14,
                    height: Math.max(s.value > 0 ? 4 : 1, (Math.max(0, s.value) / seriesMax) * 90),
                    borderRadius: 4,
                    backgroundColor: s.value > 0 ? B.navy : B.line2,
                  }}
                />
                {report.series.length <= 16 ? (
                  <Text style={{ fontSize: 10, color: B.muted, marginTop: 4 }}>{s.label}</Text>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </BListCard>

      <BListCard title="أكثر الإجراءات">
        {report.byProcedure.length === 0 ? (
          <EmptyLine text="لا جلسات في هذه الفترة" />
        ) : (
          <View style={{ gap: 10, paddingTop: 4, paddingBottom: 10 }}>
            {report.byProcedure.map((p, i) => (
              <View key={p.name} style={{ gap: 4 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                  <Text w="bold" numberOfLines={1} style={{ flex: 1, fontSize: 13, color: B.ink }}>
                    {p.name} ({p.count})
                  </Text>
                  <Text w="bold" numberOfLines={1} style={{ fontSize: 13, color: B.ink }}>
                    {fmtMoney(p.total, currency)}
                  </Text>
                </View>
                <View style={{ height: 14, borderRadius: 7, backgroundColor: B.page, overflow: "hidden", flexDirection: "row" }}>
                  <View style={{ width: `${Math.max(3, Math.round((p.total / procMax) * 100))}%`, height: 14, borderRadius: 7, backgroundColor: i % 2 === 0 ? B.navy : B.bar2 }} />
                </View>
                <Text numberOfLines={1} style={{ fontSize: 12, color: B.muted }}>
                  متوسط {fmtMoney(p.total / Math.max(1, p.count), currency)} • {Math.round((p.total / procSum) * 100)}٪
                </Text>
              </View>
            ))}
          </View>
        )}
      </BListCard>

      <BListCard title="المواعيد">
        {apptTotal === 0 ? (
          <EmptyLine text="لا مواعيد في هذه الفترة" />
        ) : (
          <View style={{ paddingBottom: 10, gap: 6 }}>
            <BGrid>
              <BTile tone="good" span={3}>
                <BTileHead label="تمت" tone="good" />
                <BBig size={22} tone="good">
                  {String(a.done)}
                </BBig>
              </BTile>
              <BTile tone="bad" span={3}>
                <BTileHead label="لم يحضر" tone="bad" />
                <BBig size={22} tone="bad">
                  {String(a.no_show)}
                </BBig>
              </BTile>
              <BTile tone="beige" span={3}>
                <BTileHead label="ملغاة" tone="beige" />
                <BBig size={22} tone="beige">
                  {String(a.cancelled)}
                </BBig>
              </BTile>
              <BTile tone="blue2" span={3}>
                <BTileHead label="أخرى" tone="blue2" />
                <BBig size={22} tone="blue2">
                  {String(a.other)}
                </BBig>
              </BTile>
            </BGrid>
            {a.no_show > 0 ? (
              <Text style={{ fontSize: 12, color: B.muted, textAlign: "center" }}>نسبة عدم الحضور {noShowPct}٪</Text>
            ) : null}
          </View>
        )}
      </BListCard>

      <BListCard title="أكبر الذمم">
        {debtors.length === 0 ? (
          <EmptyLine text="لا ذمم مستحقة" />
        ) : (
          debtors.map((d, i) => (
            <BListRow
              key={d.patient.id}
              title={d.patient.name}
              value={fmtMoney(d.balance, currency)}
              last={i === debtors.length - 1}
              onPress={() => router.push({ pathname: "/clinic/patient/[id]", params: { id: d.patient.id } })}
            />
          ))
        )}
      </BListCard>
    </BScreen>
  );
}
