import { Share, View } from "react-native";
import { deleteWithUndo } from "@/lib/undoDelete";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { TYPE_META } from "@/constants/shiftTypes";
import { QuickSession } from "@/components/clinic/QuickSession";
import { VisitDayToggle, useVisitGroups } from "@/components/clinic/VisitDayCard";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { EmptyState, SectionHeader } from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { foreignLabel } from "@/lib/currency";
import { fmtDateShort } from "@/lib/dates";
import { fmtMoney } from "@/lib/format";
import { useClinic } from "@/store/useClinic";
import { useSettings } from "@/store/useSettings";
import { useClinicBento } from "@/hooks/useBento";
import { PatientSessionsBento } from "@/components/bento/screens/PatientSessionsBento";
import type { MoneyTarget } from "@/components/clinic/EditMoneySheet";
import type { ClinicSession, Patient, Prescription } from "@/types";
import type { PatientMoney } from "./types";

import { OpenVisitLink } from "@/components/clinic/OpenVisitLink";
type Props = {
  patient: Patient;
  money: PatientMoney;
  currency: string;
  sessions: ClinicSession[];
  prescriptions: Prescription[];
  /** صلاحية الفحوصات والوصفات والموافقات */
  medical: boolean;
  onOpenSession: () => void;
  onEditMoney: (t: MoneyTarget) => void;
};

