// معرض أشعة العصب (هـ5): لكل سن صفّ «قبل / أثناء / بعد» بمصغّرات؛ اللمس يفتح المقارنة.
import { useMemo, useState } from "react";
import { View } from "react-native";
import { Chip } from "@/components/ui/Chip";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { PhotoThumb } from "@/components/clinic/photos/PhotoThumb";
import { PATIENT_TYPES } from "@/lib/patients/patientType";
import { XRAY_STAGES, endoToothPhotos, groupByTooth } from "@/lib/dental/endoXray";
import { suggestPartner, type PatientPhoto } from "@/lib/patients/photoModel";

type Props = { photos: PatientPhoto[]; patientId: string; onOpen: (pair: [PatientPhoto, PatientPhoto]) => void };

export function EndoXrayGallery({ photos, patientId, onOpen }: Props) {
  const mine = useMemo(() => endoToothPhotos(photos, patientId), [photos, patientId]);
  const groups = useMemo(() => groupByTooth(mine), [mine]);
  const [sel, setSel] = useState<string | null>(null);
  if (!groups.length) return null;
  const g = groups.find((x) => x.tooth === sel) ?? groups[0];
  const hex = PATIENT_TYPES.endo.hex;
  return (
    <View className="mt-2">
      <Text w="semi" className="text-xs mb-1">
        أشعة الأسنان المعالَجة
      </Text>
      {groups.length > 1 ? (
        <View className="flex-row flex-wrap gap-2 mb-2">
          {groups.map((x) => (
            <Chip key={x.tooth} label={`${x.tooth} (${x.count})`} color={hex} selected={x.tooth === g.tooth} onPress={() => setSel(x.tooth)} />
          ))}
        </View>
      ) : null}
      <View className="flex-row gap-2">
        {XRAY_STAGES.map((st) => {
          const ph = g.stages[st.key][0];
          const extra = g.stages[st.key].length - 1;
          return (
            <View key={st.key} className="flex-1 items-center">
              <Text className="text-xs text-muted mb-1">{st.label}</Text>
              {ph ? (
                <>
                  <PhotoThumb photo={ph} size={88} showKind={false} onPress={() => onOpen([ph, suggestPartner(mine, ph) ?? ph])} />
                  <Text className="text-[10px] text-muted mt-0.5">
                    {ph.takenAt}
                    {extra > 0 ? ` +${extra}` : ""}
                  </Text>
                </>
              ) : (
                <View style={{ width: 88, height: 88, borderRadius: 12, borderWidth: 1, borderStyle: "dashed", borderColor: Clr.line3, alignItems: "center", justifyContent: "center" }}>
                  <Text className="text-xs text-muted">—</Text>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}
