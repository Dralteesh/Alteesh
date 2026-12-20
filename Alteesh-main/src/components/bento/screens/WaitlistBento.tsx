import { useMemo, useState } from "react";
import { FlatList, Linking, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { BActions, BBtn, BChip, BChipRow, BEmpty, BPill, BScreen, type BPillTone } from "@/components/bento/kit";
import { cardRowStyle } from "@/components/bento/screens/shared";
import { LinkApptsHint } from "@/components/clinic/LinkApptsHint";
import { bookParams } from "@/components/clinic/NeedsList";
import { NeedsTable } from "@/components/clinic/tables/NeedsTable";
import { useWideTable } from "@/hooks/useWideTable";
import { DictateField } from "@/components/DictateField";
import { DateField, TimeField } from "@/components/pickers";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Field, FieldRow } from "@/components/ui/Field";
import { Pressable } from "@/components/ui/Press";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { B, BS } from "@/design/bento";
import { useNeeds } from "@/hooks/useNeeds";
import { useProcedures } from "@/hooks/useProcedures";
import { useRole } from "@/hooks/useRole";
import { useTheme } from "@/hooks/useTheme";
import { fmtDateShort, fmtTime } from "@/lib/dates";
import { initial } from "@/lib/format";
import { patientMatches } from "@/lib/patientSearch";
import { whatsappLink } from "@/lib/phone";
import { waPhone, waName } from "@/lib/guardian";
import { absentLabel, type NeedKind, type NeedRow } from "@/lib/needs";
import { deleteWithUndo } from "@/lib/undoDelete";
import { PART_LABEL } from "@/lib/waitlist";
import { useClinic } from "@/store/useClinic";
import { useExtras } from "@/store/useExtras";
import { useSettings } from "@/store/useSettings";
import { toast } from "@/store/useToast";
import type { PartOfDay, WaitEntry } from "@/types/extras";

const PARTS: PartOfDay[] = ["any", "morning", "afternoon", "evening"];

const STATUS_LABEL: Record<WaitEntry["status"], string> = {
  waiting: "ينتظر",
  notified: "تمت مراسلته",
  booked: "حُجز له",
  dropped: "أُسقط",
};
const STATUS_TONE: Record<WaitEntry["status"], BPillTone> = {
  waiting: "info",
  notified: "warn",
  booked: "good",
  dropped: "gray",
};

/** نوع الاحتياج: النص ولون الشارة */
const KIND: Record<NeedKind, { label: string; tone: BPillTone }> = {
  plan: { label: "خطة علاج", tone: "info" },
  ortho: { label: "تقويم", tone: "navy" },
  lab: { label: "مخبر", tone: "warn" },
  manual: { label: "انتظار", tone: "gray" },
};

/** منذ متى سُجّل في الانتظار (جديد / منذ 3 أيام / منذ أسبوع…) */
function ageLabel(createdAt: number): string {
  const days = Math.floor((Date.now() - createdAt) / 86400000);
  if (days <= 0) return "جديد";
  if (days === 1) return "منذ يوم";
  if (days === 2) return "منذ يومين";
  if (days < 7) return `منذ ${days} أيام`;
  if (days < 14) return "منذ أسبوع";
  if (days < 30) return `منذ ${Math.floor(days / 7)} أسابيع`;
  return "منذ أكثر من شهر";
}

