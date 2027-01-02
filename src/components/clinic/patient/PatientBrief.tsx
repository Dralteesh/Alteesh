import { useActivePlans } from "@/hooks/clinic/usePlansOn";
import { useState } from "react";
import { Linking, View } from "react-native";
import { Chip } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { fmtDateShort } from "@/lib/common/dates";
import { toGuardian, waName, waPhone } from "@/lib/patients/guardian";
import { patientBrief } from "@/lib/patients/patientBrief";
import { whatsappLink } from "@/lib/messaging/phone";
import { detectPostOp, POST_OP, POST_OP_IDS, postOpMessage, type PostOpId } from "@/lib/treatment/postOp";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";

export function PatientBrief({ patientId }: { patientId: string }) {
  const patient = useClinic((s) => s.patients.find((p) => p.id === patientId));
  const sessions = useClinic((s) => s.sessions);
  const plans = useActivePlans();
  const clinicName = useSettings((s) => s.clinicName);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<PostOpId>();
  const [text, setText] = useState("");
  if (!patient) return null;
  const b = patientBrief(patient, sessions, plans);
  const phone = waPhone(patient);
  const pick = (id: PostOpId) => {
    setKind(id);
    setText(postOpMessage(id, waName(patient), clinicName, toGuardian(patient)));
  };
  const show = () => {
    const id = detectPostOp(b.last?.procedure);
    if (id) pick(id);
    else {
      setKind(undefined);
      setText("");
    }
    setOpen(true);
  };

  return (
    <View className="mt-2 gap-1">
      {b.flags.length || b.note ? (
        <Text w="bold" className="text-sm" style={{ color: Clr.bad }}>
          ⚠ {[b.flags.join("، "), b.note].filter(Boolean).join(" — ")}
        </Text>
      ) : null}
      {b.last ? (
        <Text className="text-sm">
          آخر إجراء: {b.last.procedure}
          {b.last.tooth ? ` (${b.last.tooth})` : ""} • {fmtDateShort(b.last.date)}
          {b.last.notes ? `\n${b.last.notes}` : ""}
        </Text>
      ) : null}
      {b.remaining.length ? <Text className="text-sm">المتبقي من الخطة: {b.remaining.join("، ")}</Text> : null}
      <View className="flex-row">
        <Chip label="تعليمات ما بعد العلاج" icon="logo-whatsapp" color={Clr.good} onPress={show} />
      </View>
      {open ? (
        <Sheet visible onClose={() => setOpen(false)} title="تعليمات ما بعد العلاج">
          <View className="flex-row flex-wrap gap-2 mb-2">
            {POST_OP_IDS.map((id) => (
              <Chip key={id} label={POST_OP[id].label} selected={kind === id} onPress={() => pick(id)} />
            ))}
          </View>
          {kind ? (
            <>
              <Field label="راجع النص وعدّله" value={text} onChangeText={setText} multiline />
              {phone ? (
                <Chip label="فتح في واتساب" icon="logo-whatsapp" color={Clr.good} onPress={() => Linking.openURL(whatsappLink(phone, text))} />
              ) : (
                <Text className="text-sm text-muted">لا يوجد رقم هاتف في ملف المريض.</Text>
              )}
            </>
          ) : null}
        </Sheet>
      ) : null}
    </View>
  );
}
