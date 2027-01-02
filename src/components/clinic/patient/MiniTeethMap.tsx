import { useActivePlans } from "@/hooks/clinic/usePlansOn";
import { View } from "react-native";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { LOWER_PRIMARY, LOWER_TEETH, TOOTH_STATUS, UPPER_PRIMARY, UPPER_TEETH } from "@/constants/clinic";
import { Clr } from "@/design/ui";
import { B, BS } from "@/design/bento";
import { itemTeeth, openItems } from "@/lib/treatment/clinicLink";
import { isShed } from "@/lib/dental/eruption";
import { defaultDentition } from "@/lib/dental/odontogram";
import { useClinic } from "@/store/clinic/useClinic";
import type { Patient, ToothStatus } from "@/types";

/** خريطة أسنان صغيرة أول ملف المريض: لون السن = حالته، والنقطة = له شغل باقٍ بالخطة. الضغط يفتح السن */
export function MiniTeethMap({ patient, onOpen }: { patient: Patient; onOpen: (tooth: string) => void }) {
  const plans = useActivePlans();
  const dentition = patient.dentition ?? defaultDentition(patient.teeth, patient.birthYear);
  const open = new Set(openItems(plans, patient.id).flatMap((x) => itemTeeth(x.item)));
  const rows = [
    ...(dentition !== "primary" ? [UPPER_TEETH] : []),
    ...(dentition !== "permanent" ? [UPPER_PRIMARY, LOWER_PRIMARY] : []),
    ...(dentition !== "primary" ? [LOWER_TEETH] : []),
  ];
  const used = (Object.keys(TOOTH_STATUS) as ToothStatus[]).filter((st) => rows.some((r) => r.some((c) => patient.teeth[c] === st && !isShed(patient, c))));

  return (
    <View className="p-2 mb-2" style={{ backgroundColor: B.light, borderRadius: BS.r.tile }}>
      {/* ترتيب FDI ثابت: يمين المريض على يسار الشاشة حتى مع العربية */}
      <View style={{ direction: "ltr", gap: 3 }}>
        {rows.map((row) => (
          <View key={row[0]} style={{ flexDirection: "row", justifyContent: "center", gap: 2 }}>
            {row.map((c, i) => {
              const shed = isShed(patient, c);
              const st = shed ? undefined : patient.teeth[c];
              const meta = st ? TOOTH_STATUS[st] : undefined;
              const gone = shed || st === "missing";
              return (
                <Pressable
                  key={c}
                  onPress={() => onOpen(c)}
                  accessibilityRole="button"
                  accessibilityLabel={`سن ${c}${meta ? `، ${meta.label}` : ""}${open.has(c) ? "، له شغل باقٍ" : ""}`}
                  style={{
                    flex: 1,
                    maxWidth: 30,
                    height: 34,
                    borderRadius: 6,
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: i === row.length / 2 - 1 ? 4 : 0,
                    backgroundColor: gone ? "transparent" : meta ? meta.hex : Clr.white,
                    borderWidth: 1,
                    borderStyle: gone ? "dashed" : "solid",
                    borderColor: meta && !gone ? meta.hex : "#C9D1D9",
                  }}
                >
                  <Text w="semi" maxScale={1.15} style={{ fontSize: 9, color: meta && !gone ? Clr.white : Clr.mute }}>{c}</Text>
                  {open.has(c) ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#F59E0B", borderWidth: 1, borderColor: Clr.white }} /> : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      {used.length || open.size ? (
        <View className="flex-row flex-wrap gap-x-3 gap-y-1 mt-2">
          {used.map((st) => (
            <View key={st} className="flex-row items-center gap-1">
              <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: TOOTH_STATUS[st].hex }} />
              <Text className="text-xs text-muted">{TOOTH_STATUS[st].label}</Text>
            </View>
          ))}
          {open.size ? (
            <View className="flex-row items-center gap-1">
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#F59E0B" }} />
              <Text className="text-xs text-muted">شغل باقٍ</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
