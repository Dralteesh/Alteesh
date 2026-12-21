import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { Logo } from "@/components/Logo";
import { useTheme } from "@/hooks/useTheme";
import { TYPE_META } from "@/constants/shiftTypes";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, View, useWindowDimensions } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Chip";
import { Fab } from "@/components/ui/Fab";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { Sheet } from "@/components/ui/Sheet";
import { useRole } from "@/hooks/useRole";
import { useVisibleConflicts } from "@/hooks/useVisibleConflicts";
import { ClinicToolsSheet } from "@/components/clinic/ClinicToolsSheet";
import { VisitSheet } from "@/components/clinic/VisitSheet";
import { useNeeds } from "@/hooks/useNeeds";
import { doubleBookings } from "@/lib/conflicts";
import { addDays, fmtDateFull, toISO, toMinutes } from "@/lib/dates";
import { fmtMoneyP, useHideMoney } from "@/lib/privacy";
import { useClinicBento } from "@/hooks/useBento";
import { BAlert, BHeadLink } from "@/components/bento/kit";
import { patientBalance, useClinic } from "@/store/useClinic";
import { useClinicTools } from "@/store/useClinicTools";
import { MoneyAddSheet } from "@/components/clinic/MoneyAddSheet";
import { EditMoneySheet, type MoneyTarget } from "@/components/clinic/EditMoneySheet";
import { useSettings } from "@/store/useSettings";
import { useUiPrefs } from "@/store/useUiPrefs";
import { NextApptCard } from "@/components/clinic/hub/NextApptCard";
import { CompactSummary } from "@/components/clinic/hub/CompactSummary";
import { SummaryRow } from "@/components/clinic/hub/SummaryRow";
import { DayTab } from "@/components/clinic/hub/DayTab";
import { PatientsTab } from "@/components/clinic/hub/PatientsTab";
import { MoneyTab } from "@/components/clinic/hub/MoneyTab";
import { usePatientList } from "@/components/clinic/hub/usePatientList";
import { perfRecord, perfTimed, usePerfMount } from "@/lib/perf";
import { hubTabSignal } from "@/lib/desktopSignals";
import { useScreenShortcuts } from "@/hooks/useScreenShortcuts";

type Tab = "day" | "patients" | "money";

