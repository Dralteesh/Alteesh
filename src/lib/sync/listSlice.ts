import type { Item } from "@/lib/sync/syncMerge";

/** شريحة مزامنة (جدول سحابي ↔ جزء من متجر محلي) */
export type Slice = {
  table: string;
  get: () => Item[];
  merge: (upserts: Item[], removeIds: string[]) => void;
  /** سجل وحيد لكل مستخدم (الإعدادات): في أول مزامنة بجهاز جديد تتغلّب نسخة السحابة */
  singleton?: boolean;
  /** true = نسخة السحابة هي المرجع دائمًا ولا يُحتفظ بتعديل محلي (لعضو لا يملك صلاحية الكتابة في هذا الجدول) */
  cloudWins?: () => boolean;
  /** false = لا نرفع هذا الجدول (دور العضو لا يكتب فيه؛ نتجنّب محاولة محكوم عليها بالرفض) */
  canPush?: () => boolean;
};

/** شريحة قائمة عناصر لها id: الحقول المحلية فقط (localOnly) لا تُرفع وتبقى عند الدمج */
export function listSlice<S>(
  table: string,
  store: { getState: () => S; setState: (fn: (s: S) => Partial<S>) => void },
  key: keyof S,
  /** حقول تبقى على الجهاز ولا تُرفع للسحابة (توقيعات المرضى)، وتُحفظ محليًا عند الدمج */
  localOnly: string[] = [],
): Slice {
  const strip = (i: Item): Item => {
    if (!localOnly.length) return i;
    const c = { ...i };
    for (const f of localOnly) delete c[f];
    return c;
  };
  return {
    table,
    get: () => (((store.getState()[key] as unknown as Item[]) ?? []) as Item[]).map(strip),
    merge: (ups, rm) =>
      store.setState((s) => {
        const cur = (s[key] as unknown as Item[]) ?? [];
        const upMap = new Map(ups.map((u) => [u.id, strip(u)]));
        const rmSet = new Set(rm);
        const keep = (mine: Item, up: Item): Item => {
          const o = { ...up };
          for (const f of localOnly) if (mine[f] !== undefined) o[f] = mine[f];
          return o;
        };
        const next = cur.filter((i) => !rmSet.has(i.id)).map((i) => (upMap.has(i.id) ? keep(i, upMap.get(i.id)!) : i));
        const have = new Set(cur.map((i) => i.id));
        for (const u of ups) if (!have.has(u.id)) next.push(u);
        return { [key]: next } as unknown as Partial<S>;
      }),
  };
}
