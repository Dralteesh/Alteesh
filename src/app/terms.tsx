import { LegalScreen } from "@/components/LegalScreen";
import { TERMS } from "@/lib/legal";

export default function TermsScreen() {
  return <LegalScreen title="شروط الاستخدام" sections={TERMS} />;
}
