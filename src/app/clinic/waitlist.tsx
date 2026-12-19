import { patientMatches } from "@/lib/patientSearch";
import { deleteWithUndo } from "@/lib/undoDelete";
import { toast } from "@/store/useToast";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useMemo, useState } from "react";
import { Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { DateField, TimeField } from "@/components/pickers";
import { DictateField } from "@/components/DictateField";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip, Segmented } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Fab } from "@/components/ui/Fab";
import { Field, FieldRow } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Sheet } from "@/components/ui/Sheet";
import { useRole } from "@/hooks/useRole";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { useTheme } from "@/hooks/useTheme";
import { fmtDateShort, fmtTime } from "@/lib/dates";
import { initial } from "@/lib/format";
import { whatsappLink } from "@/lib/phone";
import { waPhone, waName } from "@/lib/guardian";
import { PART_LABEL } from "@/lib/waitlist";
import { useClinic } from "@/store/useClinic";
import { useExtras } from "@/store/useExtras";
import { useSettings } from "@/store/useSettings";
import type { PartOfDay, WaitEntry } from "@/types/extras";
import { useProcedures } from "@/hooks/useProcedures";
import { NeedsList } from "@/components/clinic/NeedsList";
import { NeedsTable } from "@/components/clinic/tables/NeedsTable";
import { useWideTable } from "@/hooks/useWideTable";
import { LinkApptsHint } from "@/components/clinic/LinkApptsHint";
import { useNeeds } from "@/hooks/useNeeds";
import { waText } from "@/lib/waText";
import { useClinicBento } from "@/hooks/useBento";
import { WaitlistBento } from "@/components/bento/screens/WaitlistBento";

const PARTS: PartOfDay[] = ["any", "morning", "afternoon", "evening"];
const STATUS_LABEL: Record<WaitEntry["status"], string> = {
  waiting: "ينتظر",
  notified: "تمت مراسلته",
  booked: "حُجز له",
  dropped: "أُسقط",
};

