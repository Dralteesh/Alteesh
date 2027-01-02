// جدول المخزون (ويندوز): يُستعمل في الشكلين الكلاسيكي وbento. Enter = تعديل المادة، Ctrl+M = حركة (وارد/صرف/جرد).
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { fmtMoney } from "@/lib/common/format";
import type { InventoryItem } from "@/types";

type Props = {
  rows: InventoryItem[];
  currency: string;
  /** من يحق له التعديل والحركات؛ بدونه يُعرض الجدول للقراءة فقط */
  canWrite: boolean;
  onEdit: (i: InventoryItem) => void;
  onMove: (i: InventoryItem) => void;
};

/** 0 نفد، 1 منخفض، 2 متوفر (للفرز: الأحوج أولًا) */
const rank = (i: InventoryItem) => (i.quantity <= 0 ? 0 : i.quantity <= i.minQuantity ? 1 : 2);
const STATE = [
  { label: "نفد", color: Clr.badInk, bg: Clr.badBg },
  { label: "منخفض", color: Clr.warnInk, bg: Clr.warnBg },
  { label: "متوفر", color: Clr.goodInk, bg: Clr.goodBg },
] as const;

export function InventoryTable({ rows, currency, canWrite, onEdit, onMove }: Props) {
  const columns: Column<InventoryItem>[] = [
    { key: "name", title: "المادة", flex: 2, sort: (i) => i.name, render: (i) => <Text w="semi" numberOfLines={1} style={i.active ? undefined : { opacity: 0.5 }}>{i.active ? i.name : `${i.name} (معطّلة)`}</Text> },
    { key: "qty", title: "الكمية", width: 130, sort: (i) => i.quantity, firstDir: "asc", render: (i) => <Text style={{ fontVariant: ["tabular-nums"] }}>{`${i.quantity} ${i.unit}`}</Text> },
    { key: "min", title: "الحد الأدنى", width: 100, sort: (i) => i.minQuantity, render: (i) => <Text className="text-sm text-muted" style={{ fontVariant: ["tabular-nums"] }}>{i.minQuantity}</Text> },
    {
      key: "state",
      title: "الحالة",
      width: 100,
      sort: rank,
      render: (i) => {
        const s = STATE[rank(i)];
        return (
          <View style={{ alignSelf: "flex-start", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: s.bg }}>
            <Text w="semi" className="text-xs" style={{ color: s.color }}>{s.label}</Text>
          </View>
        );
      },
    },
    { key: "cost", title: "تكلفة الوحدة", width: 120, sort: (i) => i.unitCost, firstDir: "desc", render: (i) => <Text className="text-sm" style={{ fontVariant: ["tabular-nums"] }}>{i.unitCost ? fmtMoney(i.unitCost, currency) : "—"}</Text> },
    { key: "value", title: "القيمة", width: 130, sort: (i) => i.quantity * i.unitCost, firstDir: "desc", render: (i) => <Text w="bold" style={{ fontVariant: ["tabular-nums"] }}>{fmtMoney(i.quantity * i.unitCost, currency)}</Text> },
    {
      key: "actions",
      title: "",
      width: 40,
      render: (i) =>
        canWrite ? (
          <Pressable hitSlop={8} accessibilityLabel={`حركة (وارد / صرف / جرد) — ${i.name}`} onPress={() => onMove(i)}>
            <Ionicons name="swap-vertical" size={18} color={Clr.ink} />
          </Pressable>
        ) : null,
    },
  ];
  return (
    <DataTable
      rows={rows}
      rowKey={(i) => i.id}
      columns={columns}
      onOpen={canWrite ? onEdit : undefined}
      openLabel="تعديل المادة المحددة"
      rowShortcuts={(i) => (canWrite ? [{ spec: "Ctrl+M", label: "حركة مخزون للمادة المحددة", run: () => onMove(i) }] : [])}
    />
  );
}
