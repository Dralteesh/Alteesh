// جدول المصاريف (ويندوز): يُستعمل في الشكلين الكلاسيكي وbento.
import { Ionicons } from "@expo/vector-icons";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { EXPENSE_CATEGORIES } from "@/constants/clinic";
import { Clr } from "@/design/ui";
import { foreignLabel } from "@/lib/money/currency";
import { fmtDateShort } from "@/lib/common/dates";
import { fmtMoney } from "@/lib/common/format";
import type { Expense } from "@/types";

type Props = { rows: Expense[]; currency: string; canWrite: boolean; onRemove: (x: Expense) => void };

export function ExpensesTable({ rows, currency, canWrite, onRemove }: Props) {
  const columns: Column<Expense>[] = [
    { key: "date", title: "التاريخ", width: 120, sort: (x) => x.date, firstDir: "desc", render: (x) => <Text className="text-sm">{fmtDateShort(x.date)}</Text> },
    { key: "category", title: "الفئة", width: 140, sort: (x) => EXPENSE_CATEGORIES[x.category], render: (x) => <Text w="semi">{EXPENSE_CATEGORIES[x.category]}</Text> },
    { key: "note", title: "ملاحظة", flex: 2, sort: (x) => x.note ?? "", render: (x) => <Text className="text-sm text-muted" numberOfLines={1}>{`${x.foreign ? `${foreignLabel(x.foreign)}${x.note ? " • " : ""}` : ""}${x.note ?? ""}` || "—"}</Text> },
    { key: "amount", title: "المبلغ", width: 140, sort: (x) => x.amount, firstDir: "desc", render: (x) => <Text w="bold" style={{ fontVariant: ["tabular-nums"] }}>{fmtMoney(x.amount, currency)}</Text> },
    {
      key: "actions",
      title: "",
      width: 40,
      render: (x) =>
        canWrite ? (
          <Pressable hitSlop={8} accessibilityLabel="حذف المصروف" onPress={() => onRemove(x)}>
            <Ionicons name="trash-outline" size={18} color={Clr.bad} />
          </Pressable>
        ) : null,
    },
  ];
  return (
    <DataTable
      rows={rows}
      rowKey={(x) => x.id}
      columns={columns}
      initialSort={{ key: "date", dir: "desc" }}
      rowShortcuts={(x) => (canWrite ? [{ spec: "Delete", label: "حذف المصروف المحدد", run: () => onRemove(x) }] : [])}
    />
  );
}
