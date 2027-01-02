// جدول دليل الأدوية (ويندوز): يخدم الشكلين الكلاسيكي وbento (الشاشة واحدة). Enter = تعديل، Delete = حذف مع «تراجع».
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { DRUG_FORMS, dosageText } from "@/lib/rx/dosage";
import type { Drug } from "@/types";

type Props = { rows: Drug[]; canWrite: boolean; onEdit: (d: Drug) => void; onRemove: (d: Drug) => void };

export function DrugsTable({ rows, canWrite, onEdit, onRemove }: Props) {
  const columns: Column<Drug>[] = [
    { key: "name", title: "الدواء", flex: 1.4, sort: (d) => d.name, render: (d) => <Text w="bold" numberOfLines={1} style={d.active ? undefined : { opacity: 0.5 }}>{d.name}</Text> },
    { key: "form", title: "الشكل", width: 120, sort: (d) => DRUG_FORMS[d.form] ?? d.form, render: (d) => <Text className="text-sm text-muted">{DRUG_FORMS[d.form] ?? d.form}</Text> },
    { key: "dose", title: "الجرعة (ملغ)", width: 110, sort: (d) => d.doseMg, firstDir: "desc", render: (d) => <Text className="text-sm" style={{ fontVariant: ["tabular-nums"] }}>{d.doseMg ?? "—"}</Text> },
    { key: "times", title: "مرات يوميًا", width: 100, sort: (d) => d.timesPerDay, render: (d) => <Text className="text-sm" style={{ fontVariant: ["tabular-nums"] }}>{d.timesPerDay}</Text> },
    { key: "text", title: "نص الوصفة", flex: 2, render: (d) => <Text className="text-sm text-muted" numberOfLines={1}>{dosageText(d)}</Text> },
    {
      key: "active",
      title: "الحالة",
      width: 90,
      sort: (d) => (d.active ? 0 : 1),
      render: (d) => (
        <View style={{ alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: d.active ? Clr.goodBg : Clr.bgSoft }}>
          <Text w="semi" className="text-xs" style={{ color: d.active ? Clr.goodInk : Clr.soft }}>{d.active ? "مفعّل" : "معطّل"}</Text>
        </View>
      ),
    },
    {
      key: "actions",
      title: "",
      width: 40,
      render: (d) =>
        canWrite ? (
          <Pressable hitSlop={8} accessibilityLabel={`حذف ${d.name}`} onPress={() => onRemove(d)}>
            <Ionicons name="trash-outline" size={18} color={Clr.faint} />
          </Pressable>
        ) : null,
    },
  ];
  return (
    <DataTable
      rows={rows}
      rowKey={(d) => d.id}
      columns={columns}
      initialSort={{ key: "name", dir: "asc" }}
      onOpen={canWrite ? onEdit : undefined}
      openLabel="تعديل الدواء المحدد"
      rowShortcuts={(d) => (canWrite ? [{ spec: "Delete", label: "حذف الدواء المحدد", run: () => onRemove(d) }] : [])}
    />
  );
}
