import { useClinicBento } from "@/hooks/useBento";
import { SterilizationBento } from "@/components/bento/screens/SterilizationBento";
import { toast } from "@/store/useToast";
import { deleteWithUndo } from "@/lib/undoDelete";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useMemo, useState } from "react";
import { Share, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { DateField, TimeField } from "@/components/pickers";
import { SterilMascot } from "@/components/clinic/SterilMascot";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip, Segmented } from "@/components/ui/Chip";
import { EmptyState, SectionHeader } from "@/components/ui/EmptyState";
import { Fab } from "@/components/ui/Fab";
import { Field, FieldRow } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { useTheme } from "@/hooks/useTheme";
import { addDays, fmtDateShort, pad, todayISO } from "@/lib/dates";
import { parseAmount } from "@/lib/format";
import { LOAD_PRESETS, SPORE_EVERY_DAYS, activeSterileLoads, cycleExpiry, cycleState, logText, sporeStatus } from "@/lib/sterilization";
import { useExtras } from "@/store/useExtras";
import { useRole, withAccess } from "@/hooks/useRole";
import { useWideTable } from "@/hooks/useWideTable";
import { SterilTable } from "@/components/clinic/tables/SterilTable";

const stateMeta = () =>
  ({
    valid: { label: "صالحة", bg: Clr.goodBg, fg: Clr.good },
    expiring: { label: "تنتهي قريبًا", bg: Clr.warnBg, fg: Clr.warnInk },
    expired: { label: "منتهية", bg: Clr.line3, fg: Clr.mute2 },
    failed: { label: "فاشلة", bg: Clr.badBg, fg: Clr.bad },
  }) as const;

