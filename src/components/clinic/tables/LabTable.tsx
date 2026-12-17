// جدول طلبات المخبر (ويندوز): يُستعمل في الشكلين الكلاسيكي وbento.
import { Linking, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Chip } from "@/components/ui/Chip";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { Clr } from "@/design/ui";
import { fmtDateShort } from "@/lib/dates";
import { fmtMoney } from "@/lib/format";
import { telLink } from "@/lib/phone";
import type { Patient } from "@/types";
import type { LabOrder, LabStatus } from "@/types/extras";

const STATUS: Record<LabStatus, string> = { sent: "عند المخبر", received: "وصل من المخبر", fitted: "رُكّب للمريض" };
const NEXT: Record<LabStatus, LabStatus | null> = { sent: "received", received: "fitted", fitted: null };
const NEXT_LABEL: Record<LabStatus, string> = { sent: "وصل من المخبر", received: "رُكّب للمريض", fitted: "" };

type Props = {
  rows: LabOrder[];
  byId: Map<string, Patient>;
  currency: string;
  today: string;
  rw: boolean;
  onAdvance: (o: LabOrder, next: LabStatus) => void;
  onRemove: (o: LabOrder) => void;
};

export function LabTable({ rows, byId, currency, today, rw, onAdvance, onRemove }: Props) {
  const green = TYPE_META.private.hex;
  const isLate = (o: LabOrder) => o.status === "sent" && !!o.dueOn && o.dueOn < today;
  const columns: Column<LabOrder>[] = [
    { key: "work", title: "العمل", flex: 2, sort: (o) => o.work, render: (o) => <Text w="bold" numberOfLines={1}>{o.work}{o.tooth ? ` (سن ${o.tooth})` : ""}</Text> },
    { key: "patient", title: "المريض", flex: 2, sort: (o) => byId.get(o.patientId)?.name ?? "", render: (o) => <Text numberOfLines={1}>{byId.get(o.patientId)?.name ?? "مريض محذوف"}</Text> },
    { key: "lab", title: "المخبر", flex: 1, sort: (o) => o.labName ?? "", render: (o) => <Text className="text-sm" numberOfLines={1}>{o.labName ?? "—"}</Text> },
    { key: "sent", title: "أُرسل", width: 100, sort: (o) => o.sentOn, firstDir: "desc", render: (o) => <Text className="text-sm">{fmtDateShort(o.sentOn)}</Text> },
    { key: "due", title: "التسليم", width: 100, sort: (o) => o.dueOn ?? "", render: (o) => <Text className="text-sm">{o.dueOn ? fmtDateShort(o.dueOn) : "—"}</Text> },
    {
      key: "status",
      title: "الحالة",
      width: 120,
      sort: (o) => (isLate(o) ? 0 : o.status === "sent" ? 1 : o.status === "received" ? 2 : 3),
      render: (o) => (
        <View className="rounded-full px-2.5 py-1 self-start" style={{ backgroundColor: isLate(o) ? Clr.badBg : Clr.bgSoft }}>
          <Text w="semi" className="text-sm" style={{ color: isLate(o) ? Clr.badInk : Clr.soft }}>{isLate(o) ? "متأخر" : STATUS[o.status]}</Text>
        </View>
      ),
    },
    { key: "cost", title: "الأجرة", width: 130, sort: (o) => o.cost ?? 0, firstDir: "desc", render: (o) => (o.cost ? <Text className="text-sm">{fmtMoney(o.cost, currency)} • {o.paid ? "مسددة" : "غير مسددة"}</Text> : <Text className="text-sm text-muted">—</Text>) },
    {
      key: "actions",
      title: "",
      width: 190,
      render: (o) => {
        const next = NEXT[o.status];
        return (
          <View className="flex-row items-center gap-2">
            {rw && next ? <Chip label={NEXT_LABEL[o.status]} icon="checkmark" color={green} onPress={() => onAdvance(o, next)} /> : null}
            {o.labPhone ? <Chip label="اتصال" icon="call" onPress={() => Linking.openURL(telLink(o.labPhone!))} /> : null}
            {rw ? (
              <Pressable hitSlop={8} accessibilityLabel="حذف الطلب" onPress={() => onRemove(o)}>
                <Ionicons name="trash-outline" size={18} color={Clr.faint} />
              </Pressable>
            ) : null}
          </View>
        );
      },
    },
  ];
  return (
    <DataTable
      rows={rows}
      rowKey={(o) => o.id}
      columns={columns}
      initialSort={{ key: "due", dir: "asc" }}
      openLabel="الانتقال للحالة التالية للطلب المحدد"
      onOpen={(o) => {
        const next = NEXT[o.status];
        if (rw && next) onAdvance(o, next);
      }}
      rowShortcuts={(o) => (rw ? [{ spec: "Delete", label: "حذف الطلب المحدد", run: () => onRemove(o) }] : [])}
    />
  );
}
