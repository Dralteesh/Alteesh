// جداول شاشة «التذكير والمتابعة» على ويندوز (تذكير، استدعاء، المستحقة، القواعد).
import { PatientNameLink } from "@/components/clinic/patient/PatientNameLink";
import { useOpenPatient } from "@/hooks/clinic/useOpenPatient";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Chip } from "@/components/ui/Chip";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { Clr } from "@/design/ui";
import { fmtTime } from "@/lib/common/dates";
import type { Recall } from "@/lib/patients/followups";
import { linkStatus, type ApptLink } from "@/lib/messaging/patientLink";
import { periodLabel, type DueRow } from "@/lib/patients/periodic";
import type { Appointment, FollowUpRule, Patient } from "@/types";

const green = TYPE_META.private.hex;
const daysText = (n: number) => (n >= 60 ? `${Math.round(n / 30)} أشهر` : `${n} يومًا`);

function Name({ p }: { p?: Patient }) {
  const open = useOpenPatient()(p);
  return (
    <PatientNameLink name={p?.name ?? ""} onPress={open}>
      <Text w="bold" numberOfLines={1} style={{ textDecorationLine: open ? "underline" : "none" }}>{p?.name ?? "—"}</Text>
    </PatientNameLink>
  );
}

// ---------- تذكير مواعيد يوم ----------
type RemindProps = {
  rows: Appointment[];
  pat: (id: string) => Patient | undefined;
  links: Record<string, ApptLink>;
  canBook: boolean;
  onReminder: (id: string) => void;
  onLink: (id: string) => void;
};

export function RemindTable({ rows, pat, links, canBook, onReminder, onLink }: RemindProps) {
  const columns: Column<Appointment>[] = [
    { key: "time", title: "الوقت", width: 90, sort: (a) => a.startTime, render: (a) => <Text w="semi">{fmtTime(a.startTime)}</Text> },
    { key: "patient", title: "المريض", flex: 2, sort: (a) => pat(a.patientId)?.name ?? "", render: (a) => <Name p={pat(a.patientId)} /> },
    { key: "proc", title: "الإجراء", flex: 1, sort: (a) => a.procedure, render: (a) => <Text className="text-sm" numberOfLines={1}>{a.procedure}</Text> },
    {
      key: "state",
      title: "الحالة",
      flex: 2,
      sort: (a) => (a.remindedAt ? 1 : 0),
      render: (a) => {
        const p = pat(a.patientId);
        const st = linkStatus(links[a.id]);
        const label = !p?.phone
          ? "لا رقم هاتف"
          : st.kind === "confirmed"
            ? "أكّد حضوره ✓"
            : st.kind === "change"
              ? `طلب تغيير الموعد${st.detail ? `: ${st.detail}` : ""}`
              : st.kind === "revoked"
                ? "الرابط ملغى (تغيّر الموعد)"
                : st.kind === "sent"
                  ? "الرابط أُرسل، بانتظار رده"
                  : a.remindedAt
                    ? "✓ فُتحت المحادثة"
                    : "لم يُذكَّر بعد";
        const color = !p?.phone ? Clr.bad : st.kind === "confirmed" ? green : st.kind === "change" ? Clr.warn : Clr.faint;
        return <Text className="text-xs" style={{ color }} numberOfLines={2}>{label}</Text>;
      },
    },
    {
      key: "actions",
      title: "",
      width: 190,
      render: (a) => {
        const p = pat(a.patientId);
        return (
          <View className="flex-row items-center gap-2">
            <Chip label="واتساب" icon="logo-whatsapp" color={Clr.good} onPress={() => p?.phone && onReminder(a.id)} />
            {canBook ? <Chip label="رابط" icon="link" onPress={() => p?.phone && onLink(a.id)} /> : null}
          </View>
        );
      },
    },
  ];
  return (
    <DataTable
      rows={rows}
      rowKey={(a) => a.id}
      columns={columns}
      initialSort={{ key: "time", dir: "asc" }}
      openLabel="إرسال تذكير واتساب للمحدد"
      onOpen={(a) => pat(a.patientId)?.phone && onReminder(a.id)}
    />
  );
}

// ---------- استدعاء الغائبين ----------
type RecallProps = { rows: Recall[]; onSend: (patientId: string) => void };

export function RecallTable({ rows, onSend }: RecallProps) {
  const columns: Column<Recall>[] = [
    { key: "name", title: "المريض", flex: 2, sort: (r) => r.patient.name, render: (r) => <Name p={r.patient} /> },
    { key: "phone", title: "الهاتف", width: 140, render: (r) => <Text className="text-sm text-muted">{r.patient.phone ?? "—"}</Text> },
    { key: "last", title: "آخر زيارة", width: 120, sort: (r) => r.last, render: (r) => <Text className="text-sm">{r.last}</Text> },
    { key: "since", title: "منذ", width: 110, sort: (r) => r.daysSince, firstDir: "desc", render: (r) => <Text className="text-sm">{daysText(r.daysSince)}</Text> },
    { key: "actions", title: "", width: 110, render: (r) => <Chip label="واتساب" icon="logo-whatsapp" color={Clr.good} onPress={() => onSend(r.patient.id)} /> },
  ];
  return (
    <DataTable
      rows={rows}
      rowKey={(r) => r.patient.id}
      columns={columns}
      initialSort={{ key: "since", dir: "desc" }}
      openLabel="مراسلة المريض المحدد على واتساب"
      onOpen={(r) => onSend(r.patient.id)}
    />
  );
}

