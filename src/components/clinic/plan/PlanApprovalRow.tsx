import { useState } from "react";
import { Linking, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { SignaturePad } from "@/components/ui/SignaturePad";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { toISO } from "@/lib/common/dates";
import { buildDocCtx } from "@/lib/documents/docCtx";
import { consentSigner, waPhone } from "@/lib/patients/guardian";
import { sharePdf } from "@/lib/documents/pdf";
import { consentHtml } from "@/lib/documents/pdfHtml";
import { approvalSnapshot, approvalState, approvalText } from "@/lib/treatment/planApproval";
import { whatsappLink } from "@/lib/messaging/phone";
import { useClinic } from "@/store/clinic/useClinic";
import { toast } from "@/store/ui/useToast";
import type { Patient, TreatmentPlan } from "@/types";

type Props = { plan: TreatmentPlan; patient: Patient; currency: string; canSign: boolean };

export function PlanApprovalRow({ plan, patient, currency, canSign }: Props) {
  const updatePlan = useClinic((s) => s.updatePlan);
  const [signing, setSigning] = useState(false);
  const state = approvalState(plan);
  const g = consentSigner(patient);
  const signer = g.isGuardian ? `${g.label} ${g.name}` : patient.name;
  const a = plan.approval;
  const text = a ? approvalText(plan.title, a.signer, a, currency) : "";
  const phone = waPhone(patient);

  if (!plan.items.length) return null;
  return (
    <View className="mb-2">
      <Text w="semi" className="text-xs mb-1" style={{ color: state === "valid" ? Clr.goodInk : state === "stale" ? Clr.bad : Clr.mute }}>
        {state === "valid" ? `✓ وافق المريض بتاريخ ${a!.at}` : state === "stale" ? "تعدّلت الخطة بعد الموافقة: يلزم توقيع جديد" : "لم يوقّع المريض على الخطة"}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {canSign && state !== "valid" ? <Button small label="توقيع المريض" icon="create-outline" variant="outline" onPress={() => setSigning(true)} /> : null}
        {a && state === "valid" ? (
          <Button
            small
            label="PDF"
            icon="document-outline"
            variant="outline"
            onPress={async () => {
              const err = await sharePdf(consentHtml(buildDocCtx(), patient, `موافقة على خطة العلاج: ${plan.title}`, text, a.signature), `موافقة-${patient.name}`);
              if (err) toast(err, "warn");
            }}
          />
        ) : null}
        {a && state === "valid" && phone ? <Button small label="واتساب" icon="logo-whatsapp" variant="outline" onPress={() => Linking.openURL(whatsappLink(phone, text))} /> : null}
      </View>
      <SignaturePad
        visible={signing}
        title={`توقيع ${signer}`}
        onCancel={() => setSigning(false)}
        onSave={(signature) => {
          updatePlan(plan.id, { status: "approved", approval: { ...approvalSnapshot(plan.items), at: toISO(new Date()), signer, signature } });
          setSigning(false);
        }}
      />
    </View>
  );
}