export default function ClinicScreen() {
  usePerfMount("تبويب العيادة");
  useHideMoney();
  useTheme();
  const clinicName = useSettings((x) => x.clinicName);
  const clinicLogo = useSettings((x) => x.clinicLogo);
  const router = useRouter();
  const currency = useSettings((s) => s.currency);

  const patients = useClinic((s) => s.patients);
  const appointments = useClinic((s) => s.appointments);
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);

  const cardPrefs = useUiPrefs((s) => s.clinicCards);
  const [tab, setTab] = useState<Tab>(() => useUiPrefs.getState().clinicTab);
  // الأدوار: المساعد يقرأ فقط (الخادم يرفض كتابته)، ولا يرى المالية. تُخفى الأزرار التي لا تنفع دوره
  const { can } = useRole();
  const rwAppt = can("clinic_appointments", true);
  const rwPat = can("clinic_patients", true);
  const canPay = can("clinic_payments");
  const tabOptions: { value: Tab; label: string }[] = [
    { value: "day", label: "اليوم" },
    { value: "patients", label: "المرضى" },
    ...(canPay ? [{ value: "money" as Tab, label: "المالية" }] : []),
  ];
  useEffect(() => {
    if (tab === "money" && !canPay) setTab("day");
  }, [tab, canPay]);
  // فتح قسم محدّد من الرئيسية (اليوم / المرضى / المالية)
  const params = useLocalSearchParams<{ tab?: string; t?: string }>();
  useEffect(() => {
    if (params.tab === "day" || params.tab === "patients" || params.tab === "money") setTab(params.tab);
  }, [params.tab, params.t]);
  // قياس زمن التبديل بين التبويبات (حتى اكتمال العرض) يظهر في «قياس الأداء»
  const tabT0 = useRef(0);
  const changeTab = useCallback((t: Tab) => {
    tabT0.current = Date.now();
    setTab(t);
  }, []);
  useEffect(() => {
    if (tabT0.current) {
      perfRecord(`تبديل التبويب → ${tab}`, Date.now() - tabT0.current);
      tabT0.current = 0;
    }
  }, [tab]);
  const [date, setDate] = useState(toISO(new Date()));
  // ويندوز: الشريط الجانبي يميّز التبويب الحالي، واختصارات التنقّل بين الأيام (لا أثر لها على الهاتف)
  useEffect(() => {
    hubTabSignal.set(tab);
  }, [tab]);
  useScreenShortcuts(
    tab === "day"
      ? [
          { spec: "T", label: "العودة إلى اليوم", run: () => setDate(toISO(new Date())) },
          // الاتجاه RTL: اليمين هو «السابق» واليسار هو «التالي»
          { spec: "Right", label: "اليوم السابق", run: () => setDate((d) => addDays(d, -1)) },
          { spec: "Left", label: "اليوم التالي", run: () => setDate((d) => addDays(d, 1)) },
        ]
      : [],
  );
  const [fabOpen, setFabOpen] = useState(false);
  // تسجيل دفعة سريعة من صف الذمة (MoneyAddSheet بوضع «دفعة» ومريض محدّد)
  const [payFor, setPayFor] = useState<string | null>(null);
  const list = usePatientList(patients);
  const [moneyOpen, setMoneyOpen] = useState(false);
  const [editMoney, setEditMoney] = useState<MoneyTarget>(null);
  const [visitFor, setVisitFor] = useState<string | null>(null);
  const needs = useNeeds(7);
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsPending = useClinicTools((s) => s.pending);
  const consumeTools = useClinicTools((s) => s.consume);

  // ضغط مطوّل على شعار العيادة في الشريط السفلي يفتح درج الأدوات (حتى لو كانت الشاشة تُفتح للتو)
  useEffect(() => {
    if (toolsPending) {
      setToolsOpen(true);
      consumeTools();
    }
  }, [toolsPending, consumeTools]);

  const today = toISO(new Date());
  const byId = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);
  const clashes = useMemo(() => perfTimed("العيادة: التعارضات", () => doubleBookings(appointments, today), `${appointments.length} موعد`), [appointments, today]);

  const dayAppts = useMemo(
    () =>
      appointments
        .filter((a) => a.date === date)
        .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime)),
    [appointments, date],
  );

  const todayCount = appointments.filter(
    (a) => a.date === today && a.status !== "cancelled" && a.status !== "postponed",
  ).length;
  const activeCount = patients.filter((p) => p.status === "active").length;

  // الموعد القادم (من الآن فصاعدًا) لبطاقة الرأس
  const nextAppt = useMemo(() => perfTimed("العيادة: الموعد القادم", () => {
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    return (
      appointments
        .filter(
          (a) =>
            (a.status === "scheduled" || a.status === "arrived") &&
            (a.date > today || (a.date === today && toMinutes(a.startTime) + a.durationMin > nowMin)),
        )
        .sort((a, b) => (a.date === b.date ? toMinutes(a.startTime) - toMinutes(b.startTime) : a.date < b.date ? -1 : 1))[0] ?? null
    );
  }), [appointments, today]);

  // نقاط الأيام في شريط الأسبوع
  const apptDays = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of appointments) if (a.status !== "cancelled" && a.status !== "postponed") m.set(a.date, (m.get(a.date) ?? 0) + 1);
    return m;
  }, [appointments]);

  const balances = useMemo(
    () =>
      perfTimed(
        "العيادة: الأرصدة",
        () => patients.map((p) => ({ patient: p, ...patientBalance(p.id, sessions, payments) })),
        `${patients.length} مريض`,
      ),
    [patients, sessions, payments],
  );
  const totalDebt = balances.reduce((a, b) => a + Math.max(0, b.balance), 0);

  const balanceById = useMemo(() => new Map(balances.map((b) => [b.patient.id, b.balance])), [balances]);

  const conflicts = useVisibleConflicts();
  const bento = useClinicBento();
  // ويندوز بشاشة عريضة: سطر واحد بدل البطاقات الكبيرة حتى تأخذ أعمدة اليوم مساحتها
  const winWidth = useWindowDimensions().width;
  const compact = Platform.OS === "web" && winWidth >= 1150;
  // في bento تنتقل بطاقة الملخّص إلى الترويسة، مع احترام إخفائها من التخصيص
  const showSummary = cardPrefs.some((c) => c.id !== "next" && !c.hidden);

  return (
    <Screen
      clinic
      title={clinicName || "العيادة الخاصة"}
      subtitle={bento ? fmtDateFull(today) : "مرضى • مواعيد • حسابات"}
      topStart={
        <>
          <BHeadLink label="الأدوات" onPress={() => setToolsOpen(true)} />
          <BHeadLink label={needs.length > 0 ? `المتابعة ${needs.length}` : "المتابعة"} onPress={() => router.push("/clinic/followups" as never)} />
        </>
      }
      stats={
        showSummary && !compact
          ? [
              { label: "مواعيد اليوم", value: todayCount, onPress: () => { setDate(today); setTab("day"); } },
              { label: "قيد المعالجة", value: activeCount, onPress: () => setTab("patients") },
              ...(canPay ? [{ label: "الذمم", value: fmtMoneyP(totalDebt, currency), onPress: () => setTab("money") }] : []),
            ]
          : undefined
      }
      headExtra={conflicts.length > 0 ? <BAlert text={`⚠ تعارضات مزامنة (${conflicts.length})`} onPress={() => router.push("/sync-conflicts" as never)} /> : undefined}
      logo={
        <Pressable onPress={() => router.push("/clinic/settings" as never)} hitSlop={8} accessibilityLabel="إعدادات العيادة">
          <Logo uri={clinicLogo} size={46} clinic />
        </Pressable>
      }
      right={bento ? undefined : (
        <View className="flex-row items-center" style={{ gap: 8 }}>
        <Pressable
          onPress={() => setToolsOpen(true)}
          className="w-10 h-10 rounded-full bg-surface border border-line items-center justify-center"
          accessibilityLabel="أدوات العيادة"
        >
          <Ionicons name="grid-outline" size={20} color={Clr.ink} />
        </Pressable>
        <Pressable
          onPress={() => router.push("/clinic/followups" as never)}
          className="w-10 h-10 rounded-full bg-surface border border-line items-center justify-center"
          accessibilityLabel="المتابعات"
        >
          <Ionicons name="notifications-outline" size={20} color={Clr.ink} />
          {needs.length + todayCount > 0 ? (
            <View style={{ position: "absolute", top: 7, end: 8, width: 9, height: 9, borderRadius: 5, backgroundColor: "#F97316", borderWidth: 1.5, borderColor: Clr.white }} />
          ) : null}
        </Pressable>
        </View>
      )}
      overlay={
        <>
          {(tab === "money" ? can("clinic_payments", true) : rwAppt || rwPat) ? <Fab onPress={() => (tab === "money" ? setMoneyOpen(true) : setFabOpen(true))} color={TYPE_META.private.hex} /> : null}
        </>
      }
    >
      {!bento && conflicts.length > 0 ? (
        <Pressable
          onPress={() => router.push("/sync-conflicts" as never)}
          className="flex-row items-center justify-between rounded-2xl px-4 py-3 mb-3"
          style={{ backgroundColor: "#FEF3C7" }}
          accessibilityLabel="تعارضات المزامنة"
        >
          <Text w="semi" style={{ color: "#92400E" }}>تعارضات مزامنة تنتظر مراجعتك ({conflicts.length})</Text>
          <Ionicons name="chevron-back" size={18} color="#92400E" />
        </Pressable>
      ) : null}
      {compact ? (
        <CompactSummary
          next={cardPrefs.some((c) => c.id === "next" && !c.hidden) && nextAppt ? { appt: nextAppt, name: byId.get(nextAppt.patientId)?.name ?? "مريض" } : undefined}
          show={showSummary}
          todayCount={todayCount}
          activeCount={activeCount}
          debt={canPay ? fmtMoneyP(totalDebt, currency) : undefined}
        />
      ) : null}
      {(compact ? [] : cardPrefs).map((c) => {
        if (c.hidden) return null;
        if (c.id === "next") return nextAppt ? <NextApptCard key="next" appt={nextAppt} name={byId.get(nextAppt.patientId)?.name ?? "مريض"} /> : null;
        if (bento) return null;
        return <SummaryRow key="summary" todayCount={todayCount} activeCount={activeCount} totalDebt={canPay ? totalDebt : undefined} currency={currency} />;
      })}

      <Segmented
        value={tab}
        onChange={changeTab}
        options={tabOptions}
      />

      {tab === "day" && (
        <DayTab
          date={date}
          onDate={setDate}
          today={today}
          dayAppts={dayAppts}
          byId={byId}
          clashes={clashes}
          apptDays={apptDays}
          needs={needs}
          rwAppt={rwAppt}
          onVisit={setVisitFor}
        />
      )}

      {tab === "patients" && <PatientsTab list={list} balanceById={balanceById} rwPat={rwPat} currency={currency} />}

      {tab === "money" && (
        <MoneyTab byId={byId} balances={balances} totalDebt={totalDebt} currency={currency} onPay={setPayFor} onEditMoney={setEditMoney} />
      )}

      <Sheet visible={fabOpen} onClose={() => setFabOpen(false)} title="إضافة">
        <View className="gap-3">
          {rwAppt ? (
            <Button
              label="موعد جديد"
              icon="calendar"
              type="private"
              onPress={() => {
                setFabOpen(false);
                router.push({ pathname: "/clinic/appointment-form", params: { date } });
              }}
            />
          ) : null}
          {rwPat ? (
            <Button
              label="مريض جديد"
              icon="person-add"
              variant="soft"
              type="private"
              onPress={() => {
                setFabOpen(false);
                router.push("/clinic/patient-form");
              }}
            />
          ) : null}
        </View>
      </Sheet>

      <EditMoneySheet target={editMoney} onClose={() => setEditMoney(null)} />
      <MoneyAddSheet visible={moneyOpen} onClose={() => setMoneyOpen(false)} />
      <MoneyAddSheet visible={!!payFor} mode="payment" patientId={payFor ?? undefined} onClose={() => setPayFor(null)} />
      <VisitSheet apptId={visitFor} onClose={() => setVisitFor(null)} />
      <ClinicToolsSheet visible={toolsOpen} onClose={() => setToolsOpen(false)} />
    </Screen>
  );
}
