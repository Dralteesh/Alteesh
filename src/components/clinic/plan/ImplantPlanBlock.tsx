import { useMemo, useState } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Pressable } from "@/components/ui/Press";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { Clr, UI } from "@/design/ui";
import { fmtMoney, parseAmount, toWesternDigits } from "@/lib/common/format";
import { IMPLANT_PLAN_PREFIX, PLAN_STAGES, implantPlanItems, implantPlanRows, implantPlanTitle, isImplantPlan, releasedDue, splitByPct } from "@/lib/dental/implantPlan";
import { patientPlanFinance } from "@/lib/money/planFinance";
import { toast } from "@/store/ui/useToast";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";

/**
 * ج7: الخطة المالية للزرعة بمراحل (قسم «زرع» بملف المريض). كل مرحلة حصة من السعر؛ إنجاز المرحلة (إنهاء زيارتها)
 * يحرّر حصتها «مستحقة»، والدفعات تُوزَّع على المراحل بالترتيب. تُنشأ كخطة علاج عادية فتظهر في «الخطط» أيضًا.
 */
export function ImplantPlanBlock({ patientId, tooth, hex }: { patientId: string; tooth?: string; hex: string }) {
  const currency = useSettings((s) => s.currency);
  const plans = useClinic((s) => s.plans);
  const payments = useClinic((s) => s.payments);
  const expenses = useClinic((s) => s.expenses);
  const addPlan = useClinic((s) => s.addPlan);
  const [open, setOpen] = useState(false);
  const [total, setTotal] = useState("");
  const [toothTxt, setToothTxt] = useState(tooth ?? "");

  const mine = useMemo(() => patientPlanFinance(plans, payments, expenses, patientId).plans.filter((f) => isImplantPlan(f.plan)), [plans, payments, expenses, patientId]);
  const amount = total.trim() ? parseAmount(toWesternDigits(total)) : 0;
  const parts = amount > 0 ? splitByPct(amount, PLAN_STAGES.map((s) => s.pct)) : [];

  const create = () => {
    if (!(amount > 0)) return toast("اكتب سعر الزرعة الكلي بمبلغ أكبر من صفر.", "warn");
    addPlan(patientId, implantPlanTitle(toothTxt), implantPlanItems(amount, toothTxt));
    setOpen(false);
    setTotal("");
    toast("أُنشئت خطة الزرع المالية بمراحل.", "success");
  };

  return (
    <View className="mb-2" style={{ gap: 4 }}>
      <Text w="semi" className="text-xs mb-1">
        الخطة المالية للزرعة
      </Text>
      {mine.length === 0 ? <Text className="text-sm text-muted mb-1">لا خطة مالية للزرعة بعد: قسّم السعر على المراحل لتتحرر كل دفعة عند إنهاء مرحلتها.</Text> : null}
      {mine.map((f) => {
        const rows = implantPlanRows(f);
        const due = releasedDue(f);
        return (
          <View key={f.plan.id} className="mb-2">
            <Text w="semi" className="text-sm">
              {f.plan.title} • {fmtMoney(f.net, currency)}
            </Text>
            {rows.map((r) => (
              <View key={r.id} className="flex-row items-center gap-2">
                <Ionicons name={r.status === "paid" ? "checkmark-circle" : r.done ? "radio-button-on" : "ellipse-outline"} size={15} color={r.status === "paid" ? hex : r.done ? Clr.warn : Clr.mute} />
                <Text className="text-sm flex-1" style={{ color: r.done ? Clr.text2 : Clr.mute }}>
                  {r.stage}
                </Text>
                <Text className="text-xs" style={{ color: r.status === "paid" ? hex : Clr.mute }}>
                  {fmtMoney(r.net, currency)} • {r.status === "paid" ? "مدفوعة" : r.status === "partial" ? `مدفوع ${fmtMoney(r.paid, currency)}` : r.done ? "مستحقة" : "لم تُنجَز"}
                </Text>
              </View>
            ))}
            <Text className="text-xs mt-1" style={{ color: due > 0 ? Clr.bad : Clr.mute }}>
              {due > 0 ? `مستحق الآن (مراحل منجزة غير مدفوعة): ${fmtMoney(due, currency)}` : "لا مستحق الآن"} • المتبقي الكلي {fmtMoney(f.remaining, currency)}
            </Text>
          </View>
        );
      })}
      <Pressable onPress={() => setOpen(true)} className="flex-row items-center gap-1.5 self-start px-3 py-1.5 mt-1" style={{ borderRadius: UI.r.pill, backgroundColor: Clr.bgSoft }}>
        <Ionicons name="wallet-outline" size={15} color={Clr.text2} />
        <Text w="semi" className="text-xs">
          {mine.length ? "خطة مالية لزرعة أخرى" : "إنشاء خطة مالية بمراحل"}
        </Text>
      </Pressable>

      <Sheet visible={open} onClose={() => setOpen(false)} title="خطة الزرع المالية">
        <Field label={`السعر الكلي للزرعة (${currency})`} value={total} onChangeText={setTotal} keyboardType="numeric" />
        <Field label="رقم السن (اختياري)" value={toothTxt} onChangeText={setToothTxt} keyboardType="number-pad" />
        <Text className="text-xs text-muted mb-1">توزيع المراحل (يُعدَّل لاحقًا من الخطة):</Text>
        {PLAN_STAGES.map((s, i) => (
          <View key={s.stage} className="flex-row justify-between mb-0.5">
            <Text className="text-sm">
              {s.stage} ({s.pct}%)
            </Text>
            <Text className="text-sm">{parts.length ? fmtMoney(parts[i], currency) : "—"}</Text>
          </View>
        ))}
        <View className="h-2" />
        <Button label="إنشاء الخطة" icon="checkmark" type="private" onPress={create} />
        <Text className="text-xs text-muted mt-2">عنوان الخطة يبدأ بـ«{IMPLANT_PLAN_PREFIX}»؛ لا تغيّره كي تبقى مرحلية.</Text>
      </Sheet>
    </View>
  );
}
