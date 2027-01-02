// جدول سجل التعقيم (ويندوز): الشكلان الكلاسيكي وbento. Delete = حذف السجل المحدد (مع «تراجع» من الشاشة).
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { fmtDateShort } from "@/lib/common/dates";
import { cycleExpiry, cycleState } from "@/lib/treatment/sterilization";
import type { SterilCycle } from "@/types/extras";

type Props = { rows: SterilCycle[]; today: string; canWrite: boolean; onRemove: (c: SterilCycle) => void };

const stateMeta = () =>
  ({
    valid: { label: "صالحة", bg: Clr.goodBg, fg: Clr.good, rank: 1 },
    expiring: { label: "تنتهي قريبًا", bg: Clr.warnBg, fg: Clr.warnInk, rank: 2 },
    expired: { label: "منتهية", bg: Clr.line3, fg: Clr.mute2, rank: 3 },
    failed: { label: "فاشلة", bg: Clr.badBg, fg: Clr.bad, rank: 0 },
  }) as const;

export function SterilTable({ rows, today, canWrite, onRemove }: Props) {
  const meta = stateMeta();
  const columns: Column<SterilCycle>[] = [
    { key: "date", title: "التاريخ", width: 130, sort: (c) => `${c.date} ${c.time}`, firstDir: "desc", render: (c) => <Text className="text-sm" style={{ fontVariant: ["tabular-nums"] }}>{`${c.date === today ? "اليوم" : fmtDateShort(c.date)} • ${c.time}`}</Text> },
    { key: "load", title: "النوع / الحمولة", flex: 1.6, sort: (c) => (c.kind === "spore" ? "اختبار بيولوجي" : c.load || "دورة تعقيم"), render: (c) => <Text w="semi" numberOfLines={1}>{(c.kind === "spore" ? "اختبار بيولوجي" : c.load || "دورة تعقيم") + (c.sessionId ? " • مرتبطة بجلسة" : "")}</Text> },
    { key: "device", title: "الجهاز", flex: 1, sort: (c) => c.device, render: (c) => <Text className="text-sm text-muted" numberOfLines={1}>{c.device}</Text> },
    { key: "cycle", title: "الحرارة / المدة", width: 120, sort: (c) => c.tempC, render: (c) => <Text className="text-sm" style={{ fontVariant: ["tabular-nums"] }}>{c.tempC ? `${c.tempC}°م${c.minutes ? ` / ${c.minutes} د` : ""}` : "—"}</Text> },
    { key: "expiry", title: "صالح حتى", width: 120, sort: (c) => cycleExpiry(c) ?? null, render: (c) => { const e = cycleExpiry(c); return <Text className="text-sm">{e ? fmtDateShort(e) : "—"}</Text>; } },
    {
      key: "state",
      title: "الحالة",
      width: 110,
      sort: (c) => meta[cycleState(c, today)].rank,
      render: (c) => {
        const st = meta[cycleState(c, today)];
        return (
          <View style={{ alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: st.bg }}>
            <Text w="semi" className="text-xs" style={{ color: st.fg }}>{c.kind === "spore" ? (c.passed ? "ناجح" : "فاشل") : st.label}</Text>
          </View>
        );
      },
    },
    {
      key: "actions",
      title: "",
      width: 40,
      render: (c) =>
        canWrite ? (
          <Pressable hitSlop={8} accessibilityLabel="حذف سجل التعقيم" onPress={() => onRemove(c)}>
            <Ionicons name="trash-outline" size={18} color={Clr.faint} />
          </Pressable>
        ) : null,
    },
  ];
  return (
    <DataTable
      rows={rows}
      rowKey={(c) => c.id}
      columns={columns}
      initialSort={{ key: "date", dir: "desc" }}
      rowShortcuts={(c) => (canWrite ? [{ spec: "Delete", label: "حذف سجل التعقيم المحدد", run: () => onRemove(c) }] : [])}
    />
  );
}
