import { useActivePlans, usePlansOn } from "@/hooks/clinic/usePlansOn";
import { Clr } from "@/design/ui";
import { useMemo, type ReactNode } from "react";
import { Pressable } from "@/components/ui/Press";
import { Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { BBig, BBtn, BGrid, BSub, BTile, BTileHead } from "@/components/bento/kit";
import type { BTone } from "@/design/bento";
import type { BentoIconName } from "@/components/bento/icons";
import { whatsappLink } from "@/lib/messaging/phone";
import { guardianLine, waPhone, waName } from "@/lib/patients/guardian";
import { Text } from "@/components/ui/Text";
import { usePatientTypes } from "@/hooks/clinic/usePatientTypes";
import { planSummary } from "@/lib/treatment/clinicLink";
import { fmtDateShort, fmtTime, todayISO } from "@/lib/common/dates";
import { fmtMoney } from "@/lib/common/format";
import { PATIENT_TYPES } from "@/lib/patients/patientType";
import { patientBalance, useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import { PatientBrief } from "@/components/clinic/patient/PatientBrief";
import { waText } from "@/lib/messaging/waText";
import { useRole } from "@/hooks/clinic/useRole";
import { nextApptOf } from "@/lib/patients/nextAppt";

/** «الحالة الآن» لمريض (المكان الوحيد لهذه الأرقام في الملف): الموعد القادم، خطة العلاج، الرصيد، والأنواع الفعّالة — شريط واحد يربط الأقسام */
type HeaderProps = {
  patientId: string;
  onOpenPayments?: () => void;
  /** زر «تسجيل دفعة» داخل بطاقة المتبقي */
  onPay?: () => void;
  /** زر حجز بنود الخطة داخل بطاقة الخطة */
  planAction?: { label: string; a11y: string; onPress: () => void };
};

export function PatientStatusHeader({ patientId, onOpenPayments, onPay, planAction }: HeaderProps) {
  const router = useRouter();
  const currency = useSettings((s) => s.currency);
  const appointments = useClinic((s) => s.appointments);
  const plans = useActivePlans();
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);
  const { types } = usePatientTypes(patientId);
  const patient = useClinic((s) => s.patients.find((p) => p.id === patientId));
  const clinicName = useSettings((s) => s.clinicName);
  const today = todayISO();
  const { can } = useRole();
  const seesMoney = can("clinic_payments");
  const plansOn = usePlansOn();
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

  // البطاقة ذات الأزرار: منطقة الأرقام وحدها تُضغط، والأزرار بجانبها (لا زرّ داخل زرّ)
  const cell = (span: 3 | 6, tone: BTone, icon: BentoIconName, label: string, value: string, sub?: string, onPress?: () => void, actions?: ReactNode) => (
    <BTile span={span} tone={tone}>
      <Pressable onPress={onPress} disabled={!onPress} accessibilityLabel={`${label}: ${value}`} style={{ gap: 2 }}>
        <BTileHead tone={tone} icon={icon} label={label} />
        <BBig tone={tone} size={span === 6 ? 18 : 16} numberOfLines={2}>{value}</BBig>
        {sub ? <BSub tone={tone} size={12}>{sub}</BSub> : null}
      </Pressable>
      {actions ? <View style={{ marginTop: "auto", paddingTop: 6, gap: 6 }}>{actions}</View> : null}
    </BTile>
  );
  const canRemind = seesMoney && bal.balance > 0 && !!waPhone(patient);
  const moneyActions =
    onPay || canRemind ? (
      <>
        {onPay ? <BBtn label="تسجيل دفعة" variant="inverse" flex={false} onPress={onPay} /> : null}
        {canRemind ? (
          <BBtn
            label="تذكير بالمتبقي"
            icon="logo-whatsapp"
            variant="good"
            flex={false}
            accessibilityLabel="تذكير واتساب بالمتبقي"
            onPress={() => Linking.openURL(whatsappLink(waPhone(patient)!, waText("balance", { name: waName(patient), amount: fmtMoney(bal.balance, currency), clinic: clinicName })))}
          />
        ) : null}
      </>
    ) : undefined;

  return (
    <View style={{ marginTop: 8, gap: 8 }}>
      <BGrid>
        {cell(
          6,
          next ? "navy" : "warn",
          "tooth",
          isToday ? (next?.status === "arrived" ? "موعد اليوم • وصل" : "موعد اليوم") : "الموعد القادم",
          next ? `${isToday ? "" : `${fmtDateShort(next.date)} • `}${fmtTime(next.startTime)} • ${next.procedure}` : "لا يوجد",
          undefined,
          openAppt,
        )}
        {seesMoney
          ? cell(
              plansOn ? 3 : 6,
              bal.balance > 0 ? "bad" : "money",
              "wallet",
              "المتبقي",
              bal.balance > 0 ? fmtMoney(bal.balance, currency) : bal.balance < 0 ? `له ${fmtMoney(-bal.balance, currency)}` : "مسدَّد",
              `المستحق ${fmtMoney(bal.charged, currency)}\nالمدفوع ${fmtMoney(bal.paid, currency)}`,
              onOpenPayments,
              moneyActions,
            )
          : null}
        {!plansOn ? null : cell(seesMoney ? 3 : 6, "beige", "report", "خطة العلاج", items.length ? `${items.filter((i) => i.done).length} من ${items.length} منفّذ` : "لا بنود", sum.open && seesMoney ? `كلفة الباقي ${fmtMoney(sum.openCost, currency)}` : undefined, openPlan, planAction ? <BBtn label={planAction.label} accessibilityLabel={planAction.a11y} variant="soft" flex={false} onPress={planAction.onPress} /> : undefined)}
      </BGrid>
      <BTile>
      {patient && guardianLine(patient) ? (
        <View className="flex-row items-center gap-1.5">
          <Ionicons name="people-outline" size={14} color={Clr.mute} />
          <Text className="text-xs text-muted flex-1" numberOfLines={1}>
            {guardianLine(patient)}
          </Text>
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
      </BTile>
    </View>
  );
}
