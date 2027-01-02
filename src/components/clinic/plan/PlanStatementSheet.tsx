import { View } from "react-native";
import { Clr } from "@/design/ui";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { fmtMoneyP } from "@/lib/security/privacy";
import { planStatement, STATE_LABEL, type StatementState } from "@/lib/money/itemStatement";
import type { PlanFin } from "@/lib/money/planFinance";
import { useExtras } from "@/store/clinic/useExtras";

const TONE: Record<StatementState, { fg: string; bg: string }> = {
  owed: { fg: Clr.badInk, bg: Clr.badBg },
  settled: { fg: Clr.goodInk, bg: Clr.goodBg },
  prepaid: { fg: Clr.infoInk, bg: Clr.bgSoft },
  pending: { fg: Clr.mute, bg: Clr.bgSoft },
};

/** و2: كشف حساب الخطة بندًا بندًا: المبلغ والمدفوع والمتبقي وحالة الإنجاز والفوترة. عرض فقط */
export function PlanStatementSheet({ f, currency, visible, onClose }: { f: PlanFin | undefined; currency: string; visible: boolean; onClose: () => void }) {
  const invoices = useExtras((s) => s.invoices);
  const st = f && visible ? planStatement(f, invoices) : null;
  const m = (n: number) => fmtMoneyP(n, currency);
  return (
    <Sheet visible={visible} onClose={onClose} title="كشف حساب الخطة">
      {st && f ? (
        <>
          <Text w="bold">{f.plan.title}</Text>
          <View className="rounded-2xl p-3 my-2" style={{ backgroundColor: Clr.bgSoft }}>
            <Text className="text-sm">
              المنجز {st.totals.doneCount}/{st.totals.count} بقيمة <Text w="bold" className="text-sm">{m(st.totals.doneNet)}</Text>
            </Text>
            <Text className="text-sm">
              المدفوع <Text w="bold" className="text-sm" style={{ color: Clr.good }}>{m(st.totals.paid)}</Text> • المتبقي من الخطة <Text w="bold" className="text-sm">{m(st.totals.remaining)}</Text>
            </Text>
            <Text className="text-sm">
              مستحق عن المنجز <Text w="bold" className="text-sm" style={{ color: st.totals.owedForDone > 0 ? Clr.bad : Clr.good }}>{m(st.totals.owedForDone)}</Text>
              {st.totals.prepaid > 0 ? ` • مدفوع مقدمًا ${m(st.totals.prepaid)}` : ""}
            </Text>
            {st.totals.uninvoicedDone > 0 ? <Text className="text-xs text-muted mt-1">منجز غير مفوتَر {m(st.totals.uninvoicedDone)}</Text> : null}
          </View>
          {st.rows.map((r) => (
            <View key={r.id} className="py-2 border-t border-line">
              <View className="flex-row items-center gap-2">
                <Text w="semi" className="flex-1">{r.label}</Text>
                <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: TONE[r.state].bg }}>
                  <Text w="semi" className="text-xs" style={{ color: TONE[r.state].fg }}>{STATE_LABEL[r.state]}</Text>
                </View>
              </View>
              <Text className="text-xs text-muted mt-0.5">
                المبلغ {m(r.net)} • مدفوع {m(r.paid)} • متبقٍّ {m(r.remaining)}
                {r.done ? (r.invoiced ? " • مفوتَر" : " • غير مفوتَر") : ""}
              </Text>
            </View>
          ))}
          <Text className="text-xs text-muted mt-2">الدفعات تُوزَّع على البنود بترتيبها في الخطة، كما في شارات الدفع.</Text>
        </>
      ) : null}
    </Sheet>
  );
}
