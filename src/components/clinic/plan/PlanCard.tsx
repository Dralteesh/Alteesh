import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useState } from "react";
import { Alert, Platform, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useExtras } from "@/store/clinic/useExtras";
import { useRole } from "@/hooks/clinic/useRole";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { addDays, toISO } from "@/lib/common/dates";
import { fmtMoneyP } from "@/lib/security/privacy";
import { type MoneyTarget } from "@/components/clinic/money/EditMoneySheet";
import { buildItems } from "@/lib/money/installments";
import { useClinic } from "@/store/clinic/useClinic";
import type { PlanFin } from "@/lib/money/planFinance";
import { MANUAL_STATUSES, PLAN_STATUS_LABEL, planStatus } from "@/lib/treatment/planStatus";
import type { PlanStatus } from "@/types";
import type { Patient, TreatmentPlan } from "@/types";
import type { CostEdit } from "./types";
import { PlanApprovalRow } from "./PlanApprovalRow";
import { approvalState } from "@/lib/treatment/planApproval";
import { planConsentState } from "@/lib/treatment/planConsent";
import { PlanConsentSheet } from "./PlanConsentSheet";
import { PlanItemRow } from "./PlanItemRow";
import { PlanStatementSheet } from "./PlanStatementSheet";
import { PlanTimeline } from "./PlanTimeline";

type Props = {
  /** بند يُميَّز بإطار (القادم من طلب المخبر) */
  focusItemId?: string;
  plan: TreatmentPlan;
  f: PlanFin | undefined;
  patient: Patient;
  currency: string;
  canPlan: boolean;
  canExp: boolean;
  expanded: boolean;
  onToggleMore: () => void;
  onPay: () => void;
  onDiscount: () => void;
  onExpense: () => void;
  onPackage: () => void;
  onSaveTemplate: () => void;
  onAddItem: () => void;
  onDone: (planId: string, itemId: string) => void;
  onEditCost: (c: CostEdit) => void;
  onEditMoney: (t: MoneyTarget) => void;
};

