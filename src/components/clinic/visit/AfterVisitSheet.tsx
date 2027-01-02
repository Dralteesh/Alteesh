import { Alert, Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { toGuardian, waName, waPhone } from "@/lib/patients/guardian";
import { whatsappLink } from "@/lib/messaging/phone";
import { detectPostOp, postOpMessage } from "@/lib/treatment/postOp";
import { shareReceipt } from "@/lib/documents/receipt";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";

export type AfterVisit = { patientId: string; procedure: string; paymentId?: string };

/** بعد «إنهاء الزيارة»: الخطوات التالية في مكان واحد */
export function AfterVisitSheet({ visit, onClose }: { visit: AfterVisit | null; onClose: () => void }) {
  const router = useRouter();
  const clinicName = useSettings((s) => s.clinicName);
  const patient = useClinic((s) => s.patients.find((p) => p.id === visit?.patientId));
  if (!visit || !patient) return null;
  const phone = waPhone(patient);
  const kind = detectPostOp(visit.procedure);
  const openFile = () => {
    onClose();
    router.push({ pathname: "/clinic/patient/[id]", params: { id: patient.id } });
  };
  return (
    <Sheet visible onClose={onClose} title="الخطوة التالية">
      <View className="gap-2">
        <Button label="احجز الموعد التالي" icon="calendar-outline" onPress={() => { onClose(); router.push({ pathname: "/clinic/appointment-form", params: { patientId: patient.id } }); }} />
        {phone && kind ? (
          <Button label="أرسل التعليمات" icon="logo-whatsapp" variant="soft" onPress={() => Linking.openURL(whatsappLink(phone, postOpMessage(kind, waName(patient), clinicName, toGuardian(patient))))} />
        ) : (
          <Button label="التعليمات (من ملف المريض)" icon="clipboard-outline" variant="soft" onPress={openFile} />
        )}
        {visit.paymentId ? (
          <Button label="أرسل الإيصال" icon="share-outline" variant="soft" onPress={() => shareReceipt(visit.paymentId!).then((err) => err && Alert.alert("PDF", err))} />
        ) : null}
        <Button label="تم" variant="soft" onPress={onClose} />
      </View>
    </Sheet>
  );
}
