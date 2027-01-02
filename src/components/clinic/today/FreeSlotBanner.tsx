import { Clr } from "@/design/ui";
import { useMemo, useState } from "react";
import { Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useRole } from "@/hooks/clinic/useRole";
import { Text } from "@/components/ui/Text";
import { combine, toISO } from "@/lib/common/dates";
import { whatsappLink } from "@/lib/messaging/phone";
import { waPhone, waName } from "@/lib/patients/guardian";
import { PART_LABEL, slotCandidates } from "@/lib/schedule/waitlist";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { useSettings } from "@/store/settings/useSettings";
import type { Appointment } from "@/types";
import { waText } from "@/lib/messaging/waText";

/**
 * يظهر تحت موعد ملغى/مؤجل قادم إن كان في قائمة الانتظار من يناسبه هذا الوقت،
 * ويتيح مراسلته بواتساب أو حجز الموعد له مباشرة.
 */
export function FreeSlotBanner({ appt }: { appt: Appointment }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const waitlist = useExtras((s) => s.waitlist);
  const setWaitStatus = useExtras((s) => s.setWaitStatus);
  const patients = useClinic((s) => s.patients);
  const clinicName = useSettings((s) => s.clinicName);
  const rw = useRole().can("clinic_appointments", true);

  const freed = rw && (appt.status === "cancelled" || appt.status === "postponed") && combine(appt.date, appt.startTime) > new Date();
  const list = useMemo(
    () =>
      freed
        ? slotCandidates(waitlist, patients, { date: appt.date, startTime: appt.startTime, excludePatientId: appt.patientId }, toISO(new Date()))
        : [],
    [freed, waitlist, patients, appt.date, appt.startTime, appt.patientId],
  );
  if (!list.length) return null;

  return (
    <>
      <View className="flex-row items-center gap-2 mt-3 bg-amber-50 border border-amber-300 rounded-xl px-3 py-2">
        <Ionicons name="hourglass" size={16} color={Clr.warnInk} />
        <Text className="flex-1 text-sm" style={{ color: Clr.warnInk }}>
          وقت شاغر • يناسب {list.length} من «يحتاجون موعدًا»
        </Text>
        <Text w="bold" className="text-sm" style={{ color: Clr.warnInk }} onPress={() => setOpen(true)}>
          عرض
        </Text>
      </View>

      <Sheet visible={open} onClose={() => setOpen(false)} title="من يناسبه هذا الموعد؟">
        {list.map(({ entry, patient }) => (
          <View key={entry.id} className="border-b border-line py-3">
            <Text w="bold">{patient.name}</Text>
            <Text className="text-xs text-muted mb-2">
              {entry.procedure} • {PART_LABEL[entry.part]}
              {entry.status === "notified" ? " • سبق مراسلته" : ""}
            </Text>
            <View className="flex-row gap-2">
              {waPhone(patient) ? (
                <View className="flex-1">
                  <Button
                    label="واتساب"
                    icon="logo-whatsapp"
                    variant="soft"
                    type="private"
                    small
                    onPress={() => {
                      setWaitStatus(entry.id, "notified");
                      Linking.openURL(whatsappLink(waPhone(patient)!, waText("slot", { name: waName(patient), date: appt.date, time: appt.startTime, clinic: clinicName })));
                    }}
                  />
                </View>
              ) : null}
              <View className="flex-1">
                <Button
                  label="احجز له"
                  icon="calendar"
                  type="private"
                  small
                  onPress={() => {
                    setWaitStatus(entry.id, "booked");
                    setOpen(false);
                    router.push({
                      pathname: "/clinic/appointment-form",
                      params: { patientId: patient.id, date: appt.date, startTime: appt.startTime, procedure: entry.procedure },
                    });
                  }}
                />
              </View>
            </View>
          </View>
        ))}
      </Sheet>
    </>
  );
}