// ---------- المتابعات الدورية المستحقة ----------
type DueProps = {
  rows: DueRow[];
  canBook: boolean;
  canRules: boolean;
  onBook: (d: DueRow) => void;
  onWhatsapp: (d: DueRow) => void;
  onSnooze: (d: DueRow) => void;
};

export function DueTable({ rows, canBook, canRules, onBook, onWhatsapp, onSnooze }: DueProps) {
  const columns: Column<DueRow>[] = [
    { key: "name", title: "المريض", flex: 2, sort: (d) => d.patient.name, render: (d) => <Name p={d.patient} /> },
    { key: "rule", title: "المتابعة", flex: 2, sort: (d) => d.rule.label, render: (d) => <Text className="text-sm" numberOfLines={1}>{d.rule.label} • {periodLabel(d.rule.everyDays)}</Text> },
    { key: "last", title: "آخر مرة", width: 110, sort: (d) => d.last, render: (d) => <Text className="text-sm">{d.last}</Text> },
    {
      key: "left",
      title: "الاستحقاق",
      flex: 2,
      sort: (d) => d.daysLeft,
      render: (d) => (
        <Text className="text-xs" style={{ color: d.daysLeft < 0 ? Clr.bad : Clr.mute }} numberOfLines={2}>
          {d.daysLeft < 0 ? `متأخر ${-d.daysLeft} يومًا` : d.daysLeft === 0 ? "مستحق اليوم" : `بعد ${d.daysLeft} أيام`}
          {d.hasUpcoming ? " • لديه موعد قادم" : ""}
        </Text>
      ),
    },
    {
      key: "actions",
      title: "",
      width: 260,
      render: (d) => (
        <View className="flex-row items-center gap-2">
          {canBook && !d.hasUpcoming ? <Chip label="احجز" icon="calendar" color={green} selected onPress={() => onBook(d)} /> : null}
          {d.patient.phone ? <Chip label="واتساب" icon="logo-whatsapp" color={Clr.good} onPress={() => onWhatsapp(d)} /> : null}
          {canRules ? <Chip label="تأجيل أسبوع" icon="time-outline" onPress={() => onSnooze(d)} /> : null}
        </View>
      ),
    },
  ];
  return (
    <DataTable
      rows={rows}
      rowKey={(d) => d.key}
      columns={columns}
      initialSort={{ key: "left", dir: "asc" }}
      openLabel="حجز موعد للمتابعة المحددة"
      onOpen={(d) => canBook && !d.hasUpcoming && onBook(d)}
    />
  );
}

// ---------- كل القواعد ----------
type RuleRow = { patient: Patient; rule: FollowUpRule };
type RulesProps = {
  rows: RuleRow[];
  canRules: boolean;
  onToggle: (r: RuleRow) => void;
  onRemove: (r: RuleRow) => void;
};

export function RulesTable({ rows, canRules, onToggle, onRemove }: RulesProps) {
  const columns: Column<RuleRow>[] = [
    { key: "name", title: "المريض", flex: 2, sort: (r) => r.patient.name, render: (r) => <Name p={r.patient} /> },
    { key: "rule", title: "القاعدة", flex: 2, sort: (r) => r.rule.label, render: (r) => <Text className="text-sm" numberOfLines={1}>{r.rule.label}</Text> },
    { key: "every", title: "كل", width: 120, sort: (r) => r.rule.everyDays, render: (r) => <Text className="text-sm">{periodLabel(r.rule.everyDays)}</Text> },
    { key: "state", title: "الحالة", width: 90, sort: (r) => (r.rule.active ? 0 : 1), render: (r) => <Text className="text-sm" style={{ color: r.rule.active ? green : Clr.faint }}>{r.rule.active ? "فعّالة" : "موقوفة"}</Text> },
    {
      key: "actions",
      title: "",
      width: 130,
      render: (r) =>
        canRules ? (
          <View className="flex-row items-center gap-3">
            <Chip label={r.rule.active ? "إيقاف" : "تفعيل"} onPress={() => onToggle(r)} />
            <Pressable hitSlop={8} accessibilityLabel="حذف القاعدة" onPress={() => onRemove(r)}>
              <Ionicons name="trash-outline" size={18} color={Clr.faint} />
            </Pressable>
          </View>
        ) : null,
    },
  ];
  return (
    <DataTable
      rows={rows}
      rowKey={(r) => `${r.patient.id}:${r.rule.id}`}
      columns={columns}
      openLabel="إيقاف/تفعيل القاعدة المحددة"
      onOpen={(r) => canRules && onToggle(r)}
      rowShortcuts={(r) => (canRules ? [{ spec: "Delete", label: "حذف القاعدة المحددة", run: () => onRemove(r) }] : [])}
    />
  );
}
