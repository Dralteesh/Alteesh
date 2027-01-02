import { useWideTable } from "@/hooks/ui/useWideTable";
import { unpayInstallment } from "@/lib/money/linkMoney";
import { useOpenPatient } from "@/hooks/clinic/useOpenPatient";
import { useEffect, useMemo, useState } from "react";
import { payBlockReason } from "@/lib/treatment/planConsent";
import { Alert, FlatList, Linking, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { DateField } from "@/components/ui/pickers";
import { PatientPick } from "@/components/clinic/patient/PatientPick";
import { BBig, BBtn, BEmpty, BGrid, BListCard, BListRow, BPill, BScreen, BSub, BTile, BTileHead, BSearch, bMatch } from "@/components/bento/kit";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { BS } from "@/design/bento";
import { addDays, fmtDateShort, todayISO } from "@/lib/common/dates";
import { fmtMoney, parseAmount, toWesternDigits } from "@/lib/common/format";
import { whatsappLink } from "@/lib/messaging/phone";
import { waPhone, waName } from "@/lib/patients/guardian";
import { waText } from "@/lib/messaging/waText";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { useSettings } from "@/store/settings/useSettings";
import { toast } from "@/store/ui/useToast";
import type { InstallPlan, InstallmentItem } from "@/types/extras";
import { installList, installSums } from "@/lib/money/installments";

/** تقسيم المبلغ يمرّ من ملف المسار (buildItems) حتى لا يتكرّر المنطق ولا يحدث استيراد دائري */
type BuildItems = (total: number, n: number, firstDue: string) => InstallmentItem[];

/** الأقساط بشكل bento: أرقام المستحق والمتأخر، وبطاقة لكل خطة بأقساطها وأزرار السداد */
export function InstallmentsBento({ buildItems }: { buildItems: BuildItems }) {
  const params = useLocalSearchParams<{ patientId?: string; planId?: string; amount?: string; title?: string }>();
  const plans = useExtras((s) => s.installPlans);
  const addPlan = useExtras((s) => s.addInstallPlan);
  const updatePlan = useExtras((s) => s.updateInstallPlan);
  const removePlan = useExtras((s) => s.removeInstallPlan);
  const patients = useClinic((s) => s.patients);
  const addPayment = useClinic((s) => s.addPayment);
  const removePayment = useClinic((s) => s.removePayment);
  const currency = useSettings((s) => s.currency);
  const clinicName = useSettings((s) => s.clinicName);
  const byId = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);
  const today = todayISO();
  const openPatient = useOpenPatient();

  const [open, setOpen] = useState(false);
  const [pid, setPid] = useState<string | undefined>(params.patientId);
  const [title, setTitle] = useState("");
  const [total, setTotal] = useState("");
  const [count, setCount] = useState("3");
  const [first, setFirst] = useState(addDays(today, 30));

  const wide = useWideTable();
  const [q, setQ] = useState("");
  const listAll = useMemo(() => installList(plans, today, params.patientId), [plans, params.patientId, today]);
  const list = listAll.filter((x) => bMatch(q, byId.get(x.p.patientId)?.name, x.p.title));
  // قادمٌ من «تقسيط المتبقي» في خطة علاج: نملأ الخطة الجديدة مسبقًا
  useEffect(() => {
    if (!params.planId) return;
    setTitle(params.title ? `تقسيط: ${params.title}` : "");
    setTotal(params.amount ?? "");
    setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sums = useMemo(() => installSums(listAll, today), [listAll, today]);

  const create = () => {
    const t = parseAmount(toWesternDigits(total));
    const n = Math.round(Number(toWesternDigits(count)));
    if (!pid) return toast("اختر المريض", "warn");
    if (!t || t <= 0) return toast("المبلغ غير صحيح", "warn");
    if (!n || n < 1 || n > 36) return toast("اكتب رقمًا بين 1 و36.", "warn");
    addPlan({ patientId: pid, title: title.trim() || "تقسيط علاج", items: buildItems(Math.round(t), n, first), treatmentPlanId: params.planId });
    setOpen(false);
    setTitle("");
    setTotal("");
  };

  const pay = (plan: InstallPlan, item: InstallmentItem) => {
    const block = payBlockReason(plan.treatmentPlanId);
    if (block) return toast(block, "warn");
    addPayment({ patientId: plan.patientId, date: today, amount: item.amount, note: `قسط: ${plan.title}`, planId: plan.treatmentPlanId });
    // الدفعة الجديدة تُضاف في أول القائمة؛ نربطها بالقسط ليمكن التراجع عنها
    const added = useClinic.getState().payments[0];
    const paymentId = added && added.patientId === plan.patientId && added.amount === item.amount ? added.id : undefined;
    updatePlan(plan.id, { items: plan.items.map((i) => (i.id === item.id ? { ...i, paidOn: today, paymentId } : i)) });
  };
  const unpay = (plan: InstallPlan, item: InstallmentItem) => {
    if (item.paymentId) removePayment(item.paymentId);
    updatePlan(plan.id, { items: unpayInstallment(plan.items, item) });
  };

  const header = (
    <View style={{ gap: BS.gapLg, marginBottom: BS.gapLg }}>
      <BGrid>
        <BTile tone="money" span={3}>
          <BTileHead label="مستحق هذا الأسبوع" icon="coins-calendar" tone="money" />
          <BBig size={24} tone="money">
            {fmtMoney(sums.soon, currency)}
          </BBig>
        </BTile>
        <BTile tone="money" span={3}>
          <BTileHead label="متأخر" icon="bell" tone="money" />
          <BBig size={24} tone="money">
            {fmtMoney(sums.late, currency)}
          </BBig>
        </BTile>
      </BGrid>
    </View>
  );

  const sheet = (
    <Sheet visible={open} onClose={() => setOpen(false)} title="خطة تقسيط جديدة">
      <PatientPick value={pid} onChange={setPid} />
      <Field label="العنوان (اختياري)" value={title} onChangeText={setTitle} placeholder="تقسيط تقويم" />
      <Field label={`المبلغ الإجمالي (${currency})`} value={total} onChangeText={setTotal} keyboardType="numeric" />
      <Field label="عدد الدفعات (شهرية)" value={count} onChangeText={setCount} keyboardType="number-pad" />
      <DateField label="تاريخ أول دفعة" value={first} onChange={(v) => setFirst(v ?? first)} />
      <Button label="إنشاء الخطة" icon="checkmark" onPress={create} />
    </Sheet>
  );

  return (
    <BScreen
      title="الأقساط"
      subtitle={sums.late > 0 ? `متأخر: ${fmtMoney(sums.late, currency)}` : "لا متأخرات"}
      back
      scroll={false}
      stickyHeader={<BSearch value={q} onChange={setQ} />}
      stats={list.length > 0 ? [{ label: "مستحقة", value: sums.soonCount }, { label: "متأخرة", value: sums.lateCount }] : undefined}
      hero={{ label: "إجمالي المتبقي", value: fmtMoney(sums.rest, currency) }}
      cta={{ label: "+ خطة تقسيط جديدة", onPress: () => setOpen(true) }}
      overlay={sheet}
    >
      <FlatList
        data={list}
        key={wide ? "wide" : "narrow"}
        numColumns={wide ? 2 : 1}
        columnWrapperStyle={wide ? { gap: BS.gapLg, alignItems: "flex-start" } : undefined}
        keyExtractor={(x) => x.p.id}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 16, gap: BS.gapLg }}
        ListHeaderComponent={list.length > 0 ? header : null}
        ListEmptyComponent={q ? <BEmpty title="لا نتائج" /> : <BEmpty icon="coins-calendar" title="لا خطط تقسيط" hint="أنشئ خطة تقسيط لمريض" actionLabel="خطة جديدة" onAction={() => setOpen(true)} />}
        renderItem={({ item: { p, rest, late } }) => {
          const pt = byId.get(p.patientId);
          const lateSum = late.reduce((a, i) => a + i.amount, 0);
          return (
            <View style={{ flex: 1 }}>
            <BListCard title={pt?.name ?? "مريض محذوف"} onTitlePress={openPatient(pt)}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap", paddingBottom: 4 }}>
                <BSub numberOfLines={2}>
                  {p.title} • متبقٍ {rest.length} من {p.items.length}
                </BSub>
                {late.length ? <BPill label={`${late.length} متأخر`} tone="bad" /> : null}
              </View>
              {p.items.map((i, k) => {
                const isLate = !i.paidOn && i.due < today;
                return (
                  <BListRow
                    key={i.id}
                    title={`${k + 1}. ${fmtDateShort(i.due)}`}
                    value={fmtMoney(i.amount, currency)}
                    pill={i.paidOn ? "مسدَّد" : isLate ? "متأخر" : undefined}
                    pillTone={i.paidOn ? "good" : "bad"}
                    last={k === p.items.length - 1}
                    trailing={
                      i.paidOn ? (
                        <BBtn
                          label="تراجع"
                          variant="soft"
                          flex={false}
                          onPress={() =>
                            Alert.alert("التراجع عن السداد", "سيُحذف الدفع المرتبط من حساب المريض.", [
                              { text: "إلغاء", style: "cancel" },
                              { text: "تراجع", style: "destructive", onPress: () => unpay(p, i) },
                            ])
                          }
                        />
                      ) : (
                        <BBtn label="سدّد" icon="checkmark" flex={false} onPress={() => pay(p, i)} />
                      )
                    }
                  />
                );
              })}
              <View style={{ flexDirection: "row", gap: 6, paddingVertical: 8 }}>
                {late.length && waPhone(pt) ? (
                  <BBtn
                    label="تذكير واتساب"
                    icon="logo-whatsapp"
                    variant="good"
                    onPress={() => Linking.openURL(whatsappLink(waPhone(pt)!, waText("installment", { name: waName(pt), amount: fmtMoney(lateSum, currency), clinic: clinicName })))}
                  />
                ) : null}
                <BBtn
                  label="حذف الخطة"
                  icon="trash-outline"
                  variant="bad"
                  onPress={() =>
                    Alert.alert("حذف الخطة", "تُحذف الخطة فقط، أما الدفعات المسجلة فتبقى في حساب المريض.", [
                      { text: "إلغاء", style: "cancel" },
                      { text: "حذف", style: "destructive", onPress: () => removePlan(p.id) },
                    ])
                  }
                />
              </View>
            </BListCard>
            </View>
          );
        }}
      />
    </BScreen>
  );
}
