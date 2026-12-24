/** منطق مزامنة الصور (نقي): ماذا يُرفع ويُنزَّل ويُحذف */
export const PHOTO_SYNC_KV = "dp.photoSync.v1";

export function planPhotoSync(local: string[], remote: string[], synced: string[]) {
  const bin = new Set(remote.filter((n) => n.endsWith(".bin")).map((n) => n.slice(0, -4)));
  const dead = new Set(remote.filter((n) => n.endsWith(".del")).map((n) => n.slice(0, -4)));
  const here = new Set(local);
  // جهاز بلا أي صورة مع سجل مزامنة = بيانات مُسحت، لا حذف متعمَّد: ننزّل ولا نحذف من السحابة
  const seen = new Set(here.size === 0 && synced.length > 1 ? [] : synced);
  const delRemote = [...seen].filter((id) => !here.has(id) && !dead.has(id));
  const gone = new Set([...delRemote, ...dead]);
  return {
    upload: local.filter((id) => !bin.has(id) && !gone.has(id) && !seen.has(id)),
    download: [...bin].filter((id) => !here.has(id) && !gone.has(id)),
    delLocal: local.filter((id) => dead.has(id)),
    delRemote,
  };
}
