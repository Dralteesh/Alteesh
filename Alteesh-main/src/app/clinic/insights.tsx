import { withAccess } from "@/hooks/useRole";
import { InsightsBento } from "@/components/bento/screens/InsightsBento";

function InsightsScreen() {
  return <InsightsBento />;
}

export default withAccess(InsightsScreen, "@analytics");
