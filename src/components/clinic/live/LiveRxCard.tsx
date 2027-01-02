import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { DictateField } from "@/components/ui/DictateField";
import { RxAssist } from "@/components/clinic/tools/RxAssist";
import { WarningLines } from "@/components/clinic/patient/MedicalAlertBar";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { Clr } from "@/design/ui";
import { drugAllergyConflicts, drugWarnings, patientFlags } from "@/lib/patients/alerts";
import { clearRxDraft, getRxDraft, linesToSave, rxDrugsLine, rxSetsFor, rxStamp, setRxDraft, visitRx } from "@/lib/visit/liveRx";
import { buildSet } from "@/lib/rx/rxSafety";
import { applyRxTemplate } from "@/lib/treatment/templates";
import { deleteWithUndo } from "@/lib/common/undoDelete";
import { useClinic } from "@/store/clinic/useClinic";
import { toast } from "@/store/ui/useToast";
import { useUiPrefs } from "@/store/settings/useUiPrefs";
import type { Appointment, Patient, PrescriptionLine } from "@/types";

/**
 * بطاقة «الوصفة» في الجلسة الجارية (الدفعة 6): زر «وصفة» يفتح مساعد الوصفة نفسه (`RxAssist`: جرعات العمر والتداخلات والبدائل)
 * مع وصفات جاهزة مقترحة لإجراء الموعد. تُحفظ بمعرّف الزيارة (`sessionId`) فتظهر في «ما حدث اليوم» بربط دقيق.
 * المسودة تبقى إن أُغلقت الورقة قبل الحفظ، ويُنبَّه قبل إنهاء الزيارة إن بقي فيها دواء. تعارض الحساسية يتطلب تأكيدًا صريحًا كما في الشاشة المنفصلة.
 */
