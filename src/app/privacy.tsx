import { LegalScreen } from "@/components/LegalScreen";
import { PRIVACY } from "@/lib/legal";

export default function PrivacyScreen() {
  return <LegalScreen title="سياسة الخصوصية" sections={PRIVACY} />;
}
