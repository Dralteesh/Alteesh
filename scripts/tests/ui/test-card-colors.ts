import assert from "node:assert";
import { headColor, hexToHsv, hsvToHex, logoPalette, sanitizeCardColors, tileColor } from "../../../src/lib/theme/cardColors";
import { contrast } from "../../../src/lib/theme/themePalettes";

for (const c of ["#FFFF00", "#FF0000", "#00FF88", "#000000", "#FFFFFF", "#D4AF37"]) {
  assert.ok(contrast(headColor(c), "#FFFFFF") >= 7, c);
  assert.ok(contrast(tileColor(c, false), "#526077") >= 4.5, c);
  assert.strictEqual(hsvToHex(...hexToHsv(c)), c);
}
assert.deepStrictEqual(sanitizeCardColors({ brand: "abc", light: "x", junk: "#000000" }), { brand: "#AABBCC" });
assert.deepStrictEqual(logoPalette([255, 255, 255, 255, 10, 120, 110, 255, 0, 0, 0, 0]), ["#0A786E"]);
console.log("ok card-colors");
