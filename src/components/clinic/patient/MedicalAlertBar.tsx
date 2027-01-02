import { Clr } from "@/design/ui";
import { useState } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/Press";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui/Text";
import { B, BS } from "@/design/bento";
import { useBento } from "@/hooks/ui/useBento";
import { ALERT_META, patientFlags } from "@/lib/patients/alerts";
import type { Patient } from "@/types";

type P = Pick<Patient, "alertFlags" | "medicalAlerts">;

/** شريط تنبيهات المريض الطبية: شارات مصنّفة بالأحمر (خطير) والأصفر (للانتباه) + النص الحر */
export function MedicalAlertBar({ patient, compact }: { patient: P; compact?: boolean }) {
  const flags = patientFlags(patient);
  const text = patient.medicalAlerts?.trim();
  const [showAll, setShowAll] = useState(false);
  const bento = useBento();
  if (!flags.length && !text) return null;

  // الخطيرة تظهر دائمًا؛ أما «للانتباه» فتُطوى خلف «+N» إن زادت عن اثنتين حتى لا يتكدّس الشريط
  const high = flags.filter((f) => ALERT_META[f].level === "high");
  const rest = flags.filter((f) => ALERT_META[f].level !== "high");
  const fold = !compact && rest.length > 2 && !showAll;
  const visible = compact ? flags : [...high, ...(fold ? [] : rest)];

  const chips = visible.map((f) => {
    const high = ALERT_META[f].level === "high";
    return (
      <View
        key={f}
        className="flex-row items-center gap-1 rounded-full px-2.5 py-0.5"
        style={{ backgroundColor: high ? Clr.bad : Clr.warnBg }}
      >
        {high ? <Ionicons name="warning" size={11} color={Clr.white} /> : null}
        <Text w="semi" className="text-xs" style={{ color: high ? Clr.white : Clr.warnInk }}>
          {ALERT_META[f].label}
        </Text>
      </View>
    );
  });

  if (compact) return <View className="flex-row flex-wrap gap-1.5 mt-2">{chips}</View>;

  return (
    <View className="bg-red-50 border border-red-200 rounded-2xl p-3 mb-3" style={bento ? { backgroundColor: B.badBg, borderColor: B.badBg, borderRadius: BS.r.tile } : undefined} accessibilityRole="alert">
      <View className="flex-row items-center gap-2 mb-1.5">
        <Ionicons name="warning" size={20} color={Clr.bad} />
        <Text w="bold" className="text-danger text-sm">
          تنبيه طبي
        </Text>
      </View>
      {chips.length || fold ? (
        <View className="flex-row flex-wrap gap-1.5 mb-1.5">
          {chips}
          {fold ? (
            <Pressable
              onPress={() => setShowAll(true)}
              accessibilityRole="button"
              accessibilityLabel={`عرض ${rest.length} تنبيهات أخرى`}
              className="rounded-full px-2.5 py-0.5"
              style={{ backgroundColor: Clr.warnBg }}
            >
              <Text w="semi" className="text-sm" style={{ color: Clr.warnInk }}>
                {`+${rest.length} للانتباه`}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {text ? <Text className="text-danger">{text}</Text> : null}
    </View>
  );
}

/** سطور تحذير نصية (من الوصفة/الإجراء) بإطار أصفر */
export function WarningLines({ lines }: { lines: string[] }) {
  if (!lines.length) return null;
  return (
    <View className="bg-amber-50 border border-amber-300 rounded-xl p-3 mb-3 gap-1">
      {lines.map((l, i) => (
        <View key={i} className="flex-row gap-2 items-start">
          <Ionicons name="alert-circle" size={16} color={Clr.warnInk} style={{ marginTop: 3 }} />
          <Text className="flex-1 text-sm" style={{ color: Clr.warnInk }}>
            {l}
          </Text>
        </View>
      ))}
      <Text className="text-sm" style={{ color: Clr.warnInk }}>
        تذكير مساعد فقط، والقرار لك.
      </Text>
    </View>
  );
}
