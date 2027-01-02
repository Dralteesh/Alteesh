import { useMemo, useState } from "react";
import { FlatList, ScrollView, Share, View } from "react-native";
import { DateField, TimeField } from "@/components/ui/pickers";
import { SterilMascot } from "@/components/clinic/tools/SterilMascot";
import { BBig, BBtn, BGrid, BListCard, BPill, BScreen, BSectionTitle, BSub, BTile, BTileHead, type BPillTone } from "@/components/bento/kit";
import { Button } from "@/components/ui/Button";
import { Chip, Segmented } from "@/components/ui/Chip";
import { Field, FieldRow } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { B, BS } from "@/design/bento";
import { useRole } from "@/hooks/clinic/useRole";
import { useWideTable } from "@/hooks/ui/useWideTable";
import { SterilTable } from "@/components/clinic/tables/SterilTable";
import { useTheme } from "@/hooks/ui/useTheme";
import { addDays, fmtDateShort, pad, todayISO } from "@/lib/common/dates";
import { parseAmount } from "@/lib/common/format";
import { LOAD_PRESETS, SPORE_EVERY_DAYS, activeSterileLoads, cycleExpiry, cycleState, logText, sporeStatus } from "@/lib/treatment/sterilization";
import { deleteWithUndo } from "@/lib/common/undoDelete";
import { useExtras } from "@/store/clinic/useExtras";
import { toast } from "@/store/ui/useToast";

type Cycle = ReturnType<typeof useExtras.getState>["sterilization"][number];

const STATE: Record<string, { label: string; tone: BPillTone }> = {
  valid: { label: "صالحة", tone: "good" },
  expiring: { label: "تنتهي قريبًا", tone: "warn" },
  expired: { label: "منتهية", tone: "gray" },
  failed: { label: "فاشلة", tone: "bad" },
};