/** سجل التعقيم: دورات الأوتوكلاف والاختبار البيولوجي مع صلاحية الأدوات المعقّمة */
function SterilizationClassic() {
  useTheme();
  const asTable = useWideTable();
  const green = TYPE_META.private.hex;
  const rw = useRole().can("clinic_sterilization", true);
  const cycles = useExtras((s) => s.sterilization);
  const addCycle = useExtras((s) => s.addCycle);
  const removeCycle = useExtras((s) => s.removeCycle);

  const today = todayISO();
  const lastDevice = cycles.find((c) => c.device)?.device ?? "";

  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"cycle" | "spore">("cycle");
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("09:00");
  const [device, setDevice] = useState("");
  const [load, setLoad] = useState("");
  const [temp, setTemp] = useState<number | undefined>(134);
  const [mins, setMins] = useState<number | undefined>(4);
  const [passed, setPassed] = useState(true);
  const [validDays, setValidDays] = useState("30");
  const [notes, setNotes] = useState("");

  const spore = useMemo(() => sporeStatus(cycles, today), [cycles, today]);
  const active = useMemo(() => activeSterileLoads(cycles, today), [cycles, today]);
  const expiring = active.filter((c) => cycleState(c, today) === "expiring");
  const failedRecent = cycles.filter((c) => !c.passed && c.date >= addDays(today, -7));

  const grouped = useMemo(() => {
    const map = new Map<string, typeof cycles>();
    for (const c of [...cycles].sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1)).slice(0, 80)) {
      map.set(c.date, [...(map.get(c.date) ?? []), c]);
    }
    return [...map.entries()];
  }, [cycles]);

  const openNew = () => {
    const d = new Date();
    setKind("cycle");
    setDate(today);
    setTime(`${pad(d.getHours())}:${pad(d.getMinutes())}`);
    setDevice(lastDevice);
    setLoad("");
    setTemp(134);
    setMins(4);
    setPassed(true);
    setValidDays("30");
    setNotes("");
    setOpen(true);
  };

  const save = () => {
    if (!device.trim()) return toast("مثال: أوتوكلاف 1", "warn");
    addCycle({
      kind,
      date,
      time,
      device: device.trim(),
      load: kind === "cycle" ? load.trim() : "",
      tempC: kind === "cycle" ? temp : undefined,
      minutes: kind === "cycle" ? mins : undefined,
      passed,
      validDays: kind === "cycle" ? Math.round(parseAmount(validDays)) : 0,
      notes: notes.trim() || undefined,
    });
    setOpen(false);
  };

  const shareLog = () => {
    const from = addDays(today, -30);
    const rows = cycles.filter((c) => c.date >= from);
    if (!rows.length) return toast("لا سجلات في آخر 30 يومًا", "warn");
    Share.share({ message: logText(rows, "سجل التعقيم — آخر 30 يومًا") });
  };

  return (
    <Screen title="سجل التعقيم" subtitle="دورات الأوتوكلاف والاختبار البيولوجي" back overlay={rw ? <Fab color={green} onPress={openNew} /> : undefined}>
      <SterilMascot status={{ hasCycles: cycles.length > 0, failedRecent: failedRecent.length, sporeOverdue: spore.overdue, expiring: expiring.length }} />
      {failedRecent.length > 0 ? (
        <View className="rounded-2xl p-3 mb-3" style={{ backgroundColor: Clr.badBg }}>
          <Text w="bold" style={{ color: Clr.badInk }}>
            دورة فاشلة خلال آخر 7 أيام
          </Text>
          <Text className="text-sm mt-0.5" style={{ color: Clr.badInk }}>
            أعد تعقيم أدوات تلك الدورة قبل استعمالها.
          </Text>
        </View>
      ) : null}

      <View className="flex-row gap-2.5 mb-3">
        <View className="flex-1 rounded-2xl p-3" style={{ backgroundColor: spore.overdue ? Clr.warnBg : Clr.goodBg }}>
          <Text className="text-sm" style={{ color: spore.overdue ? Clr.warnInk : Clr.goodInk }}>
            الاختبار البيولوجي
          </Text>
          <Text w="bold" style={{ color: spore.overdue ? Clr.warnInk : Clr.goodInk }}>
            {spore.daysSince === null ? "لم يُسجَّل" : spore.daysSince === 0 ? "اليوم" : `قبل ${spore.daysSince} يوم`}
          </Text>
          <Text className="text-sm" style={{ color: spore.overdue ? Clr.warnInk : Clr.goodInk }}>
            {spore.overdue ? `متأخر (الموصى: كل ${SPORE_EVERY_DAYS} أيام)` : "ضمن المدة"}
          </Text>
        </View>
        <View className="flex-1 rounded-2xl p-3" style={{ backgroundColor: Clr.blueSoft }}>
          <Text className="text-sm" style={{ color: Clr.infoInk }}>
            حمولات صالحة
          </Text>
          <Text w="bold" className="text-2xl" style={{ color: Clr.infoInk }}>
            {active.length}
          </Text>
          <Text className="text-sm" style={{ color: Clr.infoInk }}>
            {expiring.length ? `${expiring.length} تنتهي قريبًا` : "لا شيء ينتهي قريبًا"}
          </Text>
        </View>
      </View>

      <Button label="مشاركة سجل آخر 30 يومًا" icon="share-social" variant="soft" small onPress={shareLog} />

      {grouped.length === 0 ? (
        <EmptyState icon="flask-outline" title="لا سجلات" hint="سجّل أول دورة تعقيم" actionLabel={rw ? "تسجيل دورة" : undefined} onAction={rw ? openNew : undefined} />
      ) : asTable ? (
        <View className="mt-3">
          <SterilTable
            rows={grouped.flatMap(([, r]) => r)}
            today={today}
            canWrite={rw}
            onRemove={(c) => deleteWithUndo(useExtras, "sterilization", c.id, () => removeCycle(c.id), "حُذف سجل التعقيم")}
          />
        </View>
      ) : (
        grouped.map(([d, rows]) => (
          <View key={d}>
            <SectionHeader title={d === today ? "اليوم" : fmtDateShort(d)} />
            {rows.map((c) => {
              const st = stateMeta()[cycleState(c, today)];
              const exp = cycleExpiry(c);
              return (
                <Card key={c.id} className="mb-2.5">
                  <View className="flex-row items-center gap-3">
                    <View className="w-10 h-10 rounded-xl items-center justify-center" style={{ backgroundColor: st.bg }}>
                      <Ionicons name={c.kind === "spore" ? "flask" : "flame"} size={20} color={st.fg} />
                    </View>
                    <View className="flex-1">
                      <Text w="semi">
                        {c.kind === "spore" ? "اختبار بيولوجي" : c.load || "دورة تعقيم"} • {c.time}{c.sessionId ? " • مرتبطة بجلسة" : ""}
                      </Text>
                      <Text className="text-sm text-muted">
                        {c.device}
                        {c.tempC ? ` • ${c.tempC}°م` : ""}
                        {c.minutes ? ` / ${c.minutes} د` : ""}
                        {exp ? ` • صالح حتى ${fmtDateShort(exp)}` : ""}
                      </Text>
                    </View>
                    <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: st.bg }}>
                      <Text w="semi" className="text-sm" style={{ color: st.fg }}>
                        {c.kind === "spore" ? (c.passed ? "ناجح" : "فاشل") : st.label}
                      </Text>
                    </View>
                    {rw ? <Pressable
                      hitSlop={10}
                      onPress={() =>
                        deleteWithUndo(useExtras, "sterilization", c.id, () => removeCycle(c.id), "حُذف سجل التعقيم")
                      }
                    >
                      <Ionicons name="trash-outline" size={18} color={Clr.faint} />
                    </Pressable> : null}
                  </View>
                  {c.notes ? <Text className="text-sm text-muted mt-2">{c.notes}</Text> : null}
                </Card>
              );
            })}
          </View>
        ))
      )}

      <Sheet visible={open} onClose={() => setOpen(false)} title="تسجيل تعقيم">
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: "cycle", label: "دورة تعقيم" },
            { value: "spore", label: "اختبار بيولوجي" },
          ]}
        />
        <View className="h-3" />
        <DateField label="التاريخ" value={date} onChange={(v) => v && setDate(v)} />
        <TimeField label="الوقت" value={time} onChange={setTime} />
        <Field label="الجهاز" value={device} onChangeText={setDevice} placeholder="أوتوكلاف 1" />
        {kind === "cycle" ? (
          <>
            <FieldRow label="الحمولة">
              <View className="flex-row flex-wrap gap-2">
                {LOAD_PRESETS.map((l) => (
                  <Chip key={l} label={l} selected={load === l} color={green} onPress={() => setLoad(l)} />
                ))}
              </View>
            </FieldRow>
            <Field value={load} onChangeText={setLoad} placeholder="أو اكتب الحمولة" />
            <FieldRow label="الحرارة (°م)">
              <View className="flex-row gap-2">
                {[121, 134].map((t) => (
                  <Chip key={t} label={`${t}`} selected={temp === t} color={green} onPress={() => setTemp(t)} />
                ))}
              </View>
            </FieldRow>
            <FieldRow label="مدة الدورة (دقائق)">
              <View className="flex-row gap-2">
                {[4, 15, 20, 30].map((t) => (
                  <Chip key={t} label={`${t}`} selected={mins === t} color={green} onPress={() => setMins(t)} />
                ))}
              </View>
            </FieldRow>
          </>
        ) : null}
        <FieldRow label="النتيجة">
          <View className="flex-row gap-2">
            <Chip label="ناجح" icon="checkmark" selected={passed} color={Clr.good} onPress={() => setPassed(true)} />
            <Chip label="فاشل" icon="close" selected={!passed} color={Clr.bad} onPress={() => setPassed(false)} />
          </View>
        </FieldRow>
        {kind === "cycle" && passed ? (
          <FieldRow label="صلاحية الأدوات المعقّمة (أيام)">
            <View className="flex-row flex-wrap gap-2 mb-2">
              {["7", "14", "30"].map((d) => (
                <Chip key={d} label={d} selected={validDays === d} color={green} onPress={() => setValidDays(d)} />
              ))}
            </View>
            <Field value={validDays} onChangeText={setValidDays} keyboardType="number-pad" />
          </FieldRow>
        ) : null}
        <Field label="ملاحظات" value={notes} onChangeText={setNotes} />
        <Button label="حفظ" icon="checkmark" type="private" onPress={save} />
      </Sheet>
    </Screen>
  );
}

/** يختار النسخة حسب «شكل شاشات العيادة» في الإعدادات */
function SterilizationScreen() {
  return useClinicBento() ? <SterilizationBento /> : <SterilizationClassic />;
}

export default withAccess(SterilizationScreen, "clinic_sterilization");
