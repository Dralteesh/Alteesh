import { SterilizationBento } from "@/components/bento/screens/SterilizationBento";
import { withAccess } from "@/hooks/useRole";

function SterilizationScreen() {
  return <SterilizationBento />;
}

export default withAccess(SterilizationScreen, "clinic_sterilization");
