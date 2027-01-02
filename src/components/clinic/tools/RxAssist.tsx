import { useMemo, useState } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Chip } from "@/components/ui/Chip";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { useTheme } from "@/hooks/ui/useTheme";
import { CATALOG, RX_SETS, ageFromBirthYear, regimenFor } from "@/lib/rx/rxCatalog";
import { buildSet, lineFor, patientCtx, reviewLines, type LineChoice, type RxIssue } from "@/lib/rx/rxSafety";
import { appendNotes, applyRxTemplate } from "@/lib/treatment/templates";
import { PedoDoseCalc } from "@/components/clinic/teeth/PedoDoseCalc";
import { toast } from "@/store/ui/useToast";
import type { Patient, PrescriptionLine } from "@/types";

type Props = {
  patient: Patient;
  lines: PrescriptionLine[];
  onLines: (lines: PrescriptionLine[]) => void;
  notes: string;
  onNotes: (notes: string) => void;
  color?: string;
};

const asLine = (c: LineChoice): PrescriptionLine => ({ drug: c.drug, dosage: c.note ? `${c.dosage} (${c.note})` : c.dosage });

function IssueRow({ i }: { i: RxIssue }) {
  const col = i.sev === "avoid" ? Clr.bad : i.sev === "caution" ? Clr.warnInk : Clr.soft;
  return (
    <View className="flex-row gap-2 items-start">
      <Ionicons name={i.sev === "avoid" ? "close-circle" : i.sev === "caution" ? "alert-circle" : "information-circle"} size={16} color={col} style={{ marginTop: 3 }} />
      <Text className="flex-1 text-sm" style={{ color: col }}>
        {i.text}
      </Text>
    </View>
  );
}

/**
 * مساعد الوصفة: وصفات جاهزة بجرعات حسب عمر المريض وتوصيات، وأدوية شائعة بنقرة،
 * ومراجعة التداخلات مع حالته وأدويته مع بدائل بنقرة. كل ما يُضاف يبقى سطورًا عادية يعدّلها الطبيب كما يشاء.
 */
export function RxAssist({ patient, lines, onLines, notes, onNotes, color }: Props) {
  useTheme();
  const [showAll, setShowAll] = useState(false);
  const [msgs, setMsgs] = useState<string[]>([]);
  const [calc, setCalc] = useState(false);
  const age = ageFromBirthYear(patient.birthYear);
  const review = useMemo(() => reviewLines(lines, patient), [lines, patient]);

  const applySet = (id: string) => {
    const set = RX_SETS.find((s) => s.id === id);
    if (!set) return;
    const r = buildSet(set, patient);
    const m = applyRxTemplate({ lines, notes }, { id: set.id, name: set.title, lines: r.lines, notes: r.notes });
    onLines(m.lines);
    onNotes(m.notes);
    setMsgs(r.messages);
    if (m.added === 0) toast("أدوية هذه الوصفة موجودة أصلًا", "info");
  };

  const addDrug = (id: string) => {
    const d = CATALOG.find((x) => x.id === id);
    const c = d ? lineFor(d, patientCtx(patient, [])) : undefined;
    if (!d || !c) return;
    if (lines.some((l) => l.drug.trim() === c.drug)) {
      toast("هذا الدواء موجود في الوصفة أصلًا", "info");
      return;
    }
    onLines([...lines.filter((l) => l.drug.trim() || l.dosage.trim()), asLine(c)]);
    if (c.instruction) onNotes(appendNotes(notes, c.instruction));
  };

  const replace = (index: number, alt: LineChoice) => {
    onLines(lines.map((l, k) => (k === index ? asLine(alt) : l)));
    if (alt.instruction) onNotes(appendNotes(notes, alt.instruction));
    setMsgs([]);
  };

  return (
    <View className="mb-3 gap-2">
      <View className="flex-row items-center justify-between">
        <Text w="semi" className="text-sm">
          وصفات جاهزة
        </Text>
        <Text className="text-xs text-muted">{age !== undefined ? `العمر ≈ ${age} سنة (من سنة الميلاد)` : "العمر غير مسجّل: الجرعات للبالغين"}</Text>
      </View>
      <View className="flex-row flex-wrap gap-2">
        {RX_SETS.map((s) => (
          <Chip key={s.id} label={s.title} selected={false} color={color} onPress={() => applySet(s.id)} />
        ))}
      </View>

      <Pressable onPress={() => setShowAll((v) => !v)} accessibilityRole="button" className="self-start flex-row items-center gap-1">
        <Ionicons name={showAll ? "chevron-up" : "chevron-down"} size={14} color={Clr.soft} />
        <Text w="semi" className="text-xs text-muted">
          {showAll ? "إخفاء الأدوية الشائعة" : "كل الأدوية الشائعة (بجرعة العمر)"}
        </Text>
      </Pressable>
      {showAll ? (
        <View className="flex-row flex-wrap gap-2">
          {CATALOG.filter((d) => regimenFor(d, age).regimen).map((d) => (
            <Chip key={d.id} label={d.label} selected={false} color={color} onPress={() => addDrug(d.id)} />
          ))}
        </View>
      ) : null}

      {msgs.length ? (
        <View className="rounded-xl p-3 gap-1" style={{ backgroundColor: Clr.warnBg }}>
          {msgs.map((m, i) => (
            <Text key={i} className="text-sm" style={{ color: Clr.warnInk }}>
              {m}
            </Text>
          ))}
        </View>
      ) : null}

      {review.map((r) => (
        <View key={`${r.index}-${r.id}`} className="rounded-xl p-3 gap-1.5 border" style={{ borderColor: Clr.warnInk, backgroundColor: Clr.warnBg }}>
          <Text w="semi" className="text-sm" style={{ color: Clr.warnInk }}>
            {`دواء ${r.index + 1}: ${r.label}`}
          </Text>
          {r.issues.map((i, k) => (
            <IssueRow key={k} i={i} />
          ))}
          {r.alternatives.length ? (
            <>
              <Text className="text-xs" style={{ color: Clr.warnInk }}>
                خيارات أنسب لهذا المريض (اضغط للاستبدال، ويبقى كل شيء قابلًا للتعديل):
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {r.alternatives.map((a) => (
                  <Chip key={a.id} label={a.issues.some((i) => i.sev === "caution") ? `${a.label} (بحذر)` : a.label} selected={false} color={color} onPress={() => replace(r.index, a)} />
                ))}
              </View>
              {r.alternatives.flatMap((a) => a.issues.filter((i) => i.sev === "caution").map((i) => `${a.label}: ${i.text}`)).map((t, k) => (
                <Text key={k} className="text-xs" style={{ color: Clr.warnInk }}>
                  {t}
                </Text>
              ))}
            </>
          ) : (
            <Text className="text-xs" style={{ color: Clr.warnInk }}>
              لا بديل جاهزًا: قرّر يدويًا أو استشر الطبيب المعالج للمريض.
            </Text>
          )}
        </View>
      ))}

      {age !== undefined && age < 13 ? (
        <>
          <Chip label="حاسبة جرعة بالوزن (ملغ/كغ)" selected={false} color={color} onPress={() => setCalc(true)} />
          <PedoDoseCalc patient={patient} visible={calc} onClose={() => setCalc(false)} onAdd={(l) => onLines([...lines, l])} />
        </>
      ) : null}

      <Text className="text-xs text-muted">
        اقتراحات مساعدة: الجرعات تقريبية حسب العمر، تحقّق من الوزن والمستحضر المتوفر، والقرار للطبيب. اكتب أدوية المريض في «التنبيهات الطبية» ليفحصها التطبيق.
      </Text>
    </View>
  );
}
