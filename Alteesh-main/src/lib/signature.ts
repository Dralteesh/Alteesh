/** توقيع مرسوم بالإصبع: مسارات SVG فقط (لا صور) داخل مساحة w×h */
export type Signature = { w: number; h: number; paths: string[] };

const SAFE_PATH = /^[ML0-9.,\- ]+$/;

/** يبني <svg> للتضمين في مستندات PDF/HTML. المسارات تُتحقَّق من أرقام وأوامر M/L فقط. */
export function signatureSvg(sig?: Signature | null, height = 56): string {
  if (!sig || !sig.paths?.length || !(sig.w > 0) || !(sig.h > 0)) return "";
  const paths = sig.paths
    .filter((d) => SAFE_PATH.test(d))
    .map((d) => `<path d="${d}" fill="none" stroke="#111" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`)
    .join("");
  if (!paths) return "";
  const w = Math.round((sig.w / sig.h) * height);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.round(sig.w)} ${Math.round(sig.h)}" width="${w}" height="${height}" style="display:block;margin:0 auto 2px">${paths}</svg>`;
}
