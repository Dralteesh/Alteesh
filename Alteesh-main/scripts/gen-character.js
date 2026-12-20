// يولّد src/components/brand/CharacterArt.ts من ملفات assets/character-svg/*.svg (أجزاء الشخصية الرئيسية).
// التشغيل عند تغيير التصميم:  npm run gen:character
// ضع ملفات الـSVG الجديدة فوق القديمة في assets/character-svg/ ثم شغّل الأمر. لا حاجة لرفعها في كل مرة.
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const dir = path.join(root, "assets", "character-svg");
const out = path.join(root, "src", "components", "brand", "CharacterArt.ts");

const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

function bbox(d) {
  let x = 0, y = 0, sx = 0, sy = 0;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (px, py) => { x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py); };
  const re = /([MmLlCcZz])([^MmLlCcZz]*)/g;
  let m;
  while ((m = re.exec(d))) {
    const cmd = m[1];
    const n = (m[2].match(/-?\d*\.?\d+(?:e-?\d+)?/gi) || []).map(Number);
    if (cmd === "Z" || cmd === "z") { x = sx; y = sy; continue; }
    const rel = cmd === cmd.toLowerCase();
    const step = cmd.toLowerCase() === "c" ? 6 : 2;
    for (let i = 0; i + step <= n.length; i += step) {
      if (step === 6) {
        for (let k = 0; k < 6; k += 2) add(rel ? x + n[i + k] : n[i + k], rel ? y + n[i + k + 1] : n[i + k + 1]);
        x = rel ? x + n[i + 4] : n[i + 4];
        y = rel ? y + n[i + 5] : n[i + 5];
      } else {
        x = rel ? x + n[i] : n[i];
        y = rel ? y + n[i + 1] : n[i + 1];
        add(x, y);
        if (cmd.toLowerCase() === "m" && i === 0) { sx = x; sy = y; }
      }
    }
  }
  return [x0, y0, x1, y1].map(Math.round);
}

function parse(file) {
  const t = fs.readFileSync(path.join(dir, file), "utf8");
  const vb = t.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  const fills = {};
  for (const m of t.matchAll(/\.(fil\d+)\s*\{fill:(#[0-9a-fA-F]{3,8})\}/g)) fills[m[1]] = m[2].toUpperCase();
  const shapes = [];
  for (const m of t.matchAll(/<path\s+class="(fil\d+)"\s+d="([^"]+)"/g)) {
    // نختصر المسار: إزالة الفراغات الزائدة فقط (دون تغيير الإحداثيات)
    shapes.push([fills[m[1]] || "#000000", m[2].replace(/\s+/g, " ").trim()]);
  }
  let box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [, d] of shapes) {
    const b = bbox(d);
    box = [Math.min(box[0], b[0]), Math.min(box[1], b[1]), Math.max(box[2], b[2]), Math.max(box[3], b[3])];
  }
  return { vb: [Math.round(+vb[1]), Math.round(+vb[2])], box, shapes };
}

const files = fs.readdirSync(dir).filter((f) => f.endsWith(".svg")).sort();
let src = `/**
 * أجزاء الشخصية الرئيسية — مولَّد من assets/character-svg/*.svg بالأمر: npm run gen:character
 * لا تعدّله يدويًا. كل جزء: vb = أبعاد اللوحة الأصلية، box = الإطار الضيق للجزء داخل اللوحة،
 * shapes = [لون التعبئة، مسار] بالترتيب من الخلف إلى الأمام (fill-rule: evenodd).
 * أغلب الأجزاء على لوحة ${"51500×72800"} بنفس الإحداثيات فتتراكب مباشرة؛
 * أجزاء الفم (jaw / madibular / maxilary / openMouth) على لوحة أخرى 39687×79375.
 */
export type Shape = readonly [fill: string, d: string];
export type CharPart = { vb: readonly [number, number]; box: readonly [number, number, number, number]; shapes: readonly Shape[] };

export const CHARACTER_PARTS = {
`;
for (const f of files) {
  const p = parse(f);
  src += `  ${camel(f.replace(".svg", ""))}: ${JSON.stringify(p)},\n`;
}
src += `} as const satisfies Record<string, CharPart>;

export type CharacterPartName = keyof typeof CHARACTER_PARTS;
export const CHARACTER_PART_NAMES = Object.keys(CHARACTER_PARTS) as CharacterPartName[];
`;
fs.writeFileSync(out, src);
console.log("character art:", files.length, "parts ->", path.relative(root, out), Math.round(src.length / 1024) + "KB");
