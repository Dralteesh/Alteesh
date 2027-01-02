import { PATIENT_PAGE_URL } from "@/lib/messaging/patientLink";
import { LegalScreen } from "@/components/app/LegalScreen";
import { PRIVACY } from "@/lib/account/legal";

export default function PrivacyScreen() {
  return <LegalScreen title="سياسة الخصوصية" sections={PRIVACY} publicUrl={`${PATIENT_PAGE_URL}/privacy.html`} />;
}
