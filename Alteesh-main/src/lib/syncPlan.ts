import { mergeItems, stable, type Item } from "./syncMerge";
import { DELETE_FIELD, type DeleteKind } from "./syncConflictLog";

/** قرارات المزامنة (منطق نقي منقول حرفيًا من cloudSync.pull/push ليُختبر دون شبكة) */
export type PullRow = { id: string; data: Item; deleted: boolean; updated_at: string };

/** حقل عُدّل على الجهازين بقيمتين مختلفتين (فاز المحلي) */
export type PullConflict = { id: string; field: string; mine: unknown; theirs: unknown; kind?: DeleteKind };

/**
 * ماذا نطبّق محليًا من صفوف السحابة؟ يعدّل tableSnap (لقطة آخر نسخة متزامنة) كما كان في pull.
 * singleton/cloudWins: سجل الإعدادات (جهاز جديد أو عضو بلا صلاحية كتابة ← السحابة هي المرجع).
 */
export function planPull(
  rows: PullRow[],
  local: Map<string, Item>,
  tableSnap: Record<string, string>,
  opts: { singleton?: boolean; cloudWins?: boolean } = {},
): { ups: Item[]; rm: string[]; conflicts: PullConflict[] } {
  const ups: Item[] = [];
  const rm: string[] = [];
  const conflicts: PullConflict[] = [];
  for (const r of rows) {
    const mine = local.get(r.id);
    const known = tableSnap[r.id];
    // تغيير محلي لم يُرفع بعد يتغلّب على السحابة:
    //  - عنصر معدَّل: يختلف عن آخر نسخة مرفوعة
    //  - عنصر محذوف محليًا: كان مرفوعًا سابقًا (له لقطة) وغاب الآن
    //    (بدون هذا الشرط يعود العنصر المحذوف من السحابة)
    let dirty = mine ? stable(mine) !== known : known !== undefined;
    // الإعدادات في جهاز جديد: القيم الافتراضية المحلية ليست «تعديلًا»، فنأخذ ما في السحابة
    // وعضو بلا صلاحية كتابة في الجدول (إعدادات العيادة لسكرتيرة): السحابة هي المرجع دائمًا
    if (opts.singleton && (known === undefined || opts.cloudWins)) dirty = false;
    if (dirty) {
      // تعديل محلي لم يُرفع بعد وتغيّرت النسخة السحابية أيضًا: ندمج حقلًا بحقل بدل أن يضيع تعديل الجهاز الآخر
      if (mine && known !== undefined && !r.deleted) {
        let base: Item | null = null;
        try {
          base = JSON.parse(known) as Item;
        } catch {
          base = null;
        }
        if (base && typeof base === "object") {
          const { merged, conflicts: cf } = mergeItems(base, mine, { ...r.data, id: r.id });
          // نفس الحقل عُدّل على الجهازين: يفوز المحلي، ونسجّل قيمة الجهاز الآخر قبل أن يرفع المحلي فوقها
          for (const field of cf) conflicts.push({ id: r.id, field, mine: mine[field], theirs: r.data[field] });
          if (stable(merged) !== stable(mine)) ups.push(merged);
        }
      } else if (mine && known !== undefined && r.deleted) {
        // حذفه الجهاز الآخر وعدّلته هنا: التعديل يبقى (النتيجة كما كانت)، لكن نسجّلها ليعرف المستخدم
        conflicts.push({ id: r.id, field: DELETE_FIELD, mine, theirs: undefined, kind: "deleted-by-them" });
      } else if (!mine && known !== undefined && !r.deleted && stable({ ...r.data, id: r.id }) !== known) {
        // حذفته هنا وعدّله الجهاز الآخر: الحذف يُرفع (النتيجة كما كانت)، ونحفظ نسخة الآخر ليسترجعها المستخدم
        conflicts.push({ id: r.id, field: DELETE_FIELD, mine: undefined, theirs: { ...r.data, id: r.id }, kind: "deleted-by-me" });
      }
      continue;
    }
    if (r.deleted) {
      if (mine) rm.push(r.id);
      delete tableSnap[r.id];
    } else {
      const item = { ...r.data, id: r.id };
      if (!mine || stable(mine) !== stable(item)) ups.push(item);
      tableSnap[r.id] = stable(item);
    }
  }
  return { ups, rm, conflicts };
}

