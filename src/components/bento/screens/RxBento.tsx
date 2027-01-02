import { useMemo, useState } from "react";
import { Alert, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { DateField } from "@/components/ui/pickers";
import { WarningLines } from "@/components/clinic/patient/MedicalAlertBar";
import { RxAssist } from "@/components/clinic/tools/RxAssist";
import { BBtn, BChip, BChipRow, BEmpty, BInput, BLabel, BScreen, BSub, BTile } from "@/components/bento/kit";
import { Text } from "@/components/ui/Text";
import { B } from "@/design/bento";
import { useTheme } from "@/hooks/ui/useTheme";
import { drugAllergyConflicts, drugWarnings, patientFlags } from "@/lib/patients/alerts";
import { todayISO } from "@/lib/common/dates";
import { dosageText } from "@/lib/rx/dosage";
import { uid } from "@/lib/common/id";
import { applyRxTemplate, rxTemplateFrom, sanitizeRxTemplates } from "@/lib/treatment/templates";
import { actWithUndo } from "@/lib/common/undoDelete";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import { toast } from "@/store/ui/useToast";
import type { PrescriptionLine } from "@/types";

import { visitStamp } from "@/lib/visit/visitStamp";
/** وصفة جديدة بشكل bento: قوالب، دليل أدوية، أسطر دواء وجرعة، فحص الحساسية قبل الحفظ */
export function RxBento() {
  useTheme();
  const router = useRouter();
  const { patientId } = useLocalSearchParams<{ patientId: string }>();
  const patient = useClinic((s) => s.patients.find((p) => p.id === patientId));
  const allDrugs = useClinic((s) => s.drugs);
  const drugs = useMemo(() => allDrugs.filter((d) => d.active), [allDrugs]);
  const addPrescription = useClinic((s) => s.addPrescription);

  const [date, setDate] = useState(todayISO());
  const [lines, setLines] = useState<PrescriptionLine[]>([]);
  const [notes, setNotes] = useState("");
  const rawTpls = useSettings((s) => s.rxTemplates);
  const updateSettings = useSettings((s) => s.update);
  const tpls = useMemo(() => sanitizeRxTemplates(rawTpls), [rawTpls]);

  if (!patient) {
    return (
      <BScreen title="وصفة" back>
        <BEmpty icon="tooth" title="المريض غير موجود" />
      </BScreen>
    );
  }

  const setLine = (i: number, patch: Partial<PrescriptionLine>) => setLines((ls) => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)));

  /** قالب: يضيف أدويته غير الموجودة ويدمج التعليمات. تمرّ الأسطر بعدها على فحص الحساسية كالمعتاد */
  const applyTpl = (id: string) => {
    const t = tpls.find((x) => x.id === id);
    if (!t) return;
    const r = applyRxTemplate({ lines, notes }, t);
    setLines(r.lines);
    setNotes(r.notes);
    if (r.added === 0) toast("أدوية هذا القالب موجودة في الوصفة أصلًا", "info");
  };

  const saveTpl = () => {
    const t = rxTemplateFrom(uid(), lines, notes, tpls);
    if (!t) {
      toast("أضف دواءً أولًا ليُحفظ قالب", "warn");
      return;
    }
    actWithUndo(
      `حُفظ القالب «${t.name}»`,
      () => updateSettings({ rxTemplates: [...tpls, t] }),
      () => updateSettings({ rxTemplates: sanitizeRxTemplates(useSettings.getState().rxTemplates).filter((x) => x.id !== t.id) }),
    );
  };

  const save = () => {
    const clean = lines.map((l) => ({ drug: l.drug.trim(), dosage: l.dosage.trim() })).filter((l) => l.drug);
    if (clean.length === 0) {
      toast("أضف دواءً واحدًا على الأقل", "warn");
      return;
    }
    const commit = () => {
      addPrescription({ patientId: patient.id, date, lines: clean, notes: notes.trim() || undefined, ...visitStamp(patient.id, date) });
      router.back();
    };
    // تعارض حساسية مباشر: لا نحفظ بصمت، بل بتأكيد صريح من الطبيب
    const hits = clean.flatMap((l) => drugAllergyConflicts(patientFlags(patient), l.drug).map((w) => `${l.drug}: ${w}`));
    if (hits.length) {
      Alert.alert("تحذير حساسية", `${hits.join("\n")}\n\nهل تريد حفظ الوصفة رغم ذلك؟`, [
        { text: "رجوع", style: "cancel" },
        { text: "حفظ رغم التحذير", style: "destructive", onPress: commit },
      ]);
      return;
    }
    commit();
  };

  const flags = patientFlags(patient);
  const warnings: string[] = Array.from(new Set<string>(lines.flatMap((l) => drugWarnings(flags, l.drug))));
  const filled = lines.filter((l) => l.drug.trim()).length;

  return (
    <BScreen
      title="وصفة جديدة"
      subtitle={patient.name}
      back
      stats={[{ label: "أدوية في الوصفة", value: filled }]}
      cta={{ label: "حفظ الوصفة", icon: "checkmark", onPress: save }}
    >
      <DateField label="التاريخ" value={date} onChange={(v) => v && setDate(v)} />
      <WarningLines lines={warnings} />
      <RxAssist patient={patient} lines={lines} onLines={setLines} notes={notes} onNotes={setNotes} />

      {tpls.length > 0 ? (
        <View>
          <BLabel>قوالبي (اضغط لإضافة أدويتها)</BLabel>
          <BChipRow>
            {tpls.map((t) => (
              <BChip key={t.id} label={t.name} onPress={() => applyTpl(t.id)} />
            ))}
          </BChipRow>
        </View>
      ) : null}

      {drugs.length > 0 ? (
        <View>
          <BLabel>من دليل الأدوية (اضغط للإضافة)</BLabel>
          <BChipRow>
            {drugs.map((d) => (
              <BChip key={d.id} label={d.name} onPress={() => setLines((ls) => [...ls, { drug: d.name, dosage: dosageText(d) }])} />
            ))}
          </BChipRow>
        </View>
      ) : (
        <Text style={{ fontSize: 12, color: B.muted }}>يمكنك تجهيز أدوية متكررة من «دليل الأدوية» في شاشة العيادة.</Text>
      )}

      {lines.map((l, i) => (
        <BTile key={i} tone="light" gap={6}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <BSub>دواء {i + 1}</BSub>
            <BBtn icon="close-circle" variant="bad" flex={false} accessibilityLabel={`حذف الدواء ${i + 1}`} onPress={() => setLines((ls) => ls.filter((_, k) => k !== i))} />
          </View>
          <BInput label="الدواء" value={l.drug} onChangeText={(v) => setLine(i, { drug: v })} />
          <BInput label="الجرعة" value={l.dosage} onChangeText={(v) => setLine(i, { dosage: v })} placeholder="حبة × 3 مرات يوميًا" />
        </BTile>
      ))}

      <BBtn label="إضافة دواء يدويًا" icon="add" variant="outline" flex={false} onPress={() => setLines((ls) => [...ls, { drug: "", dosage: "" }])} />

      {filled > 0 ? <BBtn label="حفظ كقالب" icon="bookmark-outline" variant="soft" flex={false} style={{ alignSelf: "flex-start" }} onPress={saveTpl} /> : null}

      <BInput dictate label="تعليمات إضافية" value={notes} onChangeText={setNotes} multiline placeholder="مثال: غسول بعد الوجبات" />
    </BScreen>
  );
}
