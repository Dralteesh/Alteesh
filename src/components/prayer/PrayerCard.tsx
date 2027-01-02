import { keepSizes } from "@/components/ui/Text";
import { PrayerCardClassic } from "@/components/prayer/PrayerCardClassic";
import { PrayerCardScenic } from "@/components/prayer/PrayerCardScenic";
import { useSettings } from "@/store/settings/useSettings";
import type { PrayerKey } from "@/types";

type Props = {
  next: { key: PrayerKey; time: Date; previous: Date };
  now?: Date;
  onPress: () => void;
  onLongPress?: () => void;
  compact?: boolean;
};

/** بطاقة الصلاة القادمة: تختار الواجهة الكلاسيكية أو الجبلية حسب إعداد prayerUi */
function PrayerCardBase(props: Props) {
  const ui = useSettings((s) => s.prayerUi);
  return ui === "scenic" ? <PrayerCardScenic {...props} /> : <PrayerCardClassic {...props} />;
}

export const PrayerCard = keepSizes(PrayerCardBase);
