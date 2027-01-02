import { LabItemLink } from "@/components/clinic/lab/LabItemLink";
import { PatientNameLink } from "@/components/clinic/patient/PatientNameLink";
import { useOpenPatient } from "@/hooks/clinic/useOpenPatient";
import { useEffect, useMemo, useState } from "react";
import { FlatList, Linking, ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { DateField } from "@/components/ui/pickers";
import { PatientPick } from "@/components/clinic/patient/PatientPick";
import { BActions, BBig, BBtn, BChip, BChipRow, BEmpty, BPill, BScreen, BSub, BTile, type BPillTone, BSearch, bMatch } from "@/components/bento/kit";
import { LabTable } from "@/components/clinic/tables/LabTable";
import { useWideTable } from "@/hooks/ui/useWideTable";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Clr } from "@/design/ui";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { BS, toneStyle } from "@/design/bento";
import { useRole } from "@/hooks/clinic/useRole";
import { fmtDateShort, todayISO } from "@/lib/common/dates";
import { fmtMoney, parseAmount, toWesternDigits } from "@/lib/common/format";
import { telLink, whatsappLink } from "@/lib/messaging/phone";
import { deleteWithUndo } from "@/lib/common/undoDelete";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { useSettings } from "@/store/settings/useSettings";
import { toast } from "@/store/ui/useToast";
import type { LabOrder, LabStatus } from "@/types/extras";
import { LAB_NEXT_LABEL, LAB_STATUS_LABEL, labHasPiece, labNext, labOrderMessage, labSpecText } from "@/lib/treatment/labFlow";
import { LabSpecFields } from "@/components/clinic/lab/LabSpecFields";
import { LabPlanLink } from "@/components/clinic/lab/LabPlanLink";
import type { LabLink } from "@/lib/treatment/labLink";
import { LabWarranty } from "@/components/clinic/lab/LabWarranty";
import { askChoice } from "@/lib/platform/confirmAction";
import { manualLabExpense } from "@/lib/money/linkMoney";
import { useLabAdvance } from "@/hooks/clinic/useLabAdvance";

import { visitStamp } from "@/lib/visit/visitStamp";
const STATUS = LAB_STATUS_LABEL;
const STATUS_TONE: Record<LabStatus, BPillTone> = { impression: "gray", sent: "info", received: "good", trial: "good", fitted: "gray" };
const NEXT_LABEL = LAB_NEXT_LABEL;

