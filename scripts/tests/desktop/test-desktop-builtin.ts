/** npx --yes tsx scripts/tests/desktop/test-desktop-builtin.ts */
import { builtinKey } from "../../../src/lib/desktop/desktopNav";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};
const s = { editable: false, dialog: false, canUndo: true, canBack: true };

ok("Ctrl+Z يتراجع", builtinKey("Ctrl+Z", s) === "undo");
ok("Ctrl+Z داخل حقل يبقى للنص", builtinKey("Ctrl+Z", { ...s, editable: true }) === null);
ok("Ctrl+Z بلا إشعار لا يفعل شيئًا", builtinKey("Ctrl+Z", { ...s, canUndo: false }) === null);
ok("Esc يرجع", builtinKey("Esc", s) === "back");
ok("Esc داخل حقل يخرج منه أولًا", builtinKey("Esc", { ...s, editable: true }) === "blur");
ok("Esc مع نافذة منبثقة يُترك لها", builtinKey("Esc", { ...s, dialog: true }) === null);
ok("Esc بلا شاشة سابقة", builtinKey("Esc", { ...s, canBack: false }) === null);
if (failed) process.exit(1);
