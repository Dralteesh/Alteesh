import { PATIENT_PAGE_URL } from "@/lib/messaging/patientLink";
import { LegalScreen } from "@/components/app/LegalScreen";
import { TERMS } from "@/lib/account/legal";

export default function TermsScreen() {
  return <LegalScreen title="شروط الاستخدام" sections={TERMS} publicUrl={`${PATIENT_PAGE_URL}/terms.html`} />;
}
