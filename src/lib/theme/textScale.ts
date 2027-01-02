/**
 * حساب «حجم الخط» من الإعدادات (1 / 1.15 / 1.3) لنص واحد. دالة صافية ليختبرها scripts/tests/ui/test-text-scale.ts.
 * عند الحجم العادي لا يُغيَّر شيء إطلاقًا.
 */

/** الأرقام الكبيرة أصلًا (درجة الحرارة، العدّادات) لا تكبر أكثر، كي لا تكسر تخطيطها */
export const BIG_ENOUGH = 30;
/** حجم React Native الافتراضي لنص بلا صنف ولا fontSize */
const DEFAULT_PX = 14;

export type ScaleInput = {
  scale: number;
  /** الحجم من صنف tailwind (text-sm…) إن وُجد */
  classPx: number | null;
  /** ارتفاع السطر من صنف leading-N إن وُجد (px) */
  classLeading?: number | null;
  /** fontSize وlineHeight الصريحان في style */
  fontSize?: number;
  lineHeight?: number;
  /** نص داخل نص: بلا حجم خاص يرث حجم أبيه */
  nested?: boolean;
  /** شاشات مجمّدة (الصلاة والطقس والقرآن): الأحجام الصريحة تبقى كما كُتبت */
  keepExplicit?: boolean;
  /** شاشات العيادة: ترفع الخط الصغير ليُقرأ من مسافة الكرسي (قبل تطبيق «حجم الخط») */
  readable?: boolean;
};

/** أقل حجم مقروء: 9–10→13، 11–12→14، 13–14→15، وما فوقها كما هو */
export function readablePx(px: number): number {
  return px >= 15 ? px : Math.max(13, Math.round(px * 0.5 + 8));
}

export function scaledType(input: ScaleInput): { fontSize: number; lineHeight?: number } | null {
  let o = input;
  const own = o.fontSize ?? o.classPx;
  if (o.readable && !o.keepExplicit && own != null && readablePx(own) > own) {
    const k = readablePx(own) / own;
    const lh = o.lineHeight ?? o.classLeading ?? (o.classPx ? o.classPx * 1.5 : null);
    const fontSize = Math.round(readablePx(own) * o.scale);
    return lh ? { fontSize, lineHeight: Math.round(Math.max(lh * k, readablePx(own) * 1.4) * o.scale) } : { fontSize };
  }
  const { scale } = o;
  if (scale === 1) return null;
  const r = (n: number) => Math.round(n * scale);

  if (o.fontSize != null) {
    if (o.keepExplicit) {
      // السلوك القديم: الصريح يغلب، وارتفاع السطر يبقى من الصنف المكبَّر إن لم يُكتب
      return o.classPx && o.lineHeight == null ? { fontSize: o.fontSize, lineHeight: r(o.classPx * 1.5) } : null;
    }
    if (o.fontSize >= BIG_ENOUGH) return null;
    // صنف الحجم أو leading يفرض ارتفاع سطر ثابتًا: يُكبَّر معه كي لا تُقصّ الحروف
    const lh = o.lineHeight ?? o.classLeading ?? (o.classPx ? Math.max(o.classPx, o.fontSize) * 1.5 : null);
    return lh ? { fontSize: r(o.fontSize), lineHeight: r(lh) } : { fontSize: r(o.fontSize) };
  }
  if (o.classPx) return { fontSize: r(o.classPx), lineHeight: r(o.lineHeight ?? o.classPx * 1.5) };
  if (o.nested || o.keepExplicit) return null;
  const lh = o.lineHeight ?? o.classLeading;
  return lh ? { fontSize: r(DEFAULT_PX), lineHeight: r(lh) } : { fontSize: r(DEFAULT_PX) };
}
