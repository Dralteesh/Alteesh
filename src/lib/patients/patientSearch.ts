/** بحث المرضى المتسامح: الهمزات والتاء المربوطة والألف المقصورة والتشكيل والأرقام العربية. نقي (بلا React). */
import { normAr } from "../smartParse/text";

type Searchable = { name: string; phone?: string; fileNumber?: string; tags?: string[] };

/** أرقام الهاتف تُقارَن بلا مسافات ولا شرطات ولا أقواس */
const compact = (s: string) => normAr(s).replace(/[\s\-()]/g, "");

export function patientMatches(p: Searchable, query: string): boolean {
  const q = normAr(query);
  if (!q) return true;
  if ([p.name, ...(p.tags ?? [])].some((v) => normAr(v).includes(q))) return true;
  const n = compact(query);
  return !!n && [p.phone, p.fileNumber].some((v) => !!v && compact(v).includes(n));
}
