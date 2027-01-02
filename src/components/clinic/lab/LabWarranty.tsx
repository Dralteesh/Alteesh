// كفالة التاج (و5): سطر الحال + أزرار سريعة لتحديدها من تاريخ التركيب. تظهر للطلبات المركَّبة فقط.
import { View } from "react-native";
import { Chip } from "@/components/ui/Chip";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { fmtDateShort, todayISO } from "@/lib/common/dates";
import { WARRANTY_YEARS, warrantyFrom, warrantyInfo } from "@/lib/treatment/labFlow";
import type { LabOrder } from "@/types/extras";

type Props = { order: LabOrder; canEdit: boolean; onChange: (patch: Partial<LabOrder>) => void };

export function LabWarranty({ order, canEdit, onChange }: Props) {
  if (order.status !== "fitted") return null;
  const today = todayISO();
  const w = warrantyInfo(order, today);
  const base = order.fittedOn ?? today;
  const line =
    w.state === "none"
      ? "بلا كفالة مسجّلة"
      : w.state === "active"
        ? `كفالة حتى ${fmtDateShort(w.until!)} (باقي ${w.daysLeft} يوم)`
        : `انتهت الكفالة في ${fmtDateShort(w.until!)}`;
  return (
    <View className="mt-1">
      <Text className="text-xs" style={{ color: w.state === "expired" ? Clr.bad : w.state === "active" ? Clr.good : undefined }}>
        {line}
      </Text>
      {canEdit ? (
        <View className="flex-row flex-wrap gap-2 mt-1.5">
          {WARRANTY_YEARS.map((y) => (
            <Chip key={y} label={y === 1 ? "سنة" : y === 2 ? "سنتان" : `${y} سنوات`} selected={order.warrantyUntil === warrantyFrom(base, y)} onPress={() => onChange({ warrantyUntil: warrantyFrom(base, y) })} />
          ))}
          {w.state !== "none" ? <Chip label="إلغاء الكفالة" onPress={() => onChange({ warrantyUntil: undefined })} /> : null}
        </View>
      ) : null}
    </View>
  );
}
