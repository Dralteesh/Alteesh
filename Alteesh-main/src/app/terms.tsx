import { PATIENT_PAGE_URL } from "@/lib/patientLink";
import { LegalScreen } from "@/components/LegalScreen";
import { TERMS } from "@/lib/legal";

export default function TermsScreen() {
  return <LegalScreen title="شروط الاستخدام" sections={TERMS} publicUrl={`${PATIENT_PAGE_URL}/terms.html`} />;
}
