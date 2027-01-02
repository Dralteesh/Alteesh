import { View } from "react-native";
import { Chip } from "@/components/ui/Chip";
import { CurrencyCards, PlanStatusCard } from "@/components/clinic/reports/ReportExtras";
import { currencySummary, planStatusReport } from "@/lib/money/reportBreakdown";
import type { useReportScope } from "@/hooks/money/useReportScope";

type Props = { scope: ReturnType<typeof useReportScope>; from: string; to: string; currency: string; seesProfit: boolean };

export function ReportExtras({ scope, from, to, currency, seesProfit }: Props) {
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
      <CurrencyCards rows={currencySummary(scope, { from, to })} currency={currency} seesProfit={seesProfit} />
      <PlanStatusCard rows={planStatusReport(scope.plans)} currency={currency} />
    </View>
  );
}
