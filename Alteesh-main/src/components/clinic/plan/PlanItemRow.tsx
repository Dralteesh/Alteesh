import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { Alert, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { itemTeeth } from "@/lib/clinicLink";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { fmtMoneyP } from "@/lib/privacy";
import { itemNet, PAY_COLOR, PAY_LABEL } from "@/lib/planFinance";
import { useClinic } from "@/store/useClinic";
import type { LabOrder } from "@/types/extras";
import { labStateOfItem } from "@/lib/labLink";
import { toISO } from "@/lib/dates";
import { restLabel } from "@/lib/healing";
import type { PlanFin } from "@/lib/planFinance";
import type { PlanItem, TreatmentPlan } from "@/types";
import type { CostEdit } from "./types";

type Props = {
  plan: TreatmentPlan;
  it: PlanItem;
  n: number;
  f: PlanFin | undefined;
  patientId: string;
  currency: string;
  canPlan: boolean;
  /** هـ3: طلبات مخبر المريض (فارغة لمن لا يملك صلاحية المخبر فلا تُعرض حالتها) */
  labOrders?: LabOrder[];
  onDone: (planId: string, itemId: string) => void;
  onEditCost: (c: CostEdit) => void;
};

export function PlanItemRow({ plan, it, n, f, patientId, currency, canPlan, labOrders, onDone, onEditCost }: Props) {
  const router = useRouter();
  const undoPlanItem = useClinic((s) => s.undoPlanItem);
  const removePlanItem = useClinic((s) => s.removePlanItem);
  const green = TYPE_META.private.hex;

  return (
    <View className="flex-row items-center gap-3 py-2 border-t border-line">
      <Pressable
        disabled={!canPlan}
        onPress={() => {
          if (it.done) {
            Alert.alert("التراجع عن الإنجاز", "ستُحذف الجلسة التي أُنشئت لهذا البند من حساب المريض.", [
              { text: "إلغاء", style: "cancel" },
              { text: "تراجع", style: "destructive", onPress: () => undoPlanItem(plan.id, it.id) },
            ]);
          } else {
            onDone(plan.id, it.id);
          }
        }}
        hitSlop={8}
      >
        <Ionicons
          name={it.done ? "checkmark-circle" : "ellipse-outline"}
          size={26}
          color={it.done ? green : Clr.faint}
        />
      </Pressable>
      <View className="flex-1">
        <Text w="semi" style={{ textDecorationLine: it.done ? "line-through" : "none", opacity: it.done ? 0.6 : 1 }}>
          {n + 1}. {it.procedure}
          {itemTeeth(it).length ? ` • سن ${itemTeeth(it).join("،")}` : it.tooth ? ` • سن ${it.tooth}` : ""}
        </Text>
        <Pressable
          disabled={it.done || !canPlan}
          onPress={() => onEditCost({ itemId: it.id, text: it.cost ? String(Math.round(it.cost)) : "", disc: it.discount ? String(Math.round(it.discount)) : "", note: it.discountNote ?? "", done: it.done, restN: it.rest ? String(it.rest.n) : "", restU: it.rest?.unit ?? "w" })}
          hitSlop={6}
        >
          <Text className="text-xs text-muted">
            {it.discount ? `${fmtMoneyP(it.cost, currency)} − ${fmtMoneyP(it.discount, currency)} = ` : ""}
            {fmtMoneyP(itemNet(it), currency)}
            {!it.done && canPlan ? " ✎" : ""}
            {it.dueOn && !it.done ? ` • مستهدف ${it.dueOn}` : ""}
            {it.discountNote ? ` • ${it.discountNote}` : ""}
            {it.rest ? ` • راحة ${restLabel(it.rest)}` : ""}
          </Text>
        </Pressable>
        {(() => {
          const st = f?.items.get(it.id);
          if (!st || itemNet(it) <= 0) return null;
          return (
            <View className="self-start rounded-full px-2 py-0.5 mt-1" style={{ backgroundColor: PAY_COLOR[st.status].bg }}>
              <Text w="semi" className="text-[11px]" style={{ color: PAY_COLOR[st.status].fg }}>
                {PAY_LABEL[st.status]}
                {st.status === "partial" ? ` ${fmtMoneyP(st.paid, currency)}` : ""}
              </Text>
            </View>
          );
        })()}
        {(() => {
          const lab = labOrders?.length ? labStateOfItem(it.id, labOrders, toISO(new Date())) : undefined;
          if (!lab) return null;
          return (
            <Pressable
              onPress={() => router.push({ pathname: "/clinic/lab", params: { patientId } } as never)}
              hitSlop={6}
              accessibilityRole="button"
              className="self-start flex-row items-center gap-1 rounded-full px-2 py-0.5 mt-1"
              style={{ backgroundColor: Clr.tint(lab.late ? "#FEE2E2" : "#E0F2FE") }}
            >
              <Ionicons name="flask-outline" size={12} color={lab.late ? Clr.bad : Clr.accent} />
              <Text w="semi" className="text-[11px]" style={{ color: lab.late ? Clr.bad : Clr.accent }}>
                المخبر: {lab.label}{lab.late ? " • متأخر" : ""}
              </Text>
            </Pressable>
          );
        })()}
      </View>
      {!it.done ? (
        <Pressable
          hitSlop={10}
          onPress={() => router.push({ pathname: "/clinic/appointment-form", params: { patientId: patientId, planItemIds: it.id, teeth: itemTeeth(it).join(","), procedure: it.procedure, ...(it.dueOn ? { date: it.dueOn } : {}) } })}
        >
          <Ionicons name="calendar-outline" size={20} color={green} />
        </Pressable>
      ) : null}
      {canPlan && !it.done ? (
        <Pressable hitSlop={10} onPress={() => removePlanItem(plan.id, it.id)}>
          <Ionicons name="close" size={18} color={Clr.faint} />
        </Pressable>
      ) : null}
    </View>
  );
}