export function LiveRxCard({ appt, patient }: { appt: Appointment; patient: Patient }) {
  const chair = useUiPrefs((s) => s.chairMode);
  const all = useClinic((s) => s.prescriptions);
  const add = useClinic((s) => s.addPrescription);
  const remove = useClinic((s) => s.removePrescription);
  const green = TYPE_META.private.hex;
  const first = useMemo(() => getRxDraft(appt.id), [appt.id]);
  const [lines, setLines] = useState<PrescriptionLine[]>(first.lines);
  const [notes, setNotes] = useState(first.notes);
  const [open, setOpen] = useState(first.lines.length > 0);
  const saving = useRef(false);

  // المسودة تُحفظ عند كل تغيير (تبقى عند إغلاق الورقة)
  useEffect(() => setRxDraft(appt.id, { lines, notes }), [appt.id, lines, notes]);

  const mine = useMemo(() => visitRx(all, appt), [all, appt]);
  const suggested = useMemo(() => rxSetsFor(appt, patient.birthYear), [appt, patient.birthYear]);
  const warnings: string[] = useMemo(() => Array.from(new Set<string>(lines.flatMap((l) => drugWarnings(patientFlags(patient), l.drug)))), [lines, patient]);

  const applySet = (id: string) => {
    const set = suggested.find((s) => s.id === id);
    if (!set) return;
    const r = buildSet(set, patient);
    const m = applyRxTemplate({ lines, notes }, { id: set.id, name: set.title, lines: r.lines, notes: r.notes });
    setLines(m.lines);
    setNotes(m.notes);
    if (m.added === 0) toast("أدوية هذه الوصفة موجودة أصلًا", "info");
    else if (r.messages.length) toast(r.messages[0], "warn");
  };

  const setLine = (i: number, patch: Partial<PrescriptionLine>) => setLines((ls) => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)));

  const reset = () => {
    clearRxDraft(appt.id);
    setLines([]);
    setNotes("");
    setOpen(false);
  };

  const save = () => {
    if (saving.current) return;
    const r = linesToSave(lines, mine);
    if (!r.lines.length) return toast(r.skipped ? "هذه الأدوية موصوفة في هذه الزيارة أصلًا" : "أضف دواءً واحدًا على الأقل", "warn");
    const commit = () => {
      saving.current = true;
      add({ patientId: patient.id, date: appt.date, lines: r.lines, notes: notes.trim() || undefined, ...rxStamp(useClinic.getState().appointments.find((a) => a.id === appt.id) ?? appt) });
      toast(`حُفظت الوصفة (${r.lines.length} دواء) وربطت بهذه الزيارة`, "success");
      reset();
      saving.current = false;
    };
    // تعارض حساسية مباشر: تأكيد صريح من الطبيب قبل الحفظ (كالشاشة المنفصلة)
    const hits = r.lines.flatMap((l) => drugAllergyConflicts(patientFlags(patient), l.drug).map((w) => `${l.drug}: ${w}`));
    if (hits.length) {
      Alert.alert("تحذير حساسية", `${hits.join("\n")}\n\nهل تريد حفظ الوصفة رغم ذلك؟`, [
        { text: "رجوع", style: "cancel" },
        { text: "حفظ رغم التحذير", style: "destructive", onPress: commit },
      ]);
      return;
    }
    commit();
  };

  return (
    <View>
      <View className="flex-row items-center justify-between mb-1">
        <Text w="semi" className="text-sm">الوصفة</Text>
        <Button small={!chair} large={chair} variant={open ? "soft" : "outline"} icon={open ? "chevron-up" : "medkit-outline"} label={open ? "إخفاء" : "وصفة"} onPress={() => setOpen((v) => !v)} />
      </View>

      {mine.map((p) => (
        <View key={p.id} className="flex-row items-center gap-2 py-1.5 border-t border-line">
          <Ionicons name="checkmark-circle" size={chair ? 22 : 18} color={green} />
          <Text className={chair ? "flex-1 text-base" : "flex-1 text-sm"} numberOfLines={2}>وُصف في هذه الزيارة: {rxDrugsLine(p)}</Text>
          <Pressable hitSlop={10} accessibilityLabel="حذف الوصفة" onPress={() => deleteWithUndo(useClinic, "prescriptions", p.id, () => remove(p.id), "حُذفت الوصفة")}>
            <Ionicons name="trash-outline" size={chair ? 24 : 20} color={Clr.bad} />
          </Pressable>
        </View>
      ))}
      {!open && !mine.length ? <Text className="text-xs text-muted">{suggested.length ? `مقترح لهذا الإجراء: ${suggested.map((s) => s.title).join("، ")}` : "اضغط «وصفة» لكتابة وصفة تُربط بهذه الزيارة."}</Text> : null}

      {open ? (
        <View className="mt-1">
          {suggested.length ? (
            <View className="mb-2">
              <Text w="semi" className="text-xs text-muted mb-1">مقترحة لهذا الإجراء</Text>
              <View className="flex-row flex-wrap gap-2">
                {suggested.map((s) => (
                  <Chip key={s.id} label={s.title} selected={false} color={green} onPress={() => applySet(s.id)} />
                ))}
              </View>
            </View>
          ) : null}
          <WarningLines lines={warnings} />
          <RxAssist patient={patient} lines={lines} onLines={setLines} notes={notes} onNotes={setNotes} color={green} />
          {lines.map((l, i) => (
            <View key={i} className="mb-2 border-t border-line pt-1">
              <View className="flex-row items-center justify-between">
                <Text w="semi" className="text-xs text-muted">دواء {i + 1}</Text>
                <Pressable hitSlop={10} accessibilityLabel="حذف الدواء" onPress={() => setLines((ls) => ls.filter((_, k) => k !== i))}>
                  <Ionicons name="close-circle" size={20} color={Clr.bad} />
                </Pressable>
              </View>
              <Field label="الدواء" value={l.drug} onChangeText={(v) => setLine(i, { drug: v })} />
              <Field label="الجرعة" value={l.dosage} onChangeText={(v) => setLine(i, { dosage: v })} placeholder="حبة × 3 مرات يوميًا" />
            </View>
          ))}
          <Button small variant="outline" icon="add" label="إضافة دواء يدويًا" onPress={() => setLines((ls) => [...ls, { drug: "", dosage: "" }])} />
          <View className="mt-2">
            <DictateField label="تعليمات إضافية" value={notes} onChangeText={setNotes} multiline placeholder="مثال: غسول بعد الوجبات" bigMic={chair} />
          </View>
          <View className="flex-row gap-2 mt-2">
            <View className="flex-1">
              <Button small={!chair} large={chair} type="private" icon="checkmark" label="حفظ الوصفة" onPress={save} />
            </View>
            {lines.length || notes.trim() ? (
              <View className="flex-1">
                <Button small={!chair} large={chair} variant="soft" label="مسح المسودة" onPress={reset} />
              </View>
            ) : null}
          </View>
          {chair ? null : <Text className="text-xs text-muted mt-1">تُحفظ بتاريخ الزيارة ومعرّفها؛ وتبقى مسودتك إن أغلقت النافذة قبل الحفظ.</Text>}
        </View>
      ) : null}
    </View>
  );
}
