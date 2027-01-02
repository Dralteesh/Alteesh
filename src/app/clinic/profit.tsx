import { withAccess } from "@/hooks/clinic/useRole";
import { ProfitBento } from "@/components/bento/screens/ProfitBento";

function ProfitScreen() {
  return <ProfitBento />;
}

export default withAccess(ProfitScreen, "@analytics");
