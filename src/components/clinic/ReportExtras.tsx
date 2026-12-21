import { View } from "react-native";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Text } from "@/components/ui/Text";
import type { useReportScope } from "@/hooks/useReportScope";
import { fmtUsd } from "@/lib/currency";
import { fmtMoney } from "@/lib/format";
import { PLAN_STATUS_LABEL, planStatusCounts } from "@/lib/planStatus";
import { currencySplit } from "@/lib/reportScope";
import type { PlanStatus } from "@/types";

type Props = { scope: ReturnType<typeof useReportScope>; from: string; to: string; currency: string };

export function ReportExtras({ scope, from, to, currency }: Props) {
  const c = currencySplit(scope.payments, from, to);
  const counts = planStatusCounts(scope.plans);
  return (
    <View className="mt-3">
      {scope.doctors.length ? (
        <View className="flex-row flex-wrap gap-2 mb-2">
          <Chip label="كل الأطباء" selected={!scope.doctor} onPress={() => scope.setDoctor(null)} />
          {scope.doctors.map((d) => (
            <Chip key={d.id} label={d.name} selected={scope.doctor === d.id} onPress={() => scope.setDoctor(d.id)} />
          ))}
        </View>
      ) : null}
      <Card className="mb-2">
        <Text w="bold">المقبوض حسب العملة</Text>
        <Text className="text-sm">{currency}: {fmtMoney(c.local, currency)}</Text>
        <Text className="text-sm">دولار: {fmtUsd(c.usd)}</Text>
      </Card>
      <Card className="mb-2">
        <Text w="bold">الخطط حسب الحالة (كل الفترات)</Text>
        {(Object.keys(counts) as PlanStatus[]).map((k) => (
          <Text key={k} className="text-sm">{PLAN_STATUS_LABEL[k]}: {counts[k]}</Text>
        ))}
      </Card>
    </View>
  );
}