/** ماذا نرفع؟ المعدَّل/الجديد عن اللقطة، والمحذوف محليًا (له لقطة وغاب) كعلامة deleted */
export function planPush(
  current: Map<string, Item>,
  tableSnap: Record<string, string>,
): { rows: { id: string; data: Item; deleted: boolean }[]; newSnap: Record<string, string> } {
  const rows: { id: string; data: Item; deleted: boolean }[] = [];
  const newSnap: Record<string, string> = {};
  for (const [id, item] of current) {
    const s = stable(item);
    newSnap[id] = s;
    if (tableSnap[id] !== s) rows.push({ id, data: item, deleted: false });
  }
  for (const id of Object.keys(tableSnap)) {
    if (!current.has(id)) rows.push({ id, data: {} as Item, deleted: true });
  }
  return { rows, newSnap };
}

type SendErr = { code?: string; message?: string } | null;

/** خطأ عابر يستحق إعادة المحاولة (شبكة/خادم مشغول)، بعكس RLS أو جدول مفقود أو خطأ بيانات */
export function isTransient(e: NonNullable<SendErr>): boolean {
  const code = e.code ?? "";
  if (/^(08|53|57)/.test(code)) return true; // اتصال، موارد، إيقاف/إلغاء من الخادم
  if (code && code !== "") {
    // رموز PostgREST/Postgres الأخرى أخطاء منطقية لا تُعالج بالانتظار
    return false;
  }
  return /network|fetch|timeout|timed out|connection|econn|enotfound|temporar|unavailable|\b(429|500|502|503|504)\b/i.test(e.message ?? "");
}

const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * يرفع الصفوف على دفعات (200). يعيد true إن اكتمل الجدول كله، وfalse إن وجب تخطّيه
 * (دور العضو لا يكتب فيه، أو الجدول غير موجود)، ويرمي عند أي خطأ آخر. عند خطأ عابر تُعاد الدفعة نفسها
 * (upsert آمن التكرار) بانتظار متضاعف base·2^n حتى سقف 8 ثوانٍ، ثم يُرمى الخطأ إن استمر.
 * عند الرمي أو التخطّي لا تتحدّث لقطة الجدول فيُعاد رفعه كله لاحقًا.
 */
export async function sendRows(
  rows: Record<string, any>[],
  upsert: (chunk: Record<string, any>[]) => PromiseLike<{ error: SendErr }>,
  opts: {
    clinicScoped: boolean;
    isMissingTable: (e: NonNullable<SendErr>) => boolean;
    retries?: number;
    baseMs?: number;
    sleep?: (ms: number) => Promise<void>;
  },
): Promise<boolean> {
  const retries = opts.retries ?? 3;
  const baseMs = opts.baseMs ?? 500;
  const sleep = opts.sleep ?? realSleep;
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200);
    for (let attempt = 0; ; attempt++) {
      const { error } = await upsert(chunk);
      if (!error) break;
      // دور العضو لا يسمح بالكتابة في هذا الجدول (مثلًا بيانات طبية لسكرتيرة): نتخطاه بدل إيقاف كل المزامنة
      if (opts.clinicScoped && (error.code === "42501" || /row-level security/i.test(error.message ?? ""))) return false;
      if (opts.isMissingTable(error)) return false;
      if (attempt < retries && isTransient(error)) {
        await sleep(Math.min(8000, baseMs * 2 ** attempt));
        continue;
      }
      throw error;
    }
  }
  return true;
}