/** قائمة الانتظار: مرضى يريدون موعدًا أبكر. عند إلغاء موعد يقترح التطبيق من يناسبه الوقت. */
function WaitlistClassic() {
  const procedures = useProcedures();
  const asTable = useWideTable();
  useTheme();
  const router = useRouter();
  const green = TYPE_META.private.hex;
  const rw = useRole().can("clinic_waitlist", true);
  const waitlist = useExtras((s) => s.waitlist);
  const addWait = useExtras((s) => s.addWait);
  const setWaitStatus = useExtras((s) => s.setWaitStatus);
  const removeWait = useExtras((s) => s.removeWait);
  const patients = useClinic((s) => s.patients);
  const clinicName = useSettings((s) => s.clinicName);
  const byId = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);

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

  const list = useMemo(
    () =>
      waitlist
        .filter((w) => w.status === "booked" || w.status === "dropped")
        .sort((a, b) => b.createdAt - a.createdAt), // الأحدث أولًا
    [waitlist, tab],
  );
  const matches = useMemo(
    () => patients.filter((p) => patientMatches(p, q)).slice(0, 30),
    [patients, q],
  );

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
  const save = () => {
    if (!patientId) return toast("اختر المريض", "warn");
    if (from && to && from > to) return toast("تاريخ البداية بعد النهاية.", "warn");
    addWait({ patientId, procedure: procedure.trim() || "كشف واستشارة", part, from, to, date: day, time, notes: notes.trim() || undefined });
    setOpen(false);
    reset();
  };

  return (
    <Screen
      title="يحتاجون موعدًا"
      subtitle="خطة العلاج • التقويم • المخبر • الانتظار"
      back
      overlay={
        !rw ? undefined : <Fab
          color={green}
          onPress={() => {
            reset();
            setOpen(true);
          }}
        />
      }
    >
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "need", label: `يحتاجون موعدًا (${needs.length})` },
          { value: "closed", label: "منتهية" },
        ]}
      />
      {tab === "need" ? (
        <View className="mt-4">
          <View className="flex-row gap-2 mb-3">
            {[7, 14, 30].map((d) => (
              <Chip key={d} label={`${d} يومًا`} selected={windowDays === d} color={green} onPress={() => setWindowDays(d)} />
            ))}
          </View>
          <Text className="text-xs text-muted mb-3">
            كل من له بند خطة بلا موعد، أو تقويم مستحق، أو عمل مخبر وصل، أو سُجّل يدويًا. اضغط + لإضافة مريض يدويًا.
          </Text>
          <LinkApptsHint />
          {needs.length === 0 ? (
            <EmptyState
              icon="checkmark-circle-outline"
              title="لا أحد يحتاج موعدًا"
              hint={`لا بنود مستحقة خلال ${windowDays} يومًا`}
              actionLabel={rw ? "إضافة للانتظار" : undefined}
              onAction={rw ? () => { reset(); setOpen(true); } : undefined}
            />
          ) : asTable ? (
            <NeedsTable rows={needs} canWrite={rw} />
          ) : (
            <NeedsList rows={needs} />
          )}
        </View>
      ) : null}
      <View className="mt-4" style={{ display: tab === "closed" ? "flex" : "none" }}>
        {list.length === 0 ? (
          <EmptyState icon="hourglass-outline" title="لا شيء هنا" hint="المحجوزة والمُسقطة تظهر هنا" />
        ) : (
          list.map((w) => {
            const p = byId.get(w.patientId);
            return (
              <Card key={w.id} accent="private" className="mb-3">
                <View className="flex-row items-center gap-3">
                  <View className="w-10 h-10 rounded-full bg-private-soft items-center justify-center">
                    <Text w="bold" className="text-private-ink">
                      {initial(p?.name ?? "؟")}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text w="bold">{p?.name ?? "مريض محذوف"}</Text>
                    <Text className="text-xs text-muted">
                      {w.procedure} • {PART_LABEL[w.part]}
                      {w.date ? ` • ${fmtDateShort(w.date)}` : ""}
                      {w.time ? ` ${fmtTime(w.time)}` : ""}
                      {w.from || w.to ? ` • ${w.from ? fmtDateShort(w.from) : "…"} → ${w.to ? fmtDateShort(w.to) : "…"}` : ""}
                    </Text>
                  </View>
                  <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: w.status === "notified" ? Clr.warnBg : Clr.bgSoft }}>
                    <Text w="semi" className="text-xs" style={{ color: w.status === "notified" ? Clr.warnInk : Clr.soft }}>
                      {STATUS_LABEL[w.status]}
                    </Text>
                  </View>
                </View>
                {w.notes ? <Text className="text-sm mt-2">{w.notes}</Text> : null}
                {rw ? <View className="flex-row flex-wrap gap-2 mt-3">
                  {w.status === "waiting" || w.status === "notified" ? (
                    <>
                      <Chip
                        label="احجز"
                        icon="calendar"
                        color={green}
                        onPress={() => {
                          const params: Record<string, string> = { patientId: w.patientId, procedure: w.procedure, waitId: w.id };
                          const d = w.date ?? w.from;
                          if (d) params.date = d;
                          if (w.time) params.startTime = w.time;
                          router.push({ pathname: "/clinic/appointment-form", params });
                        }}
                      />
                      {waPhone(p) ? (
                        <Chip
                          label="واتساب"
                          icon="logo-whatsapp"
                          color={Clr.good}
                          onPress={() => {
                            setWaitStatus(w.id, "notified");
                            Linking.openURL(
                              whatsappLink(waPhone(p)!, waText("waitlist", { name: waName(p), clinic: clinicName })),
                            );
                          }}
                        />
                      ) : null}
                      <Chip label="إسقاط" icon="close" onPress={() => setWaitStatus(w.id, "dropped")} />
                    </>
                  ) : (
                    <Chip label="إعادة للانتظار" icon="refresh" onPress={() => setWaitStatus(w.id, "waiting")} />
                  )}
                  <Pressable
                    hitSlop={8}
                    className="justify-center"
                    onPress={() =>
                      deleteWithUndo(useExtras, "waitlist", w.id, () => removeWait(w.id), "حُذف من قائمة الانتظار")
                    }
                  >
                    <Ionicons name="trash-outline" size={18} color={Clr.faint} />
                  </Pressable>
                </View> : null}
              </Card>
            );
          })
        )}
      </View>

      <Sheet visible={open} onClose={() => setOpen(false)} title="إضافة للانتظار">
        <FieldRow label="المريض">
          {patientId ? (
            <Chip label={byId.get(patientId)?.name ?? ""} selected color={green} icon="checkmark" onPress={() => setPatientId(undefined)} />
          ) : (
            <View>
              <Field value={q} onChangeText={setQ} placeholder="بحث بالاسم أو الهاتف" />
              {matches.map((p) => (
                <Pressable key={p.id} onPress={() => setPatientId(p.id)} className="flex-row items-center gap-3 py-2 border-b border-line">
                  <View className="w-8 h-8 rounded-full bg-private-soft items-center justify-center">
                    <Text w="bold" className="text-private-ink">
                      {initial(p.name)}
                    </Text>
                  </View>
                  <Text w="semi">{p.name}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </FieldRow>
        <FieldRow label="الإجراء">
          <View className="flex-row flex-wrap gap-2">
            {procedures.slice(0, 6).map((p) => (
              <Chip key={p.name} label={p.name} selected={procedure === p.name} color={green} onPress={() => setProcedure(p.name)} />
            ))}
          </View>
        </FieldRow>
        <FieldRow label="الوقت المناسب">
          <View className="flex-row flex-wrap gap-2">
            {PARTS.map((x) => (
              <Chip key={x} label={PART_LABEL[x]} selected={part === x} color={green} onPress={() => setPart(x)} />
            ))}
          </View>
        </FieldRow>
        <DateField label="يوم محدد (اختياري)" value={day} onChange={setDay} clearable placeholder="بدون تحديد" />
        <TimeField label="ساعة محددة (اختياري)" value={time} onChange={setTime} clearable onClear={() => setTime(undefined)} placeholder="بدون تحديد" />
        <DateField label="من تاريخ (اختياري)" value={from} onChange={setFrom} clearable placeholder="أي يوم" />
        <DateField label="إلى تاريخ (اختياري)" value={to} onChange={setTo} clearable placeholder="بلا حد" />
        <DictateField label="ملاحظات" value={notes} onChangeText={setNotes} multiline />
        <Button label="إضافة" icon="checkmark" type="private" onPress={save} />
      </Sheet>
    </Screen>
  );
}

/** يختار النسخة حسب «شكل شاشات العيادة» في الإعدادات */
export default function WaitlistScreen() {
  return useClinicBento() ? <WaitlistBento /> : <WaitlistClassic />;
}
