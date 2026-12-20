export const pad = (n: number) => String(n).padStart(2, "0");
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const plusDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** يوحّد النص: أرقام عربية→لاتينية، همزات، تاء مربوطة، تشكيل، مسافات */
export function normAr(s: string): string {
  return s
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .toLowerCase()
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[،,؛;؟?!]/g, " ")
    .replace(/:(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const NUM_WORDS: Record<string, number> = {
  واحد: 1, واحده: 1, اثنين: 2, اثنان: 2, ثلاث: 3, ثلاثه: 3, اربع: 4, اربعه: 4, خمس: 5, خمسه: 5, ست: 6, سته: 6,
  سبع: 7, سبعه: 7, ثماني: 8, ثمانيه: 8, تسع: 9, تسعه: 9, عشر: 10, عشره: 10,
};
export const NUM_ALT = Object.keys(NUM_WORDS).join("|");
/** رقم أو كلمة رقم (ثلاث/خمسة...) */
export const numOf = (v: string | undefined): number | undefined => (v === undefined ? undefined : /^\d/.test(v) ? Number(v) : NUM_WORDS[v]);

export type Hit = { start: number; end: number };

export function cut(text: string, hits: Hit[]): string {
  const sorted = [...hits].sort((a, b) => b.start - a.start);
  let out = text;
  for (const h of sorted) out = out.slice(0, h.start) + " " + out.slice(h.end);
  return out.replace(/\s+/g, " ").trim();
}

export function find(text: string, re: RegExp): { m: RegExpExecArray; hit: Hit } | null {
  const m = re.exec(text);
  if (!m) return null;
  return { m, hit: { start: m.index, end: m.index + m[0].length } };
}
