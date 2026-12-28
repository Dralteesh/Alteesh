import { PATIENT_PAGE_URL } from "@/lib/patientLink";
import { LegalScreen } from "@/components/LegalScreen";
import { PRIVACY } from "@/lib/legal";

export default function PrivacyScreen() {
  return <LegalScreen title="سياسة الخصوصية" sections={PRIVACY} publicUrl={`${PATIENT_PAGE_URL}/privacy.html`} />;
}
