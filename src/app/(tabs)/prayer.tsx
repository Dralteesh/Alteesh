import { keepSizes } from "@/components/ui/Text";
import { PrayerScreenClassic } from "@/components/prayer/screens/PrayerScreenClassic";
import { PrayerScreenScenic } from "@/components/prayer/screens/PrayerScreenScenic";
import { useSettings } from "@/store/settings/useSettings";

/** شاشة الصلاة: تبديل بين الواجهة الكلاسيكية والجبلية (الإعداد prayerUi في إعدادات الصلاة) */
function PrayerScreen() {
  const ui = useSettings((s) => s.prayerUi);
  return ui === "scenic" ? <PrayerScreenScenic /> : <PrayerScreenClassic />;
}

export default keepSizes(PrayerScreen);
