import { DailyCloseBento } from "@/components/bento/screens/DailyCloseBento";
import { withAccess } from "@/hooks/clinic/useRole";

function DailyCloseScreen() {
  return <DailyCloseBento />;
}

export default withAccess(DailyCloseScreen, "clinic_payments");