export function PlanCard({ focusItemId, plan, f, patient, currency, canPlan, canExp, expanded, onToggleMore, onPay, onDiscount, onExpense, onPackage, onSaveTemplate, onAddItem, onDone, onEditCost, onEditMoney }: Props) {
  const router = useRouter();
  const payments = useClinic((s) => s.payments);
  const removePlan = useClinic((s) => s.removePlan);
  const updatePlan = useClinic((s) => s.updatePlan);
  const installPlans = useExtras((s) => s.installPlans);
  const allLabs = useExtras((s) => s.labOrders);
  const { can } = useRole();
  // هـ3: حالة المخبر لكل بند، لمن يملك صلاحية المخبر فقط
  const labOrders = can("clinic_lab_orders") ? allLabs.filter((o) => o.patientId === patient.id && !!o.planItemId) : undefined;
  const addInstallPlan = useExtras((s) => s.addInstallPlan);
  const green = TYPE_META.private.hex;
  const [statement, setStatement] = useState(false);
  const [timeline, setTimeline] = useState(false);
  const [consent, setConsent] = useState(false);

  const total = f?.net ?? 0;
  const done = plan.items.filter((i) => i.done);
  const doneCost = f?.doneNet ?? 0;
  const pct = plan.items.length ? Math.round((done.length / plan.items.length) * 100) : 0;
  const planPays = payments.filter((x) => x.planId === plan.id);
  const planPaid = f?.paid ?? 0;
  const st = planStatus(plan);
  const stColor: Record<PlanStatus, { bg: string; fg: string }> = {
    draft: { bg: Clr.bgSoft, fg: Clr.mute },
    approved: { bg: Clr.accentBg, fg: Clr.accent },
    active: { bg: Clr.warnBg, fg: Clr.warnInk },
    done: { bg: Clr.goodBg, fg: Clr.goodInk },
    cancelled: { bg: Clr.badBg, fg: Clr.bad },
  };
  const pickStatus = () =>
    Alert.alert(
      "حالة الخطة",
      "«قيد التنفيذ» و«منتهية» تُحسبان تلقائيًا من البنود المنجزة.",
      [
        ...MANUAL_STATUSES.map((s) => ({ text: PLAN_STATUS_LABEL[s], onPress: () => updatePlan(plan.id, { status: s }) })),
        ...(Platform.OS === "android" ? [] : [{ text: "إلغاء", style: "cancel" as const }]),
      ],
      { cancelable: true },
    );

  return (
    <Card className="mb-4">
      <View className="flex-row items-center justify-between">
        <Text w="bold" className="flex-1">
          {plan.title}
        </Text>
        <Pressable
          disabled={!canPlan}
          onPress={pickStatus}
          accessibilityRole="button"
          accessibilityLabel={`حالة الخطة: ${PLAN_STATUS_LABEL[st]}`}
          hitSlop={8}
          style={{ backgroundColor: stColor[st].bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, marginStart: 8, marginEnd: 0 }}
        >
          <Text w="semi" className="text-xs" style={{ color: stColor[st].fg }}>
            {PLAN_STATUS_LABEL[st]}
          </Text>
        </Pressable>
      </View>
      <Text className="text-xs text-muted mt-1">
        {done.length}/{plan.items.length} منجز • الصافي {fmtMoneyP(total, currency)}{f && f.discount > 0 ? ` (خصم ${fmtMoneyP(f.discount, currency)})` : ""} • المنجز {fmtMoneyP(doneCost, currency)}
      </Text>
      <View className="h-2 rounded-full bg-slate-100 mt-2 mb-3 overflow-hidden">
        <View style={{ width: `${pct}%`, height: 8, backgroundColor: green }} />
      </View>
      <View className="flex-row items-center gap-3 mb-2">
        <View className="flex-1">
          <Text className="text-xs text-muted">
            المدفوع لهذه الخطة <Text w="bold" className="text-xs" style={{ color: Clr.good }}>{fmtMoneyP(planPaid, currency)}</Text> • المتبقي من قيمتها{" "}
            <Text w="bold" className="text-xs" style={{ color: total - planPaid > 0 ? Clr.bad : Clr.good }}>{fmtMoneyP(Math.max(0, total - planPaid), currency)}</Text>
          </Text>
        </View>
        <Button
          small
          label="دفعة"
          icon="cash-outline"
          variant="soft"
          type="private"
          onPress={() => {
            const a = approvalState(plan);
            if (a === "valid" || planConsentState(plan) === "valid") return onPay();
            Alert.alert("الخطة غير موقّعة", a === "stale" ? "تعدّلت الخطة بعد توقيع المريض." : "لم يوقّع المريض على هذه الخطة بعد.", [
              { text: "إلغاء", style: "cancel" },
              { text: "تسجيل الدفعة", onPress: onPay },
            ]);
          }}
        />
      </View>
      {plan.items.map((it, n) => (
        <View key={it.id} style={it.id === focusItemId ? { borderWidth: 2, borderColor: Clr.accent, borderRadius: 12, paddingHorizontal: 6 } : undefined}>
          <PlanItemRow plan={plan} it={it} n={n} f={f} patientId={patient.id} currency={currency} canPlan={canPlan} labOrders={labOrders} onDone={onDone} onEditCost={onEditCost} />
        </View>
      ))}
      {canPlan ? (
      <View className="mt-2">
        <Button
          label="إضافة بند"
          icon="add"
          variant="soft"
          small
          onPress={onAddItem}
        />
      </View>
      ) : null}
      {/* الإجراءات الثانوية مطويّة حتى لا تتكدّس الأزرار؛ دفعة وبنود الخطة تبقى ظاهرة */}
      <Pressable
        onPress={() => onToggleMore()}
        accessibilityRole="button"
        accessibilityState={{ expanded: expanded }}
        className="flex-row items-center gap-1 mt-2 self-start py-2"
      >
        <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={16} color={Clr.accent} />
        <Text w="semi" className="text-sm" style={{ color: Clr.accent }}>
          {expanded ? "إخفاء الإجراءات" : "المزيد"}
        </Text>
      </Pressable>
      {expanded ? (
      <View>
      <PlanApprovalRow plan={plan} patient={patient} currency={currency} canSign={canPlan} />
      {f && f.expenses > 0 && can("@analytics") ? (
        <Text className="text-xs text-muted mb-1">
          مصاريف الخطة {fmtMoneyP(f.expenses, currency)} • الربح {fmtMoneyP(f.profit, currency)}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2 mb-2">
        {canPlan ? (
        <Button
          small
          label="خصم"
          icon="pricetag-outline"
          variant="outline"
          onPress={onDiscount}
        />
        ) : null}
        {canExp ? (
        <Button
          small
          label="مصروف"
          icon="flask-outline"
          variant="outline"
          onPress={onExpense}
        />
        ) : null}
        {f && f.remaining > 0 ? (
          <Button
            small
            label="تقسيط المتبقي"
            icon="calendar-outline"
            variant="outline"
            onPress={() => router.push({ pathname: "/clinic/installments", params: { patientId: patient.id, planId: plan.id, amount: String(Math.round(f.remaining)), title: plan.title } } as never)}
          />
        ) : null}
        {canPlan ? <Button small label="حزمة" icon="gift-outline" variant="outline" onPress={onPackage} /> : null}
        {canPlan && plan.items.length > 0 ? <Button small label="حفظ كقالب" icon="bookmark-outline" variant="outline" onPress={onSaveTemplate} /> : null}
        {canPlan && plan.items.length > 0 ? <Button small label="موافقة على الأسعار" icon="shield-checkmark-outline" variant="outline" onPress={() => setConsent(true)} /> : null}
        <Button small label="كشف البنود" icon="list-outline" variant="outline" onPress={() => setStatement(true)} />
        {plan.items.length > 1 ? <Button small label={timeline ? "إخفاء الخط الزمني" : "الخط الزمني"} icon="git-commit-outline" variant="outline" onPress={() => setTimeline((v) => !v)} /> : null}
        <Button small label="فاتورة" icon="receipt-outline" variant="outline" onPress={() => router.push({ pathname: "/clinic/invoices", params: { patientId: patient.id, planId: plan.id } } as never)} />
      </View>
      {f && f.remaining > 0 && !installPlans.some((x) => x.treatmentPlanId === plan.id) ? (
        <View className="rounded-xl bg-slate-50 border border-line p-3 mb-2">
          <Text className="text-xs text-muted mb-2">اقتراح: قسّط المتبقي {fmtMoneyP(f.remaining, currency)} على 3 أقساط شهرية، وتُسجَّل دفعاتها على هذه الخطة.</Text>
          <View className="self-start">
            <Button
              small
              label="أنشئ 3 أقساط"
              icon="calendar-outline"
              variant="soft"
              type="private"
              onPress={() =>
                addInstallPlan({
                  patientId: patient.id,
                  title: `تقسيط: ${plan.title}`,
                  items: buildItems(Math.round(f.remaining), 3, addDays(toISO(new Date()), 30)),
                  treatmentPlanId: plan.id,
                })
              }
            />
          </View>
        </View>
      ) : null}
      {planPays.map((x) => (
        <Pressable
          key={x.id}
          onPress={() => onEditMoney({ kind: "payment", id: x.id })}
          className="flex-row items-center justify-between py-1"
        >
          <Text className="text-xs text-muted">
            {x.date}
            {x.note ? ` • ${x.note}` : ""}
          </Text>
          <Text w="semi" className="text-xs" style={{ color: Clr.good }}>
            {x.amount < 0 ? "−" : "+"}{fmtMoneyP(Math.abs(x.amount), currency)}
          </Text>
        </Pressable>
      ))}

      {canPlan ? (
        <View className="self-start mb-2">
          <Button small label="حذف الخطة" icon="trash-outline" variant="outline" onPress={() =>
            Alert.alert("حذف الخطة", "تُحذف الخطة فقط، أما الجلسات التي أُنجزت منها فتبقى في حساب المريض.", [
              { text: "إلغاء", style: "cancel" },
              { text: "حذف", style: "destructive", onPress: () => removePlan(plan.id) },
            ])
          } />
        </View>
      ) : null}
      </View>
      ) : null}
      {timeline ? <PlanTimeline plan={plan} /> : null}
      <PlanStatementSheet f={f} currency={currency} visible={statement} onClose={() => setStatement(false)} />
      <PlanConsentSheet plan={consent ? plan : null} patient={patient} onClose={() => setConsent(false)} />
    </Card>
  );
}
