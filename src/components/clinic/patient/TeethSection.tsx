import { View } from "react-native";
import { Odontogram } from "@/components/clinic/teeth/Odontogram";
import { AffectedTeethTable } from "@/components/clinic/teeth/AffectedTeethTable";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { ToothLinks } from "@/components/clinic/patient/PatientSections";
import { ToothPanel } from "@/components/clinic/teeth/ToothPanel";
import { SectionHeader } from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { TOOTH_STATUS } from "@/constants/clinic";
import { EruptionCard } from "@/components/clinic/teeth/EruptionCard";
import { toISO } from "@/lib/common/dates";
import { isShed, markErupted, markShed, showEruption, undoErupted, undoShed } from "@/lib/dental/eruption";
import { effectiveDentition } from "@/lib/patients/patientType";
import { useClinic } from "@/store/clinic/useClinic";
import { BBig, BGrid, BSectionTitle, BSub, BTile, BTileHead } from "@/components/bento/kit";
import type { ClinicSession, Patient, ToothStatus } from "@/types";

type Props = {
  patient: Patient;
  sessions: ClinicSession[];
  rwPat: boolean;
  tooth?: string;
  onSelectTooth: (t: string | undefined) => void;
  /** «إضافة جلسة» من لوحة السن: يفتح نافذة الجلسة بالسن محدّدًا */
  onAddSession: (tooth: string) => void;
  toothCount: number;
};

export function TeethSection({ patient, sessions, rwPat, tooth, onSelectTooth, onAddSession, toothCount }: Props) {
  const updatePatient = useClinic((s) => s.updatePatient);
  const setTooth = useClinic((s) => s.setTooth);

  return (
    <View className="mt-4">
      <ToothLinks patientId={patient.id} />
      <Odontogram
        teeth={patient.teeth}
        selected={tooth}
        onSelect={onSelectTooth}
        birthYear={patient.birthYear}
        dentition={patient.dentition}
        onDentitionChange={rwPat ? (d) => updatePatient(patient.id, { dentition: d }) : undefined}
        marks={patient.toothMarks}
        bridges={patient.bridges}
        onBridgesChange={rwPat ? (b) => updatePatient(patient.id, { bridges: b }) : undefined}
      />

      {tooth ? (
        <ToothPanel
          patient={patient}
          tooth={tooth}
          sessions={sessions}
          readOnly={!rwPat}
          onSetStatus={(st) => setTooth(patient.id, tooth, st)}
          onToggleMark={(mk) => {
            const all = { ...(patient.toothMarks ?? {}) };
            const cur = all[tooth] ?? [];
            const next = cur.includes(mk) ? cur.filter((x) => x !== mk) : [...cur, mk];
            if (next.length) all[tooth] = next;
            else delete all[tooth];
            updatePatient(patient.id, { toothMarks: all });
          }}
          onSaveNote={(note) => {
            const notes = { ...(patient.toothNotes ?? {}) };
            if (note) notes[tooth] = note;
            else delete notes[tooth];
            updatePatient(patient.id, { toothNotes: notes });
          }}
          onAddSession={() => onAddSession(tooth)}
          onEruption={(action) => {
            const on = toISO(new Date());
            const patch = action === "shed" ? markShed(patient, tooth, on) : action === "undoShed" ? undoShed(patient, tooth) : action === "erupted" ? markErupted(patient, tooth, on) : undoErupted(patient, tooth);
            if (patch) updatePatient(patient.id, patch);
          }}
        />
      ) : (
        (
          <View style={{ marginTop: 8 }}>
            <BTile tone="blue">
              <BTileHead tone="blue" icon="tooth" label="اختر سنًا" />
              <BSub tone="blue" numberOfLines={3}>اضغط على أي سن في المخطط أعلاه لعرض حالته وسجل علاجه وملاحظاته.</BSub>
            </BTile>
          </View>
        )
      )}

      {showEruption(patient, effectiveDentition(patient)) ? <EruptionCard patient={patient} today={toISO(new Date())} onPick={onSelectTooth} /> : null}


      {toothCount > 0 || Object.keys(patient.toothMarks ?? {}).length || Object.keys(patient.toothNotes ?? {}).length || patient.bridges?.length ? (
        <CollapsibleSection title="ملخص الأسنان" summary={toothCount ? `${toothCount} أسنان مسجّلة` : "علامات وملاحظات وجسور"}>
          {() => (
            <View>
              <AffectedTeethTable patient={patient} onPick={onSelectTooth} />
      {toothCount > 0 ? (
        <View style={{ marginTop: 8, gap: 8 }}>
          <BSectionTitle title="ملخص الحالات" />
          <BGrid>
            {(Object.keys(TOOTH_STATUS) as ToothStatus[]).map((st, i) => {
              const list = Object.entries(patient.teeth)
                .filter(([k, v]) => v === st && !isShed(patient, k))
                .map(([k]) => k);
              if (list.length === 0) return null;
              return (
                <BTile key={st} span={3} tone={i % 2 ? "beige" : "light"}>
                  <BTileHead tone={i % 2 ? "beige" : "light"} label={TOOTH_STATUS[st].label} />
                  <BBig tone={i % 2 ? "beige" : "light"} size={16} numberOfLines={3}>
                    {list.sort().join("، ")}
                  </BBig>
                </BTile>
              );
            })}
          </BGrid>
        </View>
      ) : null}
            </View>
          )}
        </CollapsibleSection>
      ) : null}
      
    </View>
  );
}