export function SessionsSection({ patient, money, currency, sessions, prescriptions, medical, onOpenSession, onEditMoney }: Props) {
  const router = useRouter();
  const bento = useClinicBento();
  const clinicName = useSettings((s) => s.clinicName);
  const removePrescription = useClinic((s) => s.removePrescription);
  const groups = useVisitGroups(sessions);

  const shareRx = (rxId: string) => {
    const rx = prescriptions.find((r) => r.id === rxId);
    if (!rx) return;
    const text = [
      clinicName ? `*${clinicName}*` : "*وصفة طبية*",
      `المريض: ${patient.name}`,
      `التاريخ: ${rx.date}`,
      "",
      ...rx.lines.map((l, n) => `${n + 1}. ${l.drug}${l.dosage ? `\n   ${l.dosage}` : ""}`),
      rx.notes ? `\nملاحظات: ${rx.notes}` : "",
      "\nمع تمنياتنا بالشفاء العاجل",
    ]
      .filter((x) => x !== "")
      .join("\n");
    Share.share({ message: text });
  };

  if (bento) {
    return (
      <PatientSessionsBento
        patient={patient}
        money={money}
        currency={currency}
        sessions={sessions}
        prescriptions={prescriptions}
        medical={medical}
        onOpenSession={onOpenSession}
        onEditMoney={onEditMoney}
        onShareRx={shareRx}
      />
    );
  }

  return (
    <View className="mt-4">
      <Button label="تسجيل جلسة" icon="add" type="private" onPress={onOpenSession} />
      <View className="mt-2">
        <QuickSession patientId={patient.id} />
      </View>
      <View className="flex-row gap-2 mt-3">
        {[
          { l: "المطلوب", v: money.charged, c: Clr.infoInk },
          { l: "المدفوع", v: money.paid, c: Clr.good },
          { l: "المتبقي", v: Math.max(0, money.balance), c: money.balance > 0 ? Clr.bad : Clr.mute },
        ].map((x) => (
          <View key={x.l} className="flex-1 rounded-2xl p-3 bg-slate-50">
            <Text className="text-xs text-muted">{x.l}</Text>
            <Text w="bold" style={{ color: x.c }}>
              {fmtMoney(x.v, currency)}
            </Text>
          </View>
        ))}
      </View>
      <View className="mt-3">
        {sessions.length === 0 ? (
          <EmptyState icon="medkit-outline" title="لا جلسات مسجّلة" hint="سجّل كل علاج مع تكلفته لتُحسب الذمم تلقائيًا" actionLabel="تسجيل أول جلسة" onAction={onOpenSession} />
        ) : (
          sessions.map((s) => (
            <Card key={s.id} className="mb-2">
              <View className="flex-row items-start justify-between">
                <View className="flex-1">
                  <Text w="bold">{s.procedure}</Text>
                  <Text className="text-xs text-muted">
                    {fmtDateShort(s.date)}
                    {s.tooth ? ` • السن ${s.tooth}` : ""}
                  </Text>
                  {s.notes ? <Text className="text-sm mt-1">{s.notes}</Text> : null}
                  <VisitDayToggle session={s} sessions={sessions} first={!!groups.get(s.id)?.first} />
                </View>
                <View className="items-end gap-1">
                  <Text w="bold" className="text-hospital-ink">
                    {fmtMoney(s.cost, currency)}
                  </Text>
                  {s.foreign ? <Text className="text-xs text-muted">{foreignLabel(s.foreign)}</Text> : null}
                  <Pressable hitSlop={8} onPress={() => onEditMoney({ kind: "session", id: s.id })} accessibilityLabel="تعديل">
                    <Ionicons name="create-outline" size={19} color={Clr.mute} />
                  </Pressable>
                </View>
              </View>
            </Card>
          ))
        )}
      </View>

      <SectionHeader title="الفحص والتخطيط" />
      <View className="flex-row flex-wrap gap-2 mb-3">
        <Chip label="خطط العلاج" icon="clipboard" color={TYPE_META.private.hex} onPress={() => router.push({ pathname: "/clinic/plan", params: { patientId: patient.id } })} />
        {medical ? <Chip label="الفحوصات والتشخيص" icon="clipboard-outline" color={TYPE_META.private.hex} onPress={() => router.push({ pathname: "/clinic/exams", params: { patientId: patient.id } })} /> : null}
        {medical ? <Chip label="سجل التشخيصات" icon="medkit-outline" color={TYPE_META.private.hex} onPress={() => router.push({ pathname: "/clinic/diagnosis", params: { patientId: patient.id } } as never)} /> : null}
        {medical ? <Chip label="الموافقات" icon="document-attach-outline" color={TYPE_META.private.hex} onPress={() => router.push({ pathname: "/clinic/consents", params: { patientId: patient.id } })} /> : null}
      </View>
      {medical ? (
        <>
          <SectionHeader title="الوصفات" />
          <Button
            label="وصفة جديدة"
            icon="document-text"
            type="private"
            onPress={() => router.push({ pathname: "/clinic/prescription-form", params: { patientId: patient.id } })}
          />
          <View className="mt-3">
            {prescriptions.length === 0 ? (
              <EmptyState icon="document-text-outline" title="لا وصفات" hint="أضف وصفة وشاركها مع المريض" />
            ) : (
              prescriptions.map((rx) => (
                <Card key={rx.id} className="mb-3">
                  <View className="flex-row items-center justify-between mb-2">
                    <Text w="bold">{fmtDateShort(rx.date)}</Text>
                    <View className="flex-row gap-1">
                      <IconButton icon="share-social" onPress={() => shareRx(rx.id)} />
                      <IconButton
                        icon="trash-outline"
                        onPress={() =>
                          deleteWithUndo(useClinic, "prescriptions", rx.id, () => removePrescription(rx.id), "حُذفت الوصفة")
                        }
                      />
                    </View>
                  </View>
                  {rx.lines.map((l, i) => (
                    <View key={i} className="mb-1.5">
                      <Text w="semi">{i + 1}. {l.drug}</Text>
                      {l.dosage ? <Text className="text-sm text-muted">{l.dosage}</Text> : null}
                    </View>
                  ))}
                  {rx.notes ? <Text className="text-sm mt-1">ملاحظات: {rx.notes}</Text> : null}
                  <OpenVisitLink patientId={patient.id} sessionId={rx.sessionId} />
                </Card>
              ))
            )}
          </View>
        </>
      ) : null}
    </View>
  );
}
