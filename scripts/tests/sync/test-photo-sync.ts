import { planPhotoSync } from "../../../src/lib/sync/photoSyncPlan";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}`);
};
const none = { upload: [], download: [], delLocal: [], delRemote: [] };
eq("صورة جديدة تُرفع", planPhotoSync(["a"], [], []), { ...none, upload: ["a"] });
eq("صورة من جهاز آخر تُنزَّل", planPhotoSync([], ["a.bin", "key.json"], []), { ...none, download: ["a"] });
eq("حذف محلي يصل السحابة", planPhotoSync(["b"], ["a.bin", "b.bin"], ["a", "b"]), { ...none, delRemote: ["a"] });
eq("حذف جهاز آخر يُطبَّق ولا يُعاد رفعه", planPhotoSync(["a"], ["a.del"], ["a"]), { ...none, delLocal: ["a"] });
eq("جهاز مُسحت بياناته لا يحذف السحابة", planPhotoSync([], ["a.bin", "b.bin"], ["a", "b"]), { ...none, download: ["a", "b"] });
if (failed) process.exit(1);
