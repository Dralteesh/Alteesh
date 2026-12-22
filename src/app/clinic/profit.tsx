import { withAccess } from "@/hooks/useRole";
import { ProfitBento } from "@/components/bento/screens/ProfitBento";

function ProfitScreen() {
  return <ProfitBento />;
}

export default withAccess(ProfitScreen, "@analytics");
