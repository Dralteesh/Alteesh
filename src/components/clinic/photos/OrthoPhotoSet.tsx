import { useMemo, useState } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Clr } from "@/design/ui";
import { Button } from "@/components/ui/Button";
import { Pressable } from "@/components/ui/Press";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { todayISO } from "@/lib/common/dates";
import { ORTHO_STAGES, ORTHO_VIEWS, orthoSetStatus, orthoStageKind, type OrthoStageId } from "@/lib/dental/orthoPhotos";
import { pickPhoto, savePhoto } from "@/lib/patients/patientPhotos";
import { toast } from "@/store/ui/useToast";
import { usePatientPhotos } from "@/store/clinic/usePatientPhotos";

type Props = { visible: boolean; onClose: () => void; patientId: string; patientName: string; apptId?: string };

/**
 * ب7: صور التقويم بخطوات موجّهة. اختر المرحلة (قبل/أثناء/بعد) ثم التقط الزوايا الثماني بالترتيب:
 * كل صورة تُحفظ مشفّرة فورًا بنمط التقويم ووصفها اسم الزاوية، ثم تنتقل الشاشة للزاوية التالية.
 */
export function OrthoPhotoSet({ visible, onClose, patientId, patientName, apptId }: Props) {
  const all = usePatientPhotos((s) => s.photos);
  const [stage, setStage] = useState<OrthoStageId>("start");
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const date = todayISO();
  const st = useMemo(() => orthoSetStatus(all, patientId, stage, date), [all, patientId, stage, date]);
  // الزاوية الحالية: ما اختاره المستخدم بالضغط، وإلا أول ناقصة، وإلا الأخيرة بعد الاكتمال
  const current = ORTHO_VIEWS.find((v) => v.id === pick) ?? st.next ?? ORTHO_VIEWS[ORTHO_VIEWS.length - 1];

  const snap = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await pickPhoto("camera");
      if (!r) return;
      if ("error" in r) return toast(r.error, "warn");
      await savePhoto(r, { patientId, kind: orthoStageKind(stage), takenAt: date, apptId, type: "ortho", caption: current.label });
      setPick(null); // ننتقل تلقائيًا للزاوية الناقصة التالية
      toast(`حُفظت «${current.label}» مشفّرة على هذا الهاتف.`, "success");
    } catch (e) {
      toast((e as Error).message || "تعذّر حفظ الصورة.", "warn");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="صور التقويم">
      <Text className="text-xs text-muted mb-2">{patientName}: التقط الزوايا بالترتيب نفسه في كل مرحلة، فتتطابق صور «قبل» و«بعد» للمقارنة.</Text>
      <View className="flex-row flex-wrap gap-2 mb-3">
        {ORTHO_STAGES.map((s) => {
          const on = s.id === stage;
          return (
            <Pressable key={s.id} onPress={() => { setStage(s.id); setPick(null); }} className="rounded-full px-4 py-2 border" style={{ backgroundColor: on ? Clr.navy : Clr.surface, borderColor: on ? Clr.ink : Clr.line, minHeight: 40, justifyContent: "center" }}>
              <Text w={on ? "bold" : "semi"} style={{ color: on ? Clr.white : Clr.soft }}>{s.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View className="rounded-2xl p-3 mb-3" style={{ backgroundColor: Clr.accentBg }}>
        <Text w="bold" className="mb-1">{st.next || pick ? `الزاوية ${ORTHO_VIEWS.indexOf(current) + 1} من ${st.total}: ${current.label}` : `اكتمل طقم اليوم (${st.total} من ${st.total}) ✓`}</Text>
        <Text className="text-sm" style={{ color: Clr.soft }}>{current.tip}</Text>
        <View className="mt-3">
          <Button icon="camera" label={st.rows.find((r) => r.view.id === current.id)?.photo ? `إعادة التقاط «${current.label}»` : `التقاط «${current.label}»`} loading={busy} onPress={snap} />
        </View>
      </View>

      {st.rows.map(({ view, photo }) => {
        const on = view.id === current.id;
        return (
          <Pressable key={view.id} onPress={() => setPick(view.id)} className="flex-row items-center gap-3 py-2 px-2 rounded-xl" style={{ backgroundColor: on ? Clr.bgSoft : "transparent", minHeight: 44 }}>
            <Ionicons name={photo ? "checkmark-circle" : "ellipse-outline"} size={22} color={photo ? Clr.good : Clr.soft} />
            <Text className="flex-1" w={on ? "semi" : "regular"}>{view.label}</Text>
            <Text className="text-xs text-muted">{view.group === "face" ? "وجه" : "فم"}</Text>
          </Pressable>
        );
      })}
      <Text className="text-xs text-muted mt-2">تُحفظ الصور مشفّرة على هذا الهاتف فقط (مثل بقية الصور). إعادة الالتقاط تضيف صورة جديدة ولا تحذف القديمة، وتجدها في قسم «الصور».</Text>
      <View className="mt-3">
        <Button variant="soft" label="تم" onPress={onClose} />
      </View>
    </Sheet>
  );
}