/** طلبات المخبر بشكل bento: عدّاد ما عند المخبر وما وصل، شرائح التبويب والمتأخر، وبطاقة لكل طلب */
export function LabBento() {
  const params = useLocalSearchParams<{ patientId?: string; work?: string; tooth?: string; implant?: string }>();
  const rw = useRole().can("clinic_lab_orders", true);
  const orders = useExtras((s) => s.labOrders);
  const addLab = useExtras((s) => s.addLab);
  const updateLab = useExtras((s) => s.updateLab);
  const advance = useLabAdvance();
  const removeLab = useExtras((s) => s.removeLab);
  const patients = useClinic((s) => s.patients);
  const currency = useSettings((s) => s.currency);
  const clinicName = useSettings((s) => s.clinicName);
  const byId = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);
  const today = todayISO();
  const openPatient = useOpenPatient();
  const canExpense = useRole().can("clinic_expenses", true);

  const togglePaid = (o: LabOrder) => {
    if (o.paid) {
      if (o.expenseId && canExpense) {
        useClinic.getState().removeExpense(o.expenseId);
        toast("حُذف مصروف الأجرة");
      }
      return updateLab(o.id, { paid: false, expenseId: o.expenseId && !canExpense ? o.expenseId : undefined });
    }
    // أُلغي التسديد سابقًا دون صلاحية المصاريف: المصروف باقٍ فلا يتكرر
    if (o.expenseId && useClinic.getState().expenses.some((e) => e.id === o.expenseId)) return updateLab(o.id, { paid: true });
    if (!canExpense || !o.cost) return updateLab(o.id, { paid: true });
    const record = () => {
      useClinic.getState().addExpense({ date: todayISO(), category: "lab", amount: o.cost!, note: `أجرة مخبر: ${o.work} — ${byId.get(o.patientId)?.name ?? ""}`, planId: o.planId });
      updateLab(o.id, { paid: true, expenseId: useClinic.getState().expenses[0]?.id });
      toast("سُجّلت الأجرة في المصاريف");
    };
    const manual = manualLabExpense(o, useClinic.getState().expenses, orders);
    if (!manual) return record();
    askChoice(
      "مصروف مشابه موجود",
      `يوجد مصروف مخبر بنفس المبلغ بتاريخ ${fmtDateShort(manual.date)}. هل هو لهذا الطلب؟`,
      ["نعم، لا تكرّره", () => updateLab(o.id, { paid: true })],
      ["لا، سجّل جديدًا", record],
    );
  };

  const [tab, setTab] = useState<"open" | "done">("open");
  const [open, setOpen] = useState(false);
  const [lateOnly, setLateOnly] = useState(false);
  const [pid, setPid] = useState<string | undefined>(params.patientId);
  const [work, setWork] = useState(params.work ?? "");
  const [tooth, setTooth] = useState(params.tooth ?? "");
  // دفعة implant2: طلب قطعة زرعة من قسم «زرع» ← النموذج مفتوح ومملوء ومعلَّم للزرعة
  const [forImplant, setForImplant] = useState(params.implant === "1");
  const [labName, setLabName] = useState("");
  const [labPhone, setLabPhone] = useState("");
  const [due, setDue] = useState<string | undefined>();
  const [cost, setCost] = useState("");
  const [material, setMaterial] = useState("");
  const [shade, setShade] = useState("");
  const [notSent, setNotSent] = useState(false);
  // هـ1: بند الخطة الذي يخدمه الطلب (اختياري)
  const [link, setLink] = useState<LabLink | undefined>();

  // آخر مخبر استُعمل يُقترح تلقائيًا
  const lastLab = orders.find((o) => o.labName);

  const [q, setQ] = useState("");
  const listAll = useMemo(
    () =>
      orders
        .filter((o) => (!params.patientId || o.patientId === params.patientId) && (tab === "open" ? o.status !== "fitted" : o.status === "fitted") && (!lateOnly || (o.status === "sent" && !!o.dueOn && o.dueOn < today)))
        .sort((a, b) => (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999")),
    [orders, tab, params.patientId, lateOnly, today],
  );
  const list = listAll.filter((x) => bMatch(q, byId.get(x.patientId)?.name, x.work, x.labName, x.tooth));
  const counts = useMemo(() => {
    const scoped = orders.filter((o) => !params.patientId || o.patientId === params.patientId);
    return { sent: scoped.filter((o) => o.status === "sent").length, received: scoped.filter((o) => labHasPiece(o.status)).length };
  }, [orders, params.patientId]);
  const unpaid = useMemo(() => orders.filter((o) => !o.paid && o.cost).reduce((s, o) => s + (o.cost ?? 0), 0), [orders]);

  const openNew = () => {
    if (!labName && lastLab) {
      setLabName(lastLab.labName ?? "");
      setLabPhone(lastLab.labPhone ?? "");
    }
    setOpen(true);
  };
  useEffect(() => {
    if (params.work) openNew();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const asTable = useWideTable();
  const askRemove = (o: { id: string }) => deleteWithUndo(useExtras, "labOrders", o.id, () => removeLab(o.id), "حُذف طلب المختبر");

  const create = () => {
    if (!pid) return toast("اختر المريض", "warn");
    if (!work.trim()) return toast("اكتب العمل المطلوب", "warn");
    const c = cost.trim() ? parseAmount(toWesternDigits(cost)) : undefined;
    addLab({
      patientId: pid,
      ...visitStamp(pid),
      work: work.trim(),
      tooth: tooth.trim() || undefined,
      material: material.trim() || undefined,
      shade: shade.trim() || undefined,
      labName: labName.trim() || undefined,
      labPhone: labPhone.trim() || undefined,
      sentOn: today,
      dueOn: due,
      status: notSent ? "impression" : "sent",
      cost: c && c > 0 ? c : undefined,
      paid: false,
      forImplant: forImplant || undefined,
      ...(link ?? {}),
    });
    setLink(undefined);
    setForImplant(false);
    setOpen(false);
    setWork("");
    setTooth("");
    setMaterial("");
    setShade("");
    setNotSent(false);
    setDue(undefined);
    setCost("");
  };

  const sheet = (
    <Sheet visible={open} onClose={() => setOpen(false)} title="طلب مخبر جديد">
      <PatientPick value={pid} onChange={setPid} />
      <Field label="العمل المطلوب" value={work} onChangeText={setWork} placeholder="تاج زركون، طقم كامل..." />
      <Field label="رقم السن (اختياري)" value={tooth} onChangeText={setTooth} keyboardType="number-pad" />
        <LabPlanLink patientId={pid} tooth={tooth} value={link} onChange={(l, t) => { setLink(l); if (t) setTooth(t); }} />
      <LabSpecFields material={material} shade={shade} onMaterial={setMaterial} onShade={setShade} />
      <Field label="اسم المخبر" value={labName} onChangeText={setLabName} />
      <Field label="هاتف المخبر" value={labPhone} onChangeText={setLabPhone} keyboardType="phone-pad" />
      <DateField label="موعد التسليم المتوقع" value={due} onChange={setDue} clearable placeholder="غير محدد" />
      <Field label={`أجرة المخبر (${currency}) اختياري`} value={cost} onChangeText={setCost} keyboardType="numeric" />
      <View className="flex-row mb-3">
        <Chip label="الانطباع لم يُرسل بعد" icon="time-outline" selected={notSent} color={Clr.warn} onPress={() => setNotSent((v) => !v)} />
      </View>
      <Button label="تسجيل الطلب" icon="checkmark" onPress={create} />
    </Sheet>
  );

  const header = (
    <View style={{ marginBottom: BS.gapLg }}>
      <BChipRow>
        <BChip label="قيد التنفيذ" selected={tab === "open"} onPress={() => setTab("open")} />
        <BChip label="مكتملة" selected={tab === "done"} onPress={() => setTab("done")} />
        {tab === "open" ? <BChip label="المتأخرة فقط" selected={lateOnly} onPress={() => setLateOnly((v) => !v)} /> : null}
      </BChipRow>
    </View>
  );

  return (
    <BScreen
      title="المخبر"
      subtitle="طلبات مخبر الأسنان"
      hero={{ label: "أجور غير مسددة", value: fmtMoney(unpaid, currency) }}
      back
      scroll={false}
      stickyHeader={<BSearch value={q} onChange={setQ} />}
      stats={[{ label: "أُرسلت", value: counts.sent }, { label: "جاهزة", value: counts.received }]}
      cta={rw ? { label: "+ طلب مخبر", onPress: openNew } : undefined}
      overlay={sheet}
    >
      {asTable && list.length > 0 ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 }}>
          {header}
          <LabTable rows={list} byId={byId} currency={currency} today={today} rw={rw} onAdvance={advance} onRemove={askRemove} />
        </ScrollView>
      ) : (
      <FlatList
        data={list}
        keyExtractor={(o) => o.id}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 16, gap: BS.gapLg }}
        ListHeaderComponent={header}
        ListEmptyComponent={q ? <BEmpty title="لا نتائج" /> : 
          <BEmpty
            icon="tools"
            title={lateOnly ? "لا طلبات متأخرة" : "لا طلبات"}
            hint={lateOnly ? "كل الطلبات ضمن موعدها" : "سجّل عملًا أُرسل للمخبر"}
            actionLabel={lateOnly ? "عرض الكل" : rw ? "طلب جديد" : undefined}
            onAction={lateOnly ? () => setLateOnly(false) : rw ? openNew : undefined}
          />
        }
        renderItem={({ item: o, index }) => {
          const p = byId.get(o.patientId);
          const late = o.status === "sent" && !!o.dueOn && o.dueOn < today;
          const next = labNext(o.status);
          const tone = "lab" as const;
          return (
            <BTile tone={tone} gap={4}>
              <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <BBig size={16} tone={tone} numberOfLines={2}>
                    {o.work}
                    {o.tooth ? ` (سن ${o.tooth})` : ""}
                  </BBig>
                  <PatientNameLink name={p?.name ?? ""} onPress={openPatient(p)}>
                    <Text w="bold" numberOfLines={1} style={{ fontSize: 14, lineHeight: 22, color: toneStyle(tone).sub, textDecorationLine: openPatient(p) ? "underline" : "none" }}>
                      {p?.name ?? "مريض محذوف"}
                    </Text>
                  </PatientNameLink>
                  {o.labName ? <BSub tone={tone} numberOfLines={1}>{o.labName}</BSub> : null}
                  {labSpecText(o) ? <BSub tone={tone} numberOfLines={1}>{labSpecText(o)}</BSub> : null}
                  <BSub tone={tone} numberOfLines={1}>
                    {o.status === "impression" ? "سُجّل" : "أُرسل"} {fmtDateShort(o.sentOn)}
                    {o.dueOn ? ` • التسليم ${fmtDateShort(o.dueOn)}` : ""}
                  </BSub>
                </View>
                <BPill label={late ? "متأخر" : STATUS[o.status]} tone={late ? "bad" : STATUS_TONE[o.status]} />
              </View>
              <LabItemLink order={o} />
              <LabWarranty order={o} canEdit={rw} onChange={(patch) => updateLab(o.id, patch)} />
              {o.cost ? (
                <BSub tone={tone}>
                  الأجرة: {fmtMoney(o.cost, currency)} • {o.paid ? "مسددة" : "غير مسددة"}
                </BSub>
              ) : null}
              {(rw && next) || (rw && o.cost) || o.labPhone || rw ? (
                <BActions style={{ flexWrap: "wrap" }}>
                  {rw && next ? <BBtn label={NEXT_LABEL[o.status]} icon="checkmark" onPress={() => advance(o, next)} /> : null}
                  {rw && o.cost ? <BBtn label={o.paid ? "إلغاء التسديد" : "سُدّدت الأجرة"} variant="soft" onPress={() => togglePaid(o)} /> : null}
                  {o.labPhone ? <BBtn icon="call" variant="soft" flex={false} accessibilityLabel="اتصال بالمخبر" onPress={() => Linking.openURL(telLink(o.labPhone!))} /> : null}
                  {o.labPhone && o.status !== "fitted" ? <BBtn icon="logo-whatsapp" variant="soft" flex={false} accessibilityLabel="واتساب للمخبر" onPress={() => Linking.openURL(whatsappLink(o.labPhone!, labOrderMessage(o, { patient: p?.name, clinic: clinicName || undefined, late })))} /> : null}
                  {rw ? (
                    <BBtn icon="trash-outline" variant="bad" flex={false} accessibilityLabel="حذف الطلب" onPress={() => askRemove(o)} />
                  ) : null}
                </BActions>
              ) : null}
            </BTile>
          );
        }}
      />
      )}
    </BScreen>
  );
}
