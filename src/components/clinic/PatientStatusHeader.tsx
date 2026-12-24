import { Clr } from "@/design/ui";
import { useMemo } from "react";
import { Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { Pressable } from "@/components/ui/Press";
import { Ionicons } from "@expo/vector-icons";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { whatsappLink } from "@/lib/phone";
import { guardianLine, waPhone, waName } from "@/lib/guardian";
import { Text } from "@/components/ui/Text";
import { usePatientTypes } from "@/hooks/usePatientTypes";
import { planSummary } from "@/lib/clinicLink";
import { fmtDateShort, fmtTime, todayISO } from "@/lib/dates";
import { fmtMoney } from "@/lib/format";
import { PATIENT_TYPES } from "@/lib/patientType";
import { patientBalance, useClinic } from "@/store/useClinic";
import { useSettings } from "@/store/useSettings";
import { PatientBrief } from "@/components/clinic/PatientBrief";
import { waText } from "@/lib/waText";
import { useRole } from "@/hooks/useRole";
import { nextApptOf } from "@/lib/nextAppt";

/** «الحالة الآن» لمريض (المكان الوحيد لهذه الأرقام في الملف): الموعد القادم، خطة العلاج، الرصيد، والأنواع الفعّالة — شريط واحد يربط الأقسام */
export function PatientStatusHeader({ patientId, onOpenPayments }: { patientId: string; onOpenPayments?: () => void }) {
  const router = useRouter();
  const currency = useSettings((s) => s.currency);
  const appointments = useClinic((s) => s.appointments);
  const plans = useClinic((s) => s.plans);
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);
  const { types } = usePatientTypes(patientId);
  const patient = useClinic((s) => s.patients.find((p) => p.id === patientId));
  const clinicName = useSettings((s) => s.clinicName);
  const today = todayISO();
  const { can } = useRole();
  const seesMoney = can("clinic_payments");
  const seesPlan = can("clinic_treatment_plans");
  const rwAppt = can("clinic_appointments", true);

  const next = useMemo(() => nextApptOf(appointments, patientId, today), [appointments, patientId, today]);
  const sum = planSummary(plans, patientId);
  const bal = patientBalance(patientId, sessions, payments);
  const items = plans.filter((p) => p.patientId === patientId).flatMap((p) => p.items);
  const isToday = next?.date === today;

  // كل بطاقة تفتح قسمها (ولا تُضغط إن لم تسمح الصلاحية)
  const openAppt = rwAppt ? () => router.push({ pathname: "/clinic/appointment-form", params: next ? { id: next.id } : { patientId } }) : undefined;
  const openPlan = seesPlan ? () => router.push({ pathname: "/clinic/plan", params: { patientId } }) : undefined;

  const cell = (icon: "calendar-outline" | "clipboard-outline" | "wallet-outline", label: string, value: string, hex: string, sub?: string, onPress?: () => void) => (
    <Pressable
      className="flex-1 rounded-2xl p-2.5"
      style={{ backgroundColor: hex + "18" }}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={`${label}: ${value}`}
    >
      <View className="flex-row items-center gap-1">
        <Ionicons name={icon} size={13} color={hex} />
        <Text className="text-xs flex-1" style={{ color: hex }}>
          {label}
        </Text>
        {onPress ? <Ionicons name="chevron-back" size={13} color={hex} /> : null}
      </View>
      <Text w="bold" className="text-sm mt-0.5" style={{ color: hex }} numberOfLines={2}>
        {value}
      </Text>
      {sub ? (
        <Text className="text-xs mt-0.5" style={{ color: hex }} numberOfLines={2}>
          {sub}
        </Text>
      ) : null}
    </Pressable>
  );

  return (
    <Card className="mt-3">
      {patient && guardianLine(patient) ? (
        <View className="flex-row items-center gap-1.5 mb-2">
          <Ionicons name="people-outline" size={14} color={Clr.mute} />
          <Text className="text-xs text-muted flex-1" numberOfLines={1}>
            {guardianLine(patient)}
          </Text>
        </View>
      ) : null}
      <View className="flex-row mb-2">
        {cell(
          "calendar-outline",
          isToday ? (next?.status === "arrived" ? "موعد اليوم • وصل" : "موعد اليوم") : "الموعد القادم",
          next ? `${isToday ? "" : `${fmtDateShort(next.date)} • `}${fmtTime(next.startTime)} • ${next.procedure}` : "لا يوجد",
          next ? Clr.info : Clr.warn,
          undefined,
          openAppt,
        )}
      </View>
      <View className="flex-row gap-2">
        {cell("clipboard-outline", "خطة العلاج", items.length ? `${items.filter((i) => i.done).length} من ${items.length} منفّذ` : "لا بنود", Clr.teal, sum.open && seesMoney ? `كلفة الباقي ${fmtMoney(sum.openCost, currency)}` : undefined, openPlan)}
        {seesMoney
          ? cell(
              "wallet-outline",
              "المتبقي",
              bal.balance > 0 ? fmtMoney(bal.balance, currency) : bal.balance < 0 ? `له ${fmtMoney(-bal.balance, currency)}` : "مسدَّد",
              bal.balance > 0 ? Clr.bad : Clr.good,
              `المستحق ${fmtMoney(bal.charged, currency)}\nالمدفوع ${fmtMoney(bal.paid, currency)}`,
              onOpenPayments,
            )
          : null}
      </View>
      {seesMoney && bal.balance > 0 && waPhone(patient) ? (
        <View className="flex-row mt-2">
          <Chip
            label="تذكير واتساب بالمتبقي"
            icon="logo-whatsapp"
            color={Clr.good}
            onPress={() =>
              Linking.openURL(whatsappLink(waPhone(patient)!, waText("balance", { name: waName(patient), amount: fmtMoney(bal.balance, currency), clinic: clinicName })))
            }
          />
        </View>
      ) : null}
      <PatientBrief patientId={patientId} />
      {types.length ? (
        <View className="flex-row flex-wrap gap-1.5 mt-2">
          {types.map((k) => (
            <View key={k} className="rounded-full px-2.5 py-0.5" style={{ backgroundColor: PATIENT_TYPES[k].hex + "22" }}>
              <Text w="semi" className="text-xs" style={{ color: PATIENT_TYPES[k].hex }}>
                {PATIENT_TYPES[k].label}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}
