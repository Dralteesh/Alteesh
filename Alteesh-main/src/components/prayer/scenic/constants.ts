import type { PrayerKey } from "@/types";

export const ROW_H = 54;
export const MUTED = "rgba(255,255,255,0.58)";

export const ICON_OF_PRAYER: Record<PrayerKey, string> = {
  fajr: "cloudy-night-outline",
  sunrise: "sunny-outline",
  dhuhr: "sunny",
  asr: "partly-sunny-outline",
  maghrib: "cloudy-outline",
  isha: "moon-outline",
};