/** سجل التعقيم بشكل bento: حالة الجهاز والاختبار البيولوجي، الحمولات الصالحة، ودورات مجمّعة باليوم */
export function SterilizationBento() {
  const asTable = useWideTable();
  useTheme();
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
  const expiring = useMemo(() => active.filter((c) => cycleState(c, today) === "expiring"), [active, today]);
  const failedRecent = useMemo(() => cycles.filter((c) => !c.passed && c.date >= addDays(today, -7)), [cycles, today]);
  const todayRows = useMemo(() => cycles.filter((c) => c.date === today), [cycles, today]);

  const grouped = useMemo(() => {
    const map = new Map<string, Cycle[]>();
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

  const sporeTone = spore.overdue ? "warn" : "good";

  const header = (
    <View style={{ gap: BS.gapLg, marginBottom: BS.gapLg }}>
      <SterilMascot status={{ hasCycles: cycles.length > 0, failedRecent: failedRecent.length, sporeOverdue: spore.overdue, expiring: expiring.length }} />
      {failedRecent.length > 0 ? (
        <BTile tone="bad">
          <BBig size={15} tone="bad" numberOfLines={2}>
            دورة فاشلة خلال آخر 7 أيام
          </BBig>
          <BSub tone="bad">أعد تعقيم أدوات تلك الدورة قبل استعمالها.</BSub>
        </BTile>
      ) : null}
      <BGrid>
        <BTile tone={sporeTone} span={3}>
          <BTileHead label="الاختبار البيولوجي" icon="autoclave" tone={sporeTone} />
          <BBig size={16} tone={sporeTone} numberOfLines={2}>
            {spore.daysSince === null ? "لم يُسجَّل" : spore.daysSince === 0 ? "اليوم" : `قبل ${spore.daysSince} يوم`}
          </BBig>
          <BSub tone={sporeTone} numberOfLines={3}>
            {spore.overdue ? `متأخر (الموصى: كل ${SPORE_EVERY_DAYS} أيام)` : "ضمن المدة"}
          </BSub>
        </BTile>
        <BTile tone="blue" span={3}>
          <BTileHead label="حمولات صالحة" icon="check-gold" tone="blue" />
          <BBig size={24} tone="blue">
            {active.length}
          </BBig>
          <BSub tone="blue" numberOfLines={2}>
            {expiring.length ? `${expiring.length} تنتهي قريبًا` : "لا شيء ينتهي قريبًا"}
          </BSub>
        </BTile>
      </BGrid>
      <BBtn label="مشاركة سجل آخر 30 يومًا" icon="share-social" variant="soft" flex={false} onPress={shareLog} />
    </View>
  );

  const sheet = (
    <Sheet visible={open} onClose={() => setOpen(false)} title="تسجيل تعقيم">
      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          { value: "cycle", label: "دورة تعقيم" },
          { value: "spore", label: "اختبار بيولوجي" },
        ]}
      />
      <View style={{ height: 12 }} />
      <DateField label="التاريخ" value={date} onChange={(v) => v && setDate(v)} />
      <TimeField label="الوقت" value={time} onChange={setTime} />
      <Field label="الجهاز" value={device} onChangeText={setDevice} placeholder="أوتوكلاف 1" />
      {kind === "cycle" ? (
        <>
          <FieldRow label="الحمولة">
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {LOAD_PRESETS.map((l) => (
                <Chip key={l} label={l} selected={load === l} onPress={() => setLoad(l)} />
              ))}
            </View>
          </FieldRow>
          <Field value={load} onChangeText={setLoad} placeholder="أو اكتب الحمولة" />
          <FieldRow label="الحرارة (°م)">
            <View style={{ flexDirection: "row", gap: 8 }}>
              {[121, 134].map((t) => (
                <Chip key={t} label={`${t}`} selected={temp === t} onPress={() => setTemp(t)} />
              ))}
            </View>
          </FieldRow>
          <FieldRow label="مدة الدورة (دقائق)">
            <View style={{ flexDirection: "row", gap: 8 }}>
              {[4, 15, 20, 30].map((t) => (
                <Chip key={t} label={`${t}`} selected={mins === t} onPress={() => setMins(t)} />
              ))}
            </View>
          </FieldRow>
        </>
      ) : null}
      <FieldRow label="النتيجة">
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Chip label="ناجح" icon="checkmark" selected={passed} onPress={() => setPassed(true)} />
          <Chip label="فاشل" icon="close" selected={!passed} onPress={() => setPassed(false)} />
        </View>
      </FieldRow>
      {kind === "cycle" && passed ? (
        <FieldRow label="صلاحية الأدوات المعقّمة (أيام)">
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
            {["7", "14", "30"].map((d) => (
              <Chip key={d} label={d} selected={validDays === d} onPress={() => setValidDays(d)} />
            ))}
          </View>
          <Field value={validDays} onChangeText={setValidDays} keyboardType="number-pad" />
        </FieldRow>
      ) : null}
      <Field label="ملاحظات" value={notes} onChangeText={setNotes} />
      <Button label="حفظ" icon="checkmark" onPress={save} />
    </Sheet>
  );

  return (
    <BScreen
      title="سجل التعقيم"
      subtitle="دورات الأوتوكلاف والاختبار البيولوجي"
      back
      scroll={false}
      stats={[{ label: "دورات اليوم", value: todayRows.length }, { label: "ناجحة", value: todayRows.filter((c) => c.passed).length }]}
      cta={rw ? { label: "+ دورة جديدة", onPress: openNew } : undefined}
      overlay={sheet}
    >
      {asTable && grouped.length > 0 ? (
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 16, gap: 6 }}>
          {header}
          <SterilTable
            rows={grouped.flatMap(([, r]) => r)}
            today={today}
            canWrite={rw}
            onRemove={(c) => deleteWithUndo(useExtras, "sterilization", c.id, () => removeCycle(c.id), "حُذف سجل التعقيم")}
          />
        </ScrollView>
      ) : (
      <FlatList
        data={grouped}
        keyExtractor={([d]) => d}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 16, gap: 6 }}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View style={{ alignItems: "center", gap: 6, paddingVertical: 16 }}>
            <Text w="bold" style={{ fontSize: 16, color: B.ink }}>
              لا سجلات
            </Text>
            <Text style={{ fontSize: 14, color: B.muted }}>سجّل أول دورة تعقيم</Text>
            {rw ? <BBtn label="تسجيل دورة" onPress={openNew} flex={false} /> : null}
          </View>
        }
        renderItem={({ item: [d, rows] }) => (
          <View>
            <BSectionTitle title={d === today ? "اليوم" : fmtDateShort(d)} />
            <BListCard>
              {rows.map((c, k) => {
                const st = STATE[cycleState(c, today)] ?? STATE.valid;
                const exp = cycleExpiry(c);
                const pillLabel = c.kind === "spore" ? (c.passed ? "ناجح" : "فاشل") : st.label;
                const pillTone: BPillTone = c.kind === "spore" ? (c.passed ? "good" : "bad") : st.tone;
                return (
                  <View key={c.id} style={{ paddingVertical: 8, gap: 2, borderBottomWidth: k === rows.length - 1 ? 0 : 1, borderBottomColor: B.line2 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: BS.touch }}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text w="bold" numberOfLines={1} style={{ fontSize: 16, color: B.ink, lineHeight: 22 }}>
                          {c.kind === "spore" ? "اختبار بيولوجي" : c.load || "دورة تعقيم"} • {c.time}{c.sessionId ? " • مرتبطة بجلسة" : ""}
                        </Text>
                        <Text numberOfLines={2} style={{ fontSize: 14, color: B.muted, lineHeight: 20 }}>
                          {c.device}
                          {c.tempC ? ` • ${c.tempC}°م` : ""}
                          {c.minutes ? ` / ${c.minutes} د` : ""}
                          {exp ? ` • صالح حتى ${fmtDateShort(exp)}` : ""}
                        </Text>
                      </View>
                      <BPill label={pillLabel} tone={pillTone} />
                      {rw ? (
                        <BBtn
                          icon="trash-outline"
                          variant="bad"
                          flex={false}
                          accessibilityLabel="حذف سجل التعقيم"
                          onPress={() => deleteWithUndo(useExtras, "sterilization", c.id, () => removeCycle(c.id), "حُذف سجل التعقيم")}
                        />
                      ) : null}
                    </View>
                    {c.notes ? (
                      <Text style={{ fontSize: 14, color: B.muted }}>{c.notes}</Text>
                    ) : null}
                  </View>
                );
              })}
            </BListCard>
          </View>
        )}
      />
      )}
    </BScreen>
  );
}
