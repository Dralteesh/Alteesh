import { Clr } from "@/design/ui";
import { useMemo, useState } from "react";
import { Alert, Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { MoneyField, useMoneyInput } from "@/components/MoneyField";
import { TodayMascot, type TodayMood } from "@/components/clinic/TodayMascot";
import { MedicalAlertBar } from "@/components/clinic/MedicalAlertBar";
import { ChairNow } from "@/components/clinic/ChairNow";
import { LiveSessionSheet } from "@/components/clinic/LiveSessionSheet";
import { VisitSheet, visitNeedsSheet } from "@/components/clinic/VisitSheet";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { SwipeRow, type SwipeAction } from "@/components/ui/SwipeRow";
import { success, warn } from "@/lib/haptics";
import { toast } from "@/store/useToast";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { STATUS_META } from "@/constants/clinic";
import { askedPatch, confirmPatch, isAsked, isConfirmed, needsConfirm, statusMetaOf, unconfirmPatch } from "@/lib/apptConfirm";
import { useRole } from "@/hooks/useRole";
import { TYPE_META } from "@/constants/shiftTypes";
import { itemTeeth } from "@/lib/clinicLink";
import { chairMinutes, fmtChair, isInChair } from "@/lib/chairTime";
import { useChairNow } from "@/hooks/useChairNow";
import { actWithUndo, setApptStatusWithUndo } from "@/lib/undoDelete";
import { addDays, fmtTime, toISO, toMinutes } from "@/lib/dates";
import { whatsappLink } from "@/lib/phone";
import { waPhone, waName } from "@/lib/guardian";
import { fmtMoney } from "@/lib/format";
import { fmtMoneyP, useHideMoney } from "@/lib/privacy";
import { itemNet } from "@/lib/planFinance";
import { patientBalance, useClinic } from "@/store/useClinic";
import { useSettings } from "@/store/useSettings";
import { waText } from "@/lib/waText";
import { useClinicBento } from "@/hooks/useBento";
import { BActions, BBig, BBtn, BListCard, BListRow, BPill, BSub, BTile, BTileHead } from "@/components/bento/kit";
import { toneAt, toneStyle } from "@/design/bento";
import { DayPrepInfo } from "@/components/clinic/DayPrepInfo";
import { TypeBadge } from "@/components/clinic/TypeBadge";
import { useTypeColors } from "@/hooks/useTypeColors";
import { dayPrep, gapsText, missingShort, startGaps, xrayPatientIds, type DayPrep, type Missing } from "@/lib/dayPrep";
import { lastCoop } from "@/lib/pedoCare";
import { typeHex } from "@/lib/typeColor";
import { useExtras } from "@/store/useExtras";
import { usePatientPhotos } from "@/store/usePatientPhotos";
import { LateLabCard } from "@/components/clinic/LateLabCard";
import { overdueLabOrders } from "@/lib/patientType";
import { useProcedures } from "@/hooks/useProcedures";
import { consentToAsk } from "@/lib/visitLink";

/** ملخص اليوم للترويسة: عدد المنتهي ومجموع المتوقع (نفس حساب التدفق) */
export function useTodaySummary() {
  const appointments = useClinic((s) => s.appointments);
  const plans = useClinic((s) => s.plans);
  const today = toISO(new Date());
  return useMemo(() => {
    const list = appointments.filter((a) => a.date === today && a.status !== "cancelled" && a.status !== "postponed");
    const items = plans.flatMap((p) => p.items);
    const expected = list.reduce((acc, a) => acc + items.filter((i) => a.planItemIds?.includes(i.id) && !i.done).reduce((x, i) => x + itemNet(i), 0), 0);
    return { total: list.length, doneCount: list.filter((a) => a.status === "done").length, expected };
  }, [appointments, plans, today]);
}

/**
 * تدفّق اليوم: مرضى اليوم بالترتيب، لكلٍّ أسنانه وإجراؤه وتنبيهاته ورصيده، وأزرار وصل ← بدأ ← إنهاء ← دفع،
 * ثم شريط المال (مقبوض اليوم وذمم مرضاه) وتأكيد الغد. يُعرض في شاشة `/clinic/today` وفي تبويب «اليوم» حين يكون اليوم المحدد هو اليوم.
 */
export function TodayFlow() {
  useHideMoney();
  const router = useRouter();
  const bento = useClinicBento();
  const { can } = useRole();
  const canAppt = can("clinic_appointments", true);
  const canPay = can("clinic_payments", true);
  const seesMoney = can("clinic_payments");
  const currency = useSettings((s) => s.currency);
  const patients = useClinic((s) => s.patients);
  const appointments = useClinic((s) => s.appointments);
  const plans = useClinic((s) => s.plans);
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);
  const setStatus = useClinic((s) => s.setAppointmentStatus);
  const startAppt = useClinic((s) => s.startAppointment);
  const updateAppt = useClinic((s) => s.updateAppointment);
  const addPayment = useClinic((s) => s.addPayment);
  const clinicName = useSettings((s) => s.clinicName);
  const today = toISO(new Date());
  const tomorrow = addDays(today, 1);
  const green = TYPE_META.private.hex;

  const [visitFor, setVisitFor] = useState<string | null>(null);
  // «الجلسة الجارية»: تُفتح عند بدء الزيارة ومن «على الكرسي الآن»
  const [liveFor, setLiveFor] = useState<string | null>(null);
  const [payFor, setPayFor] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const money = useMoneyInput();
  const typeColors = useTypeColors();
  const labOrders = useExtras((s) => s.labOrders);
  const consents = useExtras((s) => s.consents);
  const photos = usePatientPhotos((s) => s.photos);
  const seesLab = can("clinic_lab_orders");
  const seesConsents = can("clinic_consents");
  const seesStock = can("clinic_inventory");
  const inventory = useClinic((s) => s.inventory);
  const writesConsents = can("clinic_consents", true);
  const procedures = useProcedures();

  const list = useMemo(
    () =>
      appointments
        .filter((a) => a.date === today && a.status !== "cancelled" && a.status !== "postponed")
        .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime)),
    [appointments, today],
  );
  // مواعيد الغد لتأكيدها بواتساب
  const next = useMemo(
    () =>
      appointments
        .filter((a) => a.date === tomorrow && a.status === "scheduled")
        .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime)),
    [appointments, tomorrow],
  );
  const byId = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);
  /** المرحلة 3: فتح رسالة التأكيد في واتساب يختم «أُرسل» فقط؛ «مؤكد» لا يُسجَّل إلا بعد ردّ المريض (زر «أكّد») */
  const askConfirm = (a: (typeof next)[number], p: ReturnType<typeof byId.get>) => {
    const phone = waPhone(p);
    if (!phone) return;
    Linking.openURL(whatsappLink(phone, waText("confirm", { name: waName(p), date: a.date, time: a.startTime, clinic: clinicName })));
    if (canAppt && !a.confirmedAt) updateAppt(a.id, askedPatch(Date.now()));
  };
  const toggleConfirmed = (a: (typeof next)[number]) => updateAppt(a.id, isConfirmed(a) ? unconfirmPatch() : confirmPatch(Date.now()));
  const pendingConfirm = next.filter(needsConfirm).length;
  /** و3: أعمال عند المخبر تجاوزت موعدها، لمن يملك صلاحية المخبر فقط */
  const lateLabs = useMemo(() => (seesLab ? overdueLabOrders(labOrders, null, today) : []), [seesLab, labOrders, today]);
  /** «جهّز قبل الموعد» (أ6 وأ7): سطر الاستعداد والنواقص لمواعيد اليوم والغد. عرض فقط، لا يكتب شيئًا */
  const xrayIds = useMemo(() => xrayPatientIds(photos), [photos]);
  const prepById = useMemo(() => {
    const out = new Map<string, DayPrep>();
    const nowYear = new Date().getFullYear();
    const mk = (a: (typeof list)[number], ref: string) =>
      dayPrep({
        appt: a,
        patient: byId.get(a.patientId),
        labOrders: seesLab ? labOrders : [],
        consents,
        hasXray: xrayIds.has(a.patientId),
        photosInUse: photos.length > 0,
        consentsInUse: seesConsents && consents.length > 0,
        balance: seesMoney ? patientBalance(a.patientId, sessions, payments).balance : undefined,
        today: ref,
        nowYear,
        coop: lastCoop(appointments, a.patientId),
        plans,
        procedures,
        inventory: seesStock ? inventory : undefined,
      });
    for (const a of list) out.set(a.id, mk(a, today));
    for (const a of next) out.set(a.id, mk(a, tomorrow));
    return out;
  }, [list, next, byId, labOrders, consents, photos.length, xrayIds, seesLab, seesConsents, seesMoney, sessions, payments, appointments, today, tomorrow, plans, procedures, seesStock, inventory]);
  const costOf = (ids: string[] | undefined) =>
    plans.flatMap((p) => p.items).filter((i) => ids?.includes(i.id) && !i.done).reduce((a, i) => a + itemNet(i), 0);
  const expected = list.reduce((a, x) => a + costOf(x.planItemIds), 0);
  const collectedToday = payments.filter((x) => x.date === today).reduce((a, x) => a + x.amount, 0);
  const debtToday = [...new Set(list.map((a) => a.patientId))]
    .map((id) => patientBalance(id, sessions, payments).balance)
    .filter((b) => b > 0)
    .reduce((a, b) => a + b, 0);
  const doneCount = list.filter((a) => a.status === "done").length;
  /** أول موعد لم ينتهِ: يُعلَّم «التالي» ليعرف الطبيب أين وصل */
  const nextId = list.find((a) => a.status !== "done")?.id;
  const inChair = list.filter(isInChair);
  const now = useChairNow(inChair.length > 0);
  const teethOf = (a: (typeof list)[number]) => {
    const items = plans.flatMap((pl) => pl.items).filter((i) => a.planItemIds?.includes(i.id));
    return [...new Set(a.teeth?.length ? a.teeth : items.flatMap(itemTeeth))];
  };

  const firstAppt = list.find((a) => a.status === "scheduled" || a.status === "arrived");
  const mood: TodayMood | null =
    list.length === 0
      ? { kind: "empty" }
      : doneCount > 0 && !firstAppt
        ? { kind: "done", onClose: canPay ? () => router.push("/clinic/daily-close" as never) : undefined }
        : doneCount === 0 && firstAppt
          ? { kind: "first", who: byId.get(firstAppt.patientId)?.name ?? "مريض", time: fmtTime(firstAppt.startTime) }
          : null;

  const finish = (id: string) => {
    const a = appointments.find((x) => x.id === id);
    if (!a) return;
    if (visitNeedsSheet(a, plans)) setVisitFor(id);
    else {
      setStatus(id, "done");
      success();
      toast("تم إنهاء الزيارة", "success");
    }
  };

  /** «بدء الزيارة»: يبدأ المؤقت ويحجز معرّف الزيارة، ومعه «تراجع» إن كان بالغلط */
  const start = (id: string) => {
    const a = appointments.find((x) => x.id === id);
    if (!a) return;
    const prev = { status: a.status, startedAt: a.startedAt, sessionId: a.sessionId };
    // live=false حين تُفتح شاشة الموافقات بعد البدء (لا نافذتان فوق بعض)
    const go = (live = true) => {
      actWithUndo("بدأت الزيارة", () => startAppt(id), () => updateAppt(id, prev));
      success();
      if (live) setLiveFor(id);
    };
    // ح2: ما ينقص قبل البدء (أشعة، قطعة مخبر، مواد) ← تنبيه واحد؛ لا يمنع البدء أبدًا. الموافقة لها سؤالها (د2) بعده.
    const gaps = startGaps(prepById.get(id)?.missing);
    if (gaps.length) {
      return Alert.alert("قبل بدء الزيارة", `ينقص: ${gapsText(gaps)}.`, [
        { text: "إلغاء", style: "cancel" },
        { text: "استكمل أولًا", onPress: () => onMissing(a, gaps[0]) },
        { text: "ابدأ على أي حال", onPress: () => askConsent(a, go) },
      ]);
    }
    askConsent(a, go);
  };

  /** د2: الإجراء يتطلب موافقة (من الكتالوج) ولم تُوقَّع ← اسأل قبل البدء. الزيارة تبدأ أولًا ليُختم النموذج بمعرّفها. */
  const askConsent = (a: (typeof appointments)[number], go: (live?: boolean) => void) => {
    const ask = writesConsents ? consentToAsk(a.procedure, a.patientId, consents, procedures) : undefined;
    if (!ask) return go();
    const open = () => {
      go(false);
      router.push({ pathname: "/clinic/consents", params: { patientId: a.patientId, ...(ask.state === "none" ? { template: ask.template.id } : {}) } } as never);
    };
    Alert.alert(
      "موافقة مطلوبة",
      ask.state === "pending" ? `«${ask.template.title}» محفوظة لكنها غير موقَّعة. توقّع الآن قبل «${a.procedure}»؟` : `«${a.procedure}» يتطلب «${ask.template.title}» ولم تُسجَّل. تجهّزها الآن؟`,
      [
        { text: "إلغاء", style: "cancel" },
        { text: "ابدأ دون موافقة", onPress: () => go() },
        { text: ask.state === "pending" ? "افتح للتوقيع" : "جهّز الموافقة", onPress: open },
      ],
    );
  };

  const pay = () => {
    const a = appointments.find((x) => x.id === payFor);
    const r = money.result();
    if (!a || !r) {
      warn();
      toast(money.cur === "usd" ? "اكتب مبلغًا وسعر الدولار" : "اكتب مبلغًا أكبر من صفر", "warn");
      return;
    }
    addPayment({ patientId: a.patientId, date: today, amount: r.amount, foreign: r.foreign, note: "دفعة عند الزيارة" });
    money.reset();
    setPayFor(null);
    success();
    toast("سُجّلت الدفعة", "success");
  };

  /** تأجيل: يغيّر الحالة (مع «تراجع») ثم يفتح حجزًا جديدًا لليوم التالي */
  const postponeAppt = (a: (typeof list)[number]) => {
    setApptStatusWithUndo(a.id, "postponed", "أُجِّل الموعد");
    router.push({ pathname: "/clinic/appointment-form", params: { patientId: a.patientId, procedure: a.procedure, date: addDays(a.date, 1) } });
  };

  const openPay = (id: string) => {
    money.reset();
    setPayFor(id);
  };

  /** إجراءات الموعد حسب حالته وصلاحية المستخدم: `primary` زر البطاقة، والباقي في نافذة «المزيد» */
  const actionsFor = (a: (typeof list)[number]) => {
    const p = byId.get(a.patientId);
    const open = a.status === "scheduled" || a.status === "arrived";
    const owes = patientBalance(a.patientId, sessions, payments).balance > 0;
    const arrive = canAppt && a.status === "scheduled" ? { label: "وصل", icon: "log-in-outline" as const, run: () => setStatus(a.id, "arrived") } : null;
    const begin = canAppt && a.status === "arrived" && !a.startedAt && !a.visitDone ? { label: "بدء الزيارة", icon: "play-outline" as const, run: () => start(a.id) } : null;
    const done = canAppt && open ? { label: "إنهاء", icon: "checkmark-done" as const, run: () => finish(a.id) } : null;
    const noShow = canAppt && open ? { label: "لم يحضر", icon: "close-circle-outline" as const, run: () => setStatus(a.id, "no_show") } : null;
    const postpone = canAppt && open ? { label: "تأجيل", icon: "time-outline" as const, run: () => postponeAppt(a) } : null;
    const payAct = canPay ? { label: "دفع", icon: "cash-outline" as const, run: () => openPay(a.id) } : null;
    const call = waPhone(p) ? { label: "اتصال", icon: "call-outline" as const, run: () => Linking.openURL(`tel:${waPhone(p)}`) } : null;
    const file = p ? { label: "الملف", icon: "person-outline" as const, run: () => router.push({ pathname: "/clinic/patient/[id]", params: { id: p.id } }) } : null;
    const primary = arrive ?? begin ?? done ?? (owes && (a.status === "done" || (open && !canAppt)) ? payAct : null) ?? file;
    const rest = [arrive, begin, done, noShow, postpone, payAct, call, file].filter((x) => x !== null && x !== primary);
    return { primary, rest: rest as NonNullable<typeof primary>[] };
  };

  /** شارة «ناقص»: تفتح المكان الذي يُستكمل فيه (الموافقات، المخبر، الدفع، أو ملف المريض للأشعة) */
  const onMissing = (a: (typeof list)[number], m: Missing) => {
    if (m.kind === "consent") router.push({ pathname: "/clinic/consents", params: { patientId: a.patientId } } as never);
    else if (m.kind === "lab") router.push({ pathname: "/clinic/lab", params: { patientId: a.patientId } } as never);
    else if (m.kind === "stock") router.push("/clinic/inventory" as never);
    else if (m.kind === "balance" && canPay) openPay(a.id);
    else router.push({ pathname: "/clinic/patient/[id]", params: { id: a.patientId } });
  };

  const menuAppt = list.find((a) => a.id === menuFor);

  return (
    <>
      <View className="mt-3">
        <LateLabCard alerts={lateLabs} nameOf={(id) => byId.get(id)?.name ?? "مريض محذوف"} clinic={clinicName || undefined} bento={bento} />
        {mood ? <TodayMascot mood={mood} /> : null}
        <ChairNow
          rows={inChair.map((a) => ({ appt: a, patient: byId.get(a.patientId), teeth: teethOf(a) }))}
          now={now}
          canAppt={canAppt}
          onFinish={finish}
          onFile={(id) => router.push({ pathname: "/clinic/patient/[id]", params: { id } })}
          onSession={setLiveFor}
        />
        {list.length === 0 ? null : (
          list.map((a, index) => {
            const p = byId.get(a.patientId);
            const st = statusMetaOf(a);
            const bal = patientBalance(a.patientId, sessions, payments).balance;
            const items = plans.flatMap((pl) => pl.items).filter((i) => a.planItemIds?.includes(i.id));
            const teeth = a.teeth?.length ? a.teeth : items.flatMap(itemTeeth);
            const chair = isInChair(a);
            const mins = chairMinutes(a, now);
            // سحب لليمين: الخطوة التالية (وصل ← إنهاء). سحب لليسار: اتصال بالمريض
            const nextStep: SwipeAction | undefined = !canAppt
              ? undefined
              : a.status === "scheduled"
                ? { label: "وصل", icon: "log-in-outline", color: STATUS_META.arrived.hex, onPress: () => setStatus(a.id, "arrived") }
                : a.status === "arrived" && !a.startedAt && !a.visitDone
                  ? { label: "بدء", icon: "play-outline", color: STATUS_META.arrived.hex, onPress: () => start(a.id) }
                  : a.status === "arrived"
                    ? { label: "إنهاء", icon: "checkmark-done", color: STATUS_META.done.hex, onPress: () => finish(a.id) }
                    : undefined;
            const callAct: SwipeAction | undefined = waPhone(p)
              ? { label: "اتصال", icon: "call-outline", color: Clr.accent, onPress: () => Linking.openURL(`tel:${waPhone(p)}`) }
              : undefined;
            const { primary, rest } = actionsFor(a);
            const prep = prepById.get(a.id);
            const badges = prep?.types.length ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                {prep.types.map((k) => (
                  <TypeBadge key={k} type={k} color={typeHex(k, typeColors)} fg={bento ? toneStyle(toneAt(index)).sub : undefined} />
                ))}
              </View>
            ) : null;
            return (
              <View key={a.id} className="mb-3">
              <SwipeRow left={nextStep} right={callAct}>
              {bento ? (
                <BTile tone={toneAt(index)}>
                  <BTileHead tone={toneAt(index)} icon={chair ? "chair" : "calendar-tooth"} label={`${a.id === nextId ? "التالي • " : ""}${fmtTime(a.startTime)} • ${a.durationMin} د`} />
                  <BBig tone={toneAt(index)}>{p?.name ?? "مريض محذوف"}</BBig>
                  <BSub tone={toneAt(index)}>{`${a.procedure}${teeth.length ? ` • سن ${[...new Set(teeth)].join("،")}` : ""}`}</BSub>
                  {badges}
                  <BPill label={chair ? "على الكرسي" : st.label} tone={chair ? "navy" : a.status === "done" || isConfirmed(a) ? "good" : a.status === "no_show" ? "bad" : "info"} />
                  {mins !== null && (chair || a.status === "done") ? (
                    <BSub tone={toneAt(index)} size={12}>{chair ? `⏱ مضى ${fmtChair(mins)} من ${a.durationMin} د` : `استغرق ${fmtChair(mins)} (المحجوز ${a.durationMin} د)`}</BSub>
                  ) : null}
                  {p ? <MedicalAlertBar patient={p} compact /> : null}
                  {prep ? <DayPrepInfo prep={prep} sub={toneStyle(toneAt(index)).sub} onMissing={(m) => onMissing(a, m)} /> : null}
                  {seesMoney ? (
                    <BSub tone={toneAt(index)} size={12}>{`${bal > 0 ? `على المريض ${fmtMoney(bal, currency)}` : "حسابه مسدَّد"}${costOf(a.planItemIds) ? ` • تكلفة اليوم ${fmtMoney(costOf(a.planItemIds), currency)}` : ""}`}</BSub>
                  ) : null}
                  <BActions>
                    {primary ? <BBtn label={primary.label} onPress={primary.run} /> : null}
                    {rest.length ? <BBtn icon="ellipsis-horizontal" variant="soft" flex={false} accessibilityLabel={`إجراءات أخرى: ${p?.name ?? "مريض"}`} onPress={() => setMenuFor(a.id)} /> : null}
                  </BActions>
                </BTile>
              ) : (
              <Card accent="private">
                <View className="flex-row items-center justify-between">
                  <View className="flex-1">
                    <Text w="bold" className="text-base">
                      {p?.name ?? "مريض محذوف"}
                    </Text>
                    <Text className="text-sm text-muted">
                      {fmtTime(a.startTime)} • {a.procedure}
                      {teeth.length ? ` • سن ${[...new Set(teeth)].join("،")}` : ""}
                    </Text>
                    {mins !== null && (chair || a.status === "done") ? (
                      <Text className="text-xs text-muted">
                        {chair ? `⏱ مضى ${fmtChair(mins)} من ${a.durationMin} د` : `استغرق ${fmtChair(mins)} (المحجوز ${a.durationMin} د)`}
                      </Text>
                    ) : null}
                    {badges}
                  </View>
                  <View className="items-end gap-1">
                    {a.id === nextId ? (
                      <View className="rounded-full px-2.5 py-0.5" style={{ backgroundColor: green }}>
                        <Text w="bold" className="text-xs" style={{ color: Clr.white }}>
                          التالي
                        </Text>
                      </View>
                    ) : null}
                    <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: st.soft }}>
                      <Text w="semi" className="text-xs" style={{ color: st.hex }}>
                        {chair ? "على الكرسي" : st.label}
                      </Text>
                    </View>
                  </View>
                </View>
                {p ? <MedicalAlertBar patient={p} compact /> : null}
                {prep ? <DayPrepInfo prep={prep} onMissing={(m) => onMissing(a, m)} /> : null}
                {seesMoney ? (
                  <Text className="text-xs mt-1.5" style={{ color: bal > 0 ? Clr.bad : Clr.good }}>
                    {bal > 0 ? `على المريض ${fmtMoney(bal, currency)}` : "حسابه مسدَّد"}
                    {costOf(a.planItemIds) ? ` • تكلفة اليوم ${fmtMoney(costOf(a.planItemIds), currency)}` : ""}
                  </Text>
                ) : null}
                <View className="flex-row items-center gap-2 mt-3">
                  <View className="flex-1">
                    {primary ? <Button small label={primary.label} icon={primary.icon} type="private" onPress={primary.run} /> : null}
                  </View>
                  {rest.length ? <IconButton icon="ellipsis-horizontal" label={`إجراءات أخرى: ${p?.name ?? "مريض"}`} onPress={() => setMenuFor(a.id)} /> : null}
                </View>
              </Card>
              )}
              </SwipeRow>
              </View>
            );
          })
        )}
      </View>

      {seesMoney && list.length > 0 && bento ? (
        <BTile tone="navy">
          <BTileHead tone="navy" icon="wallet" label="المال اليوم" />
          <BBig tone="navy">{`مقبوض ${fmtMoneyP(collectedToday, currency)}`}</BBig>
          <BSub tone="navy">{`ذمم مرضى اليوم ${fmtMoneyP(debtToday, currency)}`}</BSub>
          <BActions>
            <BBtn label="كل المالية" onPress={() => router.push({ pathname: "/clinic", params: { tab: "money" } } as never)} />
          </BActions>
        </BTile>
      ) : null}
      {seesMoney && list.length > 0 && !bento ? (
        <Card className="mt-1">
          <View className="flex-row items-center gap-3">
            <View className="flex-1">
              <Text className="text-xs text-muted">مقبوض اليوم</Text>
              <Text w="bold">{fmtMoneyP(collectedToday, currency)}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-xs text-muted">ذمم مرضى اليوم</Text>
              <Text w="bold" style={{ color: debtToday > 0 ? Clr.bad : Clr.good }}>
                {fmtMoneyP(debtToday, currency)}
              </Text>
            </View>
            <Button small label="كل المالية" variant="soft" onPress={() => router.push({ pathname: "/clinic", params: { tab: "money" } } as never)} />
          </View>
        </Card>
      ) : null}

      {bento && next.length > 0 ? (
        <BListCard title={`تأكيد مواعيد الغد (${next.length - pendingConfirm} من ${next.length} مؤكد)`}>
          {next.map((a, i) => {
            const p = byId.get(a.patientId);
            return (
              <BListRow
                key={a.id}
                title={p?.name ?? "مريض"}
                sub={`${fmtTime(a.startTime)} • ${a.procedure}${missingShort(prepById.get(a.id)?.missing ?? []) ? ` • ${missingShort(prepById.get(a.id)?.missing ?? [])}` : ""}`}
                last={i === next.length - 1}
                trailing={
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    {isConfirmed(a) ? <BPill label="مؤكد" tone="good" /> : isAsked(a) ? <BPill label="أُرسل" tone="info" /> : null}
                    {canAppt ? <BBtn label={isConfirmed(a) ? "إلغاء" : "أكّد"} icon={isConfirmed(a) ? undefined : "checkmark"} variant="soft" flex={false} onPress={() => toggleConfirmed(a)} /> : null}
                    {waPhone(p) ? (
                      isConfirmed(a) ? null : <BBtn label="واتساب" variant="good" flex={false} onPress={() => askConfirm(a, p)} />
                    ) : isConfirmed(a) ? null : (
                      <BPill label="لا رقم" />
                    )}
                  </View>
                }
              />
            );
          })}
        </BListCard>
      ) : null}

      {!bento && next.length > 0 ? (
        <View className="mt-4">
          <Text w="semi" className="mb-2">
            تأكيد مواعيد الغد ({next.length - pendingConfirm} من {next.length} مؤكد)
          </Text>
          {next.map((a) => {
            const p = byId.get(a.patientId);
            return (
              <Card key={a.id} className="mb-2">
                <View className="flex-row items-center justify-between">
                  <View className="flex-1">
                    <Text w="semi">{p?.name ?? "مريض"}</Text>
                    <Text className="text-xs text-muted">{fmtTime(a.startTime)} • {a.procedure}</Text>
                    {missingShort(prepById.get(a.id)?.missing ?? []) ? <Text className="text-xs" style={{ color: Clr.warnInk }}>{missingShort(prepById.get(a.id)?.missing ?? [])}</Text> : null}
                  </View>
                  <View className="flex-row items-center gap-2">
                    {isConfirmed(a) ? <Text w="semi" className="text-xs" style={{ color: Clr.good }}>مؤكد</Text> : isAsked(a) ? <Text className="text-xs text-muted">أُرسل</Text> : null}
                    {canAppt ? <Chip label={isConfirmed(a) ? "إلغاء التأكيد" : "أكّد"} icon={isConfirmed(a) ? undefined : "checkmark"} color={Clr.accent} onPress={() => toggleConfirmed(a)} /> : null}
                    {waPhone(p) ? (
                      isConfirmed(a) ? null : <Chip label="واتساب" icon="logo-whatsapp" color={Clr.good} onPress={() => askConfirm(a, p)} />
                    ) : isConfirmed(a) ? null : (
                      <Text className="text-xs text-muted">لا رقم</Text>
                    )}
                  </View>
                </View>
              </Card>
            );
          })}
        </View>
      ) : null}

      <Sheet visible={!!menuAppt} onClose={() => setMenuFor(null)} title={menuAppt ? byId.get(menuAppt.patientId)?.name ?? "الموعد" : ""}>
        <View className="gap-2">
          {menuAppt
            ? actionsFor(menuAppt).rest.map((x) => (
                <Button
                  key={x.label}
                  label={x.label}
                  icon={x.icon}
                  variant="soft"
                  onPress={() => {
                    setMenuFor(null);
                    x.run();
                  }}
                />
              ))
            : null}
        </View>
      </Sheet>
      <LiveSessionSheet
        apptId={liveFor}
        onClose={() => setLiveFor(null)}
        onFinish={(id) => {
          setLiveFor(null);
          // تأخير قصير كي تُغلق هذه الورقة قبل أن تفتح ورقة الإنهاء (نافذتان معًا تتعارضان)
          setTimeout(() => finish(id), 250);
        }}
      />
      <VisitSheet apptId={visitFor} onClose={() => setVisitFor(null)} />
      <Sheet visible={!!payFor} onClose={() => setPayFor(null)} title="دفعة">
        <MoneyField label="المبلغ" m={money} autoFocus />
        <Button label="تسجيل الدفعة" icon="checkmark" type="private" onPress={pay} />
      </Sheet>
    </>
  );
}
