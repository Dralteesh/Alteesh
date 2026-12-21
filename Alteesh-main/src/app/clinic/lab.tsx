import { useClinicBento } from "@/hooks/useBento";
import { LabBento } from "@/components/bento/screens/LabBento";
import { toast } from "@/store/useToast";
import { deleteWithUndo } from "@/lib/undoDelete";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useEffect, useMemo, useState } from "react";
import { Linking, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { DateField } from "@/components/pickers";
import { PatientPick } from "@/components/clinic/PatientPick";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LabTable } from "@/components/clinic/tables/LabTable";
import { useWideTable } from "@/hooks/useWideTable";
import { Chip, Segmented } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Fab } from "@/components/ui/Fab";
import { Field } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Sheet } from "@/components/ui/Sheet";
import { useRole } from "@/hooks/useRole";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { fmtDateShort, todayISO } from "@/lib/dates";
import { fmtMoney, parseAmount, toWesternDigits } from "@/lib/format";
import { telLink, whatsappLink } from "@/lib/phone";
import { useClinic } from "@/store/useClinic";
import { useExtras } from "@/store/useExtras";
import { useSettings } from "@/store/useSettings";
import type { LabOrder } from "@/types/extras";
import { LAB_NEXT_LABEL, LAB_STATUS_LABEL, labNext, labOrderMessage, labSpecText } from "@/lib/labFlow";
import { LabSpecFields } from "@/components/clinic/LabSpecFields";
import { LabPlanLink } from "@/components/clinic/LabPlanLink";
import type { LabLink } from "@/lib/labLink";
import { LabWarranty } from "@/components/clinic/LabWarranty";
import { useLabAdvance } from "@/hooks/useLabAdvance";

import { visitStamp } from "@/lib/visitStamp";
const STATUS = LAB_STATUS_LABEL;
const NEXT_LABEL = LAB_NEXT_LABEL;

/** طلبات المخبر: ما أُرسل، موعد التسليم، الحالة، والأجرة */
function LabClassic() {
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
  const green = TYPE_META.private.hex;
  const byId = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);
  const today = todayISO();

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

  const list = useMemo(
    () =>
      orders
        .filter((o) => (!params.patientId || o.patientId === params.patientId) && (tab === "open" ? o.status !== "fitted" : o.status === "fitted") && (!lateOnly || (o.status === "sent" && !!o.dueOn && o.dueOn < today)))
        .sort((a, b) => (a.dueOn ?? "9999") .localeCompare(b.dueOn ?? "9999")),
    [orders, tab, params.patientId, lateOnly, today],
  );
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
  const unpaid = orders.filter((o) => !o.paid && o.cost).reduce((s, o) => s + (o.cost ?? 0), 0);

  const askRemove = (o: LabOrder) => deleteWithUndo(useExtras, "labOrders", o.id, () => removeLab(o.id), "حُذف طلب المختبر");

  // ويندوز بنافذة عريضة: جدول بفرز وأسهم بدل البطاقات (نفس عتبة الأدراج)
  const asTable = useWideTable();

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

  return (
    <Screen
      title="المخبر"
      subtitle={unpaid > 0 ? `أجور غير مسددة: ${fmtMoney(unpaid, currency)}` : "طلبات مخبر الأسنان"}
      back
      overlay={
        !rw ? undefined : <Fab color={green} onPress={openNew} />
      }
    >
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "open", label: "قيد التنفيذ" },
          { value: "done", label: "مكتملة" },
        ]}
      />
      {tab === "open" ? (
        <View className="flex-row mt-3">
          <Chip label="المتأخرة فقط" icon="time-outline" selected={lateOnly} color={Clr.bad} onPress={() => setLateOnly((v) => !v)} />
        </View>
      ) : null}
      <View className="mt-4">
        {list.length === 0 ? (
          <EmptyState
            icon="flask-outline"
            title={lateOnly ? "لا طلبات متأخرة" : "لا طلبات"}
            hint={lateOnly ? "كل الطلبات ضمن موعدها" : "سجّل عملًا أُرسل للمخبر"}
            actionLabel={lateOnly ? "عرض الكل" : rw ? "طلب جديد" : undefined}
            onAction={lateOnly ? () => setLateOnly(false) : rw ? openNew : undefined}
          />
        ) : asTable ? (
          <LabTable rows={list} byId={byId} currency={currency} today={today} rw={rw} onAdvance={advance} onRemove={askRemove} />
        ) : (
          list.map((o) => {
            const p = byId.get(o.patientId);
            const late = o.status === "sent" && o.dueOn && o.dueOn < today;
            const next = labNext(o.status);
            return (
              <Card key={o.id} accent="private" className="mb-3">
                <View className="flex-row items-start justify-between">
                  <View className="flex-1">
                    <Text w="bold">{o.work}{o.tooth ? ` (سن ${o.tooth})` : ""}</Text>
                    <Text className="text-xs text-muted">
                      {p?.name ?? "مريض محذوف"}{o.labName ? ` • ${o.labName}` : ""}
                    </Text>
                    {labSpecText(o) ? <Text className="text-xs text-muted">{labSpecText(o)}</Text> : null}
                    <Text className="text-xs text-muted">
                      {o.status === "impression" ? "سُجّل" : "أُرسل"} {fmtDateShort(o.sentOn)}
                      {o.dueOn ? ` • التسليم ${fmtDateShort(o.dueOn)}` : ""}
                    </Text>
                  </View>
                  <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: late ? Clr.badBg : Clr.bgSoft }}>
                    <Text w="semi" className="text-sm" style={{ color: late ? Clr.badInk : Clr.soft }}>
                      {late ? "متأخر" : STATUS[o.status]}
                    </Text>
                  </View>
                </View>
                <LabWarranty order={o} canEdit={rw} onChange={(patch) => updateLab(o.id, patch)} />
                {o.cost ? (
                  <Text className="text-sm mt-1">
                    الأجرة: {fmtMoney(o.cost, currency)} • {o.paid ? "مسددة" : "غير مسددة"}
                  </Text>
                ) : null}
                <View className="flex-row flex-wrap gap-2 mt-3">
                  {rw && next ? <Chip label={NEXT_LABEL[o.status]} icon="checkmark" color={green} onPress={() => advance(o, next)} /> : null}
                  {rw && o.cost ? <Chip label={o.paid ? "إلغاء التسديد" : "سُدّدت الأجرة"} onPress={() => updateLab(o.id, { paid: !o.paid })} /> : null}
                  {o.labPhone ? <Chip label="اتصال" icon="call" onPress={() => Linking.openURL(telLink(o.labPhone!))} /> : null}
                  {o.labPhone && o.status !== "fitted" ? <Chip label="واتساب للمخبر" icon="logo-whatsapp" color={Clr.good} onPress={() => Linking.openURL(whatsappLink(o.labPhone!, labOrderMessage(o, { patient: p?.name, clinic: clinicName || undefined, late: !!late })))} /> : null}
                  {rw ? <Pressable
                    hitSlop={8}
                    className="justify-center"
                    onPress={() => askRemove(o)}
                  >
                    <Ionicons name="trash-outline" size={18} color={Clr.faint} />
                  </Pressable> : null}
                </View>
              </Card>
            );
          })
        )}
      </View>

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
        <Button label="تسجيل الطلب" icon="checkmark" type="private" onPress={create} />
      </Sheet>
    </Screen>
  );
}

/** يختار النسخة حسب «شكل شاشات العيادة» في الإعدادات */
export default function LabScreen() {
  return useClinicBento() ? <LabBento /> : <LabClassic />;
}
