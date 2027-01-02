/** ألوان بطاقات العيادة التي يختارها الطبيب: منطق نقي (بلا React) */
import { hexToRgb, mix, normalizeHex } from "@/lib/theme/color";
import { contrast } from "@/lib/theme/themePalettes";

export type CardSlot = "brand" | "light" | "beige" | "blue";
export type CardColors = Partial<Record<CardSlot, string>>;
export const CARD_SLOTS: { id: CardSlot; label: string; fallback: string }[] = [
  { id: "brand", label: "الترويسة والأزرار", fallback: "#0A3A5A" },
  { id: "light", label: "البطاقة الأولى", fallback: "#EEF7FD" },
  { id: "beige", label: "البطاقة الثانية", fallback: "#F3F6FA" },
  { id: "blue", label: "البطاقة الثالثة والمواعيد", fallback: "#DCEFFB" },
];

export function sanitizeCardColors(raw: unknown): CardColors {
  const out: CardColors = {};
  if (raw && typeof raw === "object") {
    for (const { id } of CARD_SLOTS) {
      const v = (raw as Record<string, unknown>)[id];
      const h = typeof v === "string" ? normalizeHex(v) : null;
      if (h) out[id] = h;
    }
  }
  return out;
}

/** يقرّب اللون من toward حتى يبلغ التباين المطلوب مع النص */
function ensure(color: string, text: string, toward: string, min: number): string {
  for (let t = 0; t < 1; t += 0.04) {
    const c = mix(color, toward, t);
    if (contrast(c, text) >= min) return c;
  }
  return toward;
}
/** الترويسة نصّها أبيض فتُغمَّق، والبطاقات نصّها غامق فتُفتَّح */
export const headColor = (hex: string) => ensure(hex, "#FFFFFF", "#000000", 7);
export const tileColor = (hex: string, dark: boolean) =>
  dark ? mix(hex, "#0E131C", 0.78) : ensure(hex, "#526077", "#FFFFFF", 4.5);

/** طقم متناسق كامل من لون واحد (لون الشعار) */
export const fromBrand = (hex: string): CardColors => ({
  brand: headColor(hex),
  light: mix(hex, "#FFFFFF", 0.92),
  beige: mix(hex, "#FFFFFF", 0.96),
  blue: mix(hex, "#FFFFFF", 0.83),
});

export function hsvToHex(h: number, s: number, v: number): string {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, "0");
  };
  return `#${f(5)}${f(3)}${f(1)}`.toUpperCase();
}
export function hexToHsv(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex).map((x) => x / 255);
  const v = Math.max(r, g, b);
  const d = v - Math.min(r, g, b);
  const h = !d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, v ? d / v : 0, v];
}

/** أبرز ألوان الشعار من بكسلات RGBA: يتجاهل الشفاف والأبيض، ويقدّم الملوّن على الرمادي */
export function logoPalette(px: ArrayLike<number>, max = 5): string[] {
  const bins = new Map<number, [number, number, number, number]>();
  for (let i = 0; i + 3 < px.length; i += 4) {
    const [r, g, b, a] = [px[i], px[i + 1], px[i + 2], px[i + 3]];
    if (a < 200 || Math.min(r, g, b) > 235) continue;
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const e = bins.get(key) ?? [0, 0, 0, 0];
    bins.set(key, [e[0] + r, e[1] + g, e[2] + b, e[3] + 1]);
  }
  const hex = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  const ranked = [...bins.values()]
    .map(([r, g, b, n]) => {
      const c = `#${hex(r / n)}${hex(g / n)}${hex(b / n)}`.toUpperCase();
      return { c, score: n * (0.15 + hexToHsv(c)[1]) };
    })
    .sort((a, b) => b.score - a.score);
  const out: string[] = [];
  for (const { c } of ranked) {
    const far = out.every((o) => hexToRgb(o).reduce((s, v, i) => s + Math.abs(v - hexToRgb(c)[i]), 0) > 90);
    if (far) out.push(c);
    if (out.length === max) break;
  }
  return out;
}
