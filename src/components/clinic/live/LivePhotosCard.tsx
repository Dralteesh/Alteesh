import { useMemo, useState } from "react";
import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { todayISO } from "@/lib/common/dates";
import { pickPhoto, savePhoto } from "@/lib/patients/patientPhotos";
import type { PhotoKind } from "@/lib/patients/photoModel";
import { visitTypes } from "@/lib/patients/typeVisit";
import { usePatientPhotos } from "@/store/clinic/usePatientPhotos";
import { toast } from "@/store/ui/useToast";
import { useUiPrefs } from "@/store/settings/useUiPrefs";
import type { Appointment } from "@/types";

/** التقاط «قبل/بعد» أثناء الجلسة: مشفّرة فورًا ومربوطة بالموعد ونمطه وسنّه (إن كانت سنًّا واحدة)؛ المقارنة تبقى في ورقة الإنهاء */
export function LivePhotosCard({ appt, birthYear }: { appt: Appointment; birthYear?: number }) {
  const chair = useUiPrefs((s) => s.chairMode);
  const all = usePatientPhotos((s) => s.photos);
  const [busy, setBusy] = useState(false);
  const mine = useMemo(() => all.filter((p) => p.apptId === appt.id), [all, appt.id]);
  const nBefore = mine.filter((p) => p.kind === "before").length;
  const nAfter = mine.filter((p) => p.kind === "after").length;

  const snap = async (kind: PhotoKind) => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await pickPhoto("camera");
      if (!r) return;
      if ("error" in r) return toast(r.error, "warn");
      await savePhoto(r, { patientId: appt.patientId, kind, takenAt: todayISO(), apptId: appt.id, type: visitTypes(appt, birthYear)[0], tooth: appt.teeth?.length === 1 ? appt.teeth[0] : undefined });
      toast(kind === "before" ? "حُفظت صورة «قبل» مشفّرة على هذا الهاتف." : "حُفظت صورة «بعد» مشفّرة على هذا الهاتف.", "success");
    } catch (e) {
      toast((e as Error).message || "تعذّر حفظ الصورة.", "warn");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Text w="semi" className="text-sm mb-1">صور الجلسة</Text>
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Button small={!chair} large={chair} variant="soft" icon="camera" label={nBefore ? `قبل ✓ (${nBefore})` : "التقاط «قبل»"} disabled={busy} onPress={() => snap("before")} />
        </View>
        <View className="flex-1">
          <Button small={!chair} large={chair} variant="soft" icon="camera" label={nAfter ? `بعد ✓ (${nAfter})` : "التقاط «بعد»"} disabled={busy} onPress={() => snap("after")} />
        </View>
      </View>
    </View>
  );
}
