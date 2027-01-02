/** «لون الخط» في شاشات العيادة: منطق نقي. الوضع الليلي لا يتأثر */
export type TextInk = "navy" | "black" | "logo";

const NAVY = "#0A3A5A";
const MUTED = "#526077";

/** اللون المختار، أو null عند الكحلي (لا تغيير) */
export function inkHex(ink: TextInk | undefined, logoHex?: string): string | null {
  if (ink === "black") return "#000000";
  return ink === "logo" && logoHex ? logoHex : null;
}

/** بديل لون النص الحالي؛ الألوان الأخرى (أبيض، أحمر…) لا تُمسّ. current=undefined يعني اللون الافتراضي */
export function swapInk(current: unknown, ink: TextInk | undefined, logoHex?: string): string | null {
  const to = inkHex(ink, logoHex);
  if (!to) return null;
  const c = typeof current === "string" ? current.toUpperCase() : current;
  if (c === undefined || c === NAVY) return to;
  return c === MUTED && ink === "black" ? "#1F2937" : null;
}
