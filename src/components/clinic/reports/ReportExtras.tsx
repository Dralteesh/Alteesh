import { View } from "react-native";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { fmtUsd } from "@/lib/money/currency";
import { fmtMoney } from "@/lib/common/format";
import type { CurrencyRow, PlanStatusRow } from "@/lib/money/reportBreakdown";

/** «بالدولار» يُعرض بالدولار، وغيره بعملة العيادة */
export const curMoney = (cur: CurrencyRow["cur"], v: number, currency: string): string => (cur === "USD" ? fmtUsd(v) : fmtMoney(v, currency));
export const curTitle = (cur: CurrencyRow["cur"], currency: string): string => (cur === "USD" ? "بالدولار" : `بـ${currency}`);

/** سطر «اسم ... قيمة» مشترك */
function Line({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View className="flex-row justify-between py-1">
      <Text className="text-sm text-muted">{label}</Text>
      <Text w="semi" className="text-sm" style={{ color: color ?? Clr.ink, fontVariant: ["tabular-nums"] }}>
        {value}
      </Text>
    </View>
  );
}

/** ملخص مالي منفصل لكل عملة (لا يُجمع الدولار مع عملة العيادة) */
export function CurrencyCards({ rows, currency, seesProfit }: { rows: CurrencyRow[]; currency: string; seesProfit: boolean }) {
  return (
    <>
      <SectionHeader title="الملخص المالي لكل عملة" />
      {rows.map((r) => (
        <Card key={r.cur} className="mb-2">
          <Text w="bold" className="mb-1">
            {curTitle(r.cur, currency)}
          </Text>
          <Line label="المقبوض (مستلم)" value={curMoney(r.cur, r.collected, currency)} color={Clr.good} />
          {r.refunds > 0 ? <Line label="منه استردادات" value={curMoney(r.cur, r.refunds, currency)} /> : null}
          {r.pending !== 0 ? <Line label="معلّقة (لم تُستلم)" value={curMoney(r.cur, r.pending, currency)} color={Clr.warnInk} /> : null}
          <Line label="المستحق (جلسات)" value={curMoney(r.cur, r.charged, currency)} />
          {seesProfit ? (
            <>
              <Line label="المصاريف" value={curMoney(r.cur, r.expenses, currency)} />
              <Line label="الصافي" value={curMoney(r.cur, r.net, currency)} color={r.net >= 0 ? Clr.good : Clr.bad} />
            </>
          ) : null}
        </Card>
      ))}
    </>
  );
}

/** عدد الخطط وقيمتها حسب الحالة */
export function PlanStatusCard({ rows, currency }: { rows: PlanStatusRow[]; currency: string }) {
  const any = rows.some((r) => r.count > 0);
  return (
    <>
      <SectionHeader title="الخطط حسب الحالة" />
      <Card>
        {!any ? (
          <Text className="text-sm text-muted text-center py-4">لا خطط علاج</Text>
        ) : (
          rows.map((r) => (
            <View key={r.status} className="flex-row justify-between py-1.5 border-b border-line">
              <Text w="semi" className="text-sm">
                {r.label} <Text className="text-xs text-muted">({r.count})</Text>
              </Text>
              <Text className="text-sm" style={{ fontVariant: ["tabular-nums"] }}>
                {fmtMoney(r.total, currency)}
                {r.status === "active" && r.total > 0 ? <Text className="text-xs text-muted"> • منجز {fmtMoney(r.done, currency)}</Text> : null}
              </Text>
            </View>
          ))
        )}
      </Card>
    </>
  );
}
