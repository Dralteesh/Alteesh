import { DailyCloseBento } from "@/components/bento/screens/DailyCloseBento";
import { withAccess } from "@/hooks/useRole";

function DailyCloseScreen() {
  return <DailyCloseBento />;
}

export default withAccess(DailyCloseScreen, "clinic_payments");
