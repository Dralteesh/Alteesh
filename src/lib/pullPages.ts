/**
 * سحب السجلات على صفحات دون إسقاط أي سجل: كل صفحة تبدأ بعد آخر سجل وصل (التاريخ ثم المعرّف)،
 * لا بعد «عدد» معيّن. فتساوي التواريخ أو تعديل سجل أثناء السحب لا يزحزح الصفحات.
 */
export type Cursor = { updated_at: string; id: string };

/** شرط PostgREST: ما بعد المؤشر في ترتيب (updated_at, id) */
export const afterFilter = (c: Cursor): string => {
  const q = (v: string) => `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
  return `updated_at.gt.${q(c.updated_at)},and(updated_at.eq.${q(c.updated_at)},id.gt.${q(c.id)})`;
};

export async function pullPages<T extends Cursor>(fetchPage: (after: Cursor | null) => Promise<T[]>, size = 1000): Promise<T[]> {
  const rows: T[] = [];
  let after: Cursor | null = null;
  for (;;) {
    const page = await fetchPage(after);
    rows.push(...page);
    if (page.length < size) return rows;
    const last: T = page[page.length - 1];
    after = { updated_at: last.updated_at, id: last.id };
  }
}