/** قائمة الانتظار بشكل bento: تبويبان («يحتاجون موعدًا» و«منتهية»)، صفوف ببطاقة قائمة واحدة، وزر «+ إضافة للانتظار» */
export function WaitlistBento() {
  useTheme();
  const router = useRouter();
  const procedures = useProcedures();
  const asTable = useWideTable();
  const rw = useRole().can("clinic_waitlist", true);
  const waitlist = useExtras((s) => s.waitlist);
  const addWait = useExtras((s) => s.addWait);
  const setWaitStatus = useExtras((s) => s.setWaitStatus);
  const removeWait = useExtras((s) => s.removeWait);
  const patients = useClinic((s) => s.patients);
  const clinicName = useSettings((s) => s.clinicName);
  const byId = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);
  const waitById = useMemo(() => new Map(waitlist.map((w) => [w.id, w])), [waitlist]);

  const [tab, setTab] = useState<"need" | "closed">("need");
  const [windowDays, setWindowDays] = useState(7);
  const needs = useNeeds(windowDays);
  const [open, setOpen] = useState(false);
  const [patientId, setPatientId] = useState<string | undefined>();
  const [q, setQ] = useState("");
  const [procedure, setProcedure] = useState("كشف واستشارة");
  const [part, setPart] = useState<PartOfDay>("any");
  const [from, setFrom] = useState<string | undefined>();
  const [to, setTo] = useState<string | undefined>();
  const [day, setDay] = useState<string | undefined>();
  const [time, setTime] = useState<string | undefined>();
  const [notes, setNotes] = useState("");

  /** المنتهية: المحجوزة والمُسقطة، الأحدث أولًا */
  const closed = useMemo(
    () => waitlist.filter((w) => w.status === "booked" || w.status === "dropped").sort((a, b) => b.createdAt - a.createdAt),
    [waitlist],
  );
  const matches = useMemo(() => patients.filter((p) => patientMatches(p, q)).slice(0, 30), [patients, q]);

  const reset = () => {
    setPatientId(undefined);
    setQ("");
    setProcedure("كشف واستشارة");
    setPart("any");
    setFrom(undefined);
    setTo(undefined);
    setDay(undefined);
    setTime(undefined);
    setNotes("");
  };
  const openNew = () => {
    reset();
    setOpen(true);
  };
  const save = () => {
    if (!patientId) return toast("اختر المريض", "warn");
    if (from && to && from > to) return toast("تاريخ البداية بعد النهاية.", "warn");
    addWait({ patientId, procedure: procedure.trim() || "كشف واستشارة", part, from, to, date: day, time, notes: notes.trim() || undefined });
    setOpen(false);
    reset();
  };

  /** واتساب لصف احتياج (نفس نص الكلاسيكي) */
  const whatsapp = (r: NeedRow) => {
    if (!waPhone(r.patient)) return;
    if (r.waitId) setWaitStatus(r.waitId, "notified");
    const what = `${r.procedure}${r.teeth.length ? ` (سن ${r.teeth.join("،")})` : ""}`;
    Linking.openURL(
      whatsappLink(waPhone(r.patient)!, `السلام عليكم ${waName(r.patient)}، نودّ ترتيب موعدك القادم: ${what}. متى يناسبك؟${clinicName ? ` — ${clinicName}` : ""}`),
    );
  };

  const renderNeed = ({ item: r, index }: { item: NeedRow; index: number }) => {
    const k = KIND[r.kind];
    const w = r.waitId ? waitById.get(r.waitId) : undefined;
    const reason = w ? `${r.reason} • ${ageLabel(w.createdAt)}` : r.reason;
    return (
      <View style={cardRowStyle(index, needs.length)}>
        <View style={{ paddingVertical: 8, gap: 4, borderBottomWidth: index === needs.length - 1 ? 0 : 1, borderBottomColor: B.line2 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Pressable
              onPress={() => router.push({ pathname: "/clinic/patient/[id]", params: { id: r.patient.id } })}
              accessibilityLabel={r.patient.name}
              style={{ flex: 1, minWidth: 0, minHeight: BS.touch, justifyContent: "center" }}
            >
              <Text w="bold" numberOfLines={1} style={{ fontSize: 15, color: B.ink, lineHeight: 22 }}>
                {r.patient.name}
              </Text>
              <Text numberOfLines={2} style={{ fontSize: 13, color: B.muted, lineHeight: 20 }}>
                {r.procedure}
                {r.teeth.length ? ` • سن ${r.teeth.join("،")}` : ""}
              </Text>
            </Pressable>
            <View style={{ alignItems: "flex-end", gap: 4 }}>
              <BPill label={k.label} tone={k.tone} />
              {r.absentWeeks ? <BPill label={absentLabel(r.absentWeeks)} tone="bad" /> : null}
            </View>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Ionicons name={r.overdue ? "alert-circle" : "time-outline"} size={15} color={r.overdue ? B.badInk : B.muted} />
            <Text numberOfLines={2} style={{ flex: 1, fontSize: 12, color: r.overdue ? B.badInk : B.muted }}>
              {reason}
            </Text>
          </View>
          <BActions>
            <BBtn label="احجز" icon="calendar" onPress={() => router.push({ pathname: "/clinic/appointment-form", params: bookParams(r) })} />
            {waPhone(r.patient) ? <BBtn label="واتساب" icon="logo-whatsapp" variant="good" onPress={() => whatsapp(r)} /> : null}
            {r.waitId ? <BBtn label="إسقاط" icon="close" variant="soft" onPress={() => setWaitStatus(r.waitId!, "dropped")} /> : null}
          </BActions>
        </View>
      </View>
    );
  };

  const renderClosed = ({ item: w, index }: { item: WaitEntry; index: number }) => {
    const p = byId.get(w.patientId);
    const sub =
      `${w.procedure} • ${PART_LABEL[w.part]}` +
      (w.date ? ` • ${fmtDateShort(w.date)}` : "") +
      (w.time ? ` ${fmtTime(w.time)}` : "") +
      (w.from || w.to ? ` • ${w.from ? fmtDateShort(w.from) : "…"} → ${w.to ? fmtDateShort(w.to) : "…"}` : "");
    return (
      <View style={cardRowStyle(index, closed.length)}>
        <View style={{ paddingVertical: 8, gap: 4, borderBottomWidth: index === closed.length - 1 ? 0 : 1, borderBottomColor: B.line2 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text w="bold" numberOfLines={1} style={{ fontSize: 15, color: B.ink, lineHeight: 22 }}>
                {p?.name ?? "مريض محذوف"}
              </Text>
              <Text numberOfLines={2} style={{ fontSize: 13, color: B.muted, lineHeight: 20 }}>
                {sub}
              </Text>
            </View>
            <BPill label={STATUS_LABEL[w.status]} tone={STATUS_TONE[w.status]} />
          </View>
          {w.notes ? (
            <Text numberOfLines={3} style={{ fontSize: 13, color: B.ink }}>
              {w.notes}
            </Text>
          ) : null}
          {rw ? (
            <BActions style={{ alignItems: "center" }}>
              <BBtn label="إعادة للانتظار" icon="refresh" variant="soft" onPress={() => setWaitStatus(w.id, "waiting")} />
              <BBtn
                icon="trash-outline"
                variant="bad"
                flex={false}
                accessibilityLabel="حذف من قائمة الانتظار"
                onPress={() => deleteWithUndo(useExtras, "waitlist", w.id, () => removeWait(w.id), "حُذف من قائمة الانتظار")}
              />
            </BActions>
          ) : null}
        </View>
      </View>
    );
  };

  const needHeader = (
    <View style={{ gap: BS.gap, marginBottom: BS.gapLg }}>
      <BChipRow>
        {[7, 14, 30].map((d) => (
          <BChip key={d} label={`${d} يومًا`} selected={windowDays === d} onPress={() => setWindowDays(d)} />
        ))}
      </BChipRow>
      <Text style={{ fontSize: 12, color: B.muted, lineHeight: 18 }}>
        كل من له بند خطة بلا موعد، أو تقويم مستحق، أو عمل مخبر وصل، أو سُجّل يدويًا{rw ? ". اضغط «+ إضافة للانتظار» لإضافة مريض يدويًا." : "."}
      </Text>
      <LinkApptsHint />
    </View>
  );

  return (
    <BScreen
      title="قائمة الانتظار"
      subtitle={`${needs.length} ينتظرون`}
      back
      scroll={false}
      stickyHeader={
        <BChipRow>
          <BChip label={`يحتاجون موعدًا (${needs.length})`} selected={tab === "need"} onPress={() => setTab("need")} />
          <BChip label="منتهية" selected={tab === "closed"} onPress={() => setTab("closed")} />
        </BChipRow>
      }
      cta={rw ? { label: "+ إضافة للانتظار", onPress: openNew } : undefined}
      overlay={
        <Sheet visible={open} onClose={() => setOpen(false)} title="إضافة للانتظار">
          <FieldRow label="المريض">
            {patientId ? (
              <Chip label={byId.get(patientId)?.name ?? ""} selected icon="checkmark" onPress={() => setPatientId(undefined)} />
            ) : (
              <View>
                <Field value={q} onChangeText={setQ} placeholder="بحث بالاسم أو الهاتف" />
                {matches.map((p) => (
                  <Pressable
                    key={p.id}
                    onPress={() => setPatientId(p.id)}
                    style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: BS.touch, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: B.line2 }}
                  >
                    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: B.light, alignItems: "center", justifyContent: "center" }}>
                      <Text w="bold" style={{ fontSize: 14, color: B.ink }}>
                        {initial(p.name)}
                      </Text>
                    </View>
                    <Text w="semi" numberOfLines={1} style={{ flex: 1, fontSize: 14, color: B.ink }}>
                      {p.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </FieldRow>
          <FieldRow label="الإجراء">
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {procedures.slice(0, 6).map((p) => (
                <Chip key={p.name} label={p.name} selected={procedure === p.name} onPress={() => setProcedure(p.name)} />
              ))}
            </View>
          </FieldRow>
          <FieldRow label="الوقت المناسب">
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {PARTS.map((x) => (
                <Chip key={x} label={PART_LABEL[x]} selected={part === x} onPress={() => setPart(x)} />
              ))}
            </View>
          </FieldRow>
          <DateField label="يوم محدد (اختياري)" value={day} onChange={setDay} clearable placeholder="بدون تحديد" />
          <TimeField label="ساعة محددة (اختياري)" value={time} onChange={setTime} clearable onClear={() => setTime(undefined)} placeholder="بدون تحديد" />
          <DateField label="من تاريخ (اختياري)" value={from} onChange={setFrom} clearable placeholder="أي يوم" />
          <DateField label="إلى تاريخ (اختياري)" value={to} onChange={setTo} clearable placeholder="بلا حد" />
          <DictateField label="ملاحظات" value={notes} onChangeText={setNotes} multiline />
          <Button label="إضافة" icon="checkmark" onPress={save} />
        </Sheet>
      }
    >
      {tab === "need" && asTable && needs.length > 0 ? (
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 16 }}>
          {needHeader}
          <NeedsTable rows={needs} canWrite={rw} />
        </ScrollView>
      ) : tab === "need" ? (
        <FlatList
          data={needs}
          keyExtractor={(r) => r.key}
          renderItem={renderNeed}
          ListHeaderComponent={needHeader}
          ListEmptyComponent={
            <BEmpty
              icon="todo-hourglass"
              title="لا أحد يحتاج موعدًا"
              hint={`لا بنود مستحقة خلال ${windowDays} يومًا`}
              actionLabel={rw ? "إضافة للانتظار" : undefined}
              onAction={rw ? openNew : undefined}
            />
          }
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 16 }}
        />
      ) : (
        <FlatList
          data={closed}
          keyExtractor={(w) => w.id}
          renderItem={renderClosed}
          ListEmptyComponent={<BEmpty icon="todo-hourglass" title="لا شيء هنا" hint="المحجوزة والمُسقطة تظهر هنا" />}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 16 }}
        />
      )}
    </BScreen>
  );
}
