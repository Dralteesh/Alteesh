import { useState } from "react";
import { Clr } from "@/design/ui";
import { B } from "@/design/bento";
import { Pressable } from "@/components/ui/Press";
import { Alert, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { itemTeeth } from "@/lib/treatment/clinicLink";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { fmtMoneyP } from "@/lib/security/privacy";
import { itemNet, PAY_COLOR, PAY_LABEL } from "@/lib/money/planFinance";
import { useClinic } from "@/store/clinic/useClinic";
import type { LabOrder } from "@/types/extras";
import { labStateOfItem } from "@/lib/treatment/labLink";
import { toISO } from "@/lib/common/dates";
import { effectiveDue, restLabel, sessionDates } from "@/lib/treatment/healing";
import type { PlanFin } from "@/lib/money/planFinance";
import type { PlanItem, TreatmentPlan } from "@/types";
import type { CostEdit } from "./types";
import { RestSheet } from "./RestFields";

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
  const sessions = useClinic((s) => s.sessions);
  const [restOpen, setRestOpen] = useState(false);
  const [more, setMore] = useState(false);
  const hasMore = canPlan && (!it.done || n < plan.items.length - 1);
  // المرحلة 4: الشفاء يحجب هذا البند إن كان السابق مباشرة منجزًا وله راحة (الخريطة تُبنى عند الحاجة فقط)
  const prevRest = !it.done && plan.items[n - 1]?.rest;
  const eff = prevRest ? effectiveDue(plan.items, n, sessionDates(sessions)) : { due: it.dueOn, fromRest: false, healing: null };
  const today = toISO(new Date());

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
        <Text w="bold" style={{ fontSize: 16, lineHeight: 24, textDecorationLine: it.done ? "line-through" : "none", opacity: it.done ? 0.6 : 1 }}>
          {n + 1}. {it.procedure}
          {itemTeeth(it).length ? ` • سن ${itemTeeth(it).join("،")}` : it.tooth ? ` • سن ${it.tooth}` : ""}
        </Text>
        <Pressable
          disabled={it.done || !canPlan}
          onPress={() => onEditCost({ itemId: it.id, text: it.cost ? String(Math.round(it.cost)) : "", disc: it.discount ? String(Math.round(it.discount)) : "", note: it.discountNote ?? "", done: it.done })}
          hitSlop={6}
        >
          <Text className="text-xs text-muted">
            {it.discount ? `${fmtMoneyP(it.cost, currency)} − ${fmtMoneyP(it.discount, currency)} = ` : ""}
            {fmtMoneyP(itemNet(it), currency)}
            {!it.done && canPlan ? " ✎" : ""}
            {it.dueOn && !it.done ? ` • مستهدف ${it.dueOn}` : ""}
            {it.discountNote ? ` • ${it.discountNote}` : ""}
          </Text>
        </Pressable>
        {eff.healing ? (
          <Text className="text-xs" style={{ color: eff.healing.until > today ? Clr.warnInk : Clr.good }}>
            {eff.healing.until > today
              ? `فترة شفاء حتى ${eff.healing.until} (راحة ${restLabel(eff.healing.from.rest!)} بعد «${eff.healing.from.procedure}»)`
              : "انتهت فترة الشفاء — جاهز للحجز"}
          </Text>
        ) : null}
        {canPlan && n < plan.items.length - 1 && (it.rest || more) ? (
          <Pressable onPress={() => setRestOpen(true)} hitSlop={6} accessibilityRole="button" className="self-start py-0.5">
            <Text className="text-xs" style={{ color: Clr.accent }}>{it.rest ? `راحة بعده: ${restLabel(it.rest)} ✎` : "+ فترة راحة بعده"}</Text>
          </Pressable>
        ) : it.rest ? (
          <Text className="text-xs text-muted">راحة بعده: {restLabel(it.rest)}</Text>
        ) : null}
        {restOpen ? <RestSheet itemId={it.id} current={it.rest} onClose={() => setRestOpen(false)} /> : null}
        {!it.done ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="احجز موعدًا لهذا البند"
            className="self-start flex-row items-center gap-1 rounded-full px-3 mt-1"
            style={{ minHeight: 36, backgroundColor: B.light }}
            hitSlop={6}
            onPress={() => router.push({ pathname: "/clinic/appointment-form", params: { patientId: patientId, planItemIds: it.id, teeth: itemTeeth(it).join(","), procedure: it.procedure, ...(eff.due ? { date: eff.due } : {}) } })}
          >
            <Ionicons name="calendar-outline" size={16} color={B.ink} />
            <Text w="semi" className="text-xs" style={{ color: B.ink }}>احجز</Text>
          </Pressable>
        ) : null}
        {more && canPlan && !it.done ? (
          <Pressable onPress={() => removePlanItem(plan.id, it.id)} accessibilityRole="button" className="self-start flex-row items-center gap-1 py-1 mt-1" hitSlop={6}>
            <Ionicons name="trash-outline" size={14} color={Clr.bad} />
            <Text className="text-xs" style={{ color: Clr.bad }}>حذف البند</Text>
          </Pressable>
        ) : null}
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
      {hasMore ? (
        <Pressable onPress={() => setMore((v) => !v)} accessibilityRole="button" accessibilityLabel="المزيد لهذا البند" accessibilityState={{ expanded: more }} style={{ minWidth: 40, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={more ? "chevron-up" : "ellipsis-horizontal"} size={20} color={Clr.soft} />
        </Pressable>
      ) : null}
    </View>
  );
}
