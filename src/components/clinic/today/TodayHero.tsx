import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { MedicalAlertBar } from "@/components/clinic/patient/MedicalAlertBar";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { B, BS, toneStyle } from "@/design/bento";
import { ALERT_META, norm, patientFlags } from "@/lib/patients/alerts";
import type { Patient } from "@/types";

/** سطر «افتح / اطوِ» بحجم لمس كامل */
export function FoldRow({ label, open, onPress }: { label: string; open: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} accessibilityState={{ expanded: open }} style={{ minHeight: BS.touch, flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Text w="semi" numberOfLines={2} style={{ flex: 1, fontSize: 14, color: B.muted }}>
        {label}
      </Text>
      <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={B.muted} />
    </Pressable>
  );
}

/** التنبيه الطبي مرة واحدة: الشارات، ومعها نص الطبيب كاملًا إن كان فيه ما ليس في الشارات */
function HeroAlert({ patient }: { patient: Patient }) {
  const text = patient.medicalAlerts?.trim();
  const repeated = !!text && patientFlags(patient).some((f) => norm(ALERT_META[f].label) === norm(text));
  return (
    <>
      <MedicalAlertBar patient={patient} compact />
      {text && !repeated ? (
        <Text w="bold" accessibilityRole="alert" style={{ fontSize: 14, color: B.badInk, marginTop: 4 }}>
          {`⚠ ${text}`}
        </Text>
      ) : null}
    </>
  );
}

type Props = {
  /** السطر الصغير أعلى البطاقة: «التالي • 10:00» أو «على الكرسي الآن» */
  label: string;
  /** طرف السطر العلوي: شارة الحالة أو زر وضع الكرسي */
  aside?: ReactNode;
  patient?: Patient;
  sub: string;
  /** يقابل الاسم (مؤقّت الكرسي) */
  corner?: ReactNode;
  /** كبير من بعيد (وضع الكرسي) */
  large?: boolean;
  /** ما يجب أن يُرى دائمًا: تأخير، قسط، رصيد، نواقص */
  children?: ReactNode;
  actions: ReactNode;
  secondary?: ReactNode;
  /** مطويّ افتراضيًا */
  details?: ReactNode;
};

/** البطاقة الكبيرة الواحدة في «اليوم»: المريض الحالي أو التالي، ثم أزراره، والباقي مطويّ */
export function TodayHero({ label, aside, patient, sub, corner, large, children, actions, secondary, details }: Props) {
  const [open, setOpen] = useState(false);
  const t = toneStyle("appt");
  return (
    <View style={{ backgroundColor: t.bg, borderRadius: BS.r.tile, paddingHorizontal: 14, paddingTop: 10, paddingBottom: details ? 4 : 14, gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 28 }}>
        <Text w="bold" numberOfLines={2} style={{ flex: 1, fontSize: 13, color: t.sub }}>
          {label}
        </Text>
        {aside}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text w="bold" numberOfLines={2} style={{ fontSize: large ? 32 : 26, lineHeight: large ? 46 : 38, color: t.fg }}>
            {patient?.name ?? "مريض محذوف"}
          </Text>
          <Text w="semi" numberOfLines={2} style={{ fontSize: large ? 19 : 16, color: t.sub }}>
            {sub}
          </Text>
        </View>
        {corner}
      </View>
      {patient ? <HeroAlert patient={patient} /> : null}
      {children}
      <View style={{ gap: 8, marginTop: 10 }}>
        {actions}
        {secondary ? <View style={{ flexDirection: "row", gap: 8 }}>{secondary}</View> : null}
      </View>
      {details ? (
        <>
          <FoldRow label={open ? "إخفاء التفاصيل" : "التفاصيل"} open={open} onPress={() => setOpen((v) => !v)} />
          {open ? <View style={{ gap: 6, paddingBottom: 10 }}>{details}</View> : null}
        </>
      ) : null}
    </View>
  );
}
