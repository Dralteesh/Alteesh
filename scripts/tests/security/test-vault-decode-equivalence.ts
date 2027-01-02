/**
 * بند 8ب: فك UTF-8 في `vault.ts` أُعيدت كتابته للسرعة، ويجب أن تطابق نتيجته النسخة السابقة حرفيًا (وbase64 يُفحص حارسًا لعدم تغيّره).
 * هنا نسخ «مجمّدة» من الدالتين القديمتين كمرجع، ونقارن بما في الكود الآن على بيانات عشوائية وحدّية وحقيقية (حتى البايتات التالفة).
 * npx --yes tsx scripts/tests/security/test-vault-decode-equivalence.ts
 */
import { b64Decode, b64Encode, utf8Decode, utf8Encode } from "../../../src/lib/security/vault";
import { makeDemoBackup } from "../../demo-data";

// ── المرجع المجمَّد (نسخ حرفية من الكود السابق؛ لا تُعدَّل) ──
function refUtf8Decode(b: Uint8Array): string {
  const parts: string[] = [];
  let units: number[] = [];
  const flush = () => {
    if (units.length) {
      parts.push(String.fromCharCode.apply(null, units as unknown as number[]));
      units = [];
    }
  };
  for (let i = 0; i < b.length; ) {
    const c = b[i++];
    if (c < 0x80) units.push(c);
    else if (c < 0xe0) units.push(((c & 0x1f) << 6) | (b[i++] & 63));
    else if (c < 0xf0) {
      units.push(((c & 0x0f) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63));
    } else {
      const cp = ((c & 0x07) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
      const v = cp - 0x10000;
      units.push(0xd800 + (v >> 10), 0xdc00 + (v & 0x3ff));
    }
    if (units.length >= 8192) flush();
  }
  flush();
  return parts.join("");
}
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_REV = (() => {
  const m = new Int16Array(128).fill(-1);
  for (let i = 0; i < 64; i++) m[B64.charCodeAt(i)] = i;
  return m;
})();
function refB64DecodeJs(s: string): Uint8Array {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s) || s.length % 4) throw new Error("bad base64");
  const pad = s.endsWith("==") ? 2 : s.endsWith("=") ? 1 : 0;
  const out = new Uint8Array((s.length / 4) * 3 - pad);
  let n = 0;
  for (let i = 0; i < s.length; i += 4) {
    const v = (B64_REV[s.charCodeAt(i)] << 18) | (B64_REV[s.charCodeAt(i + 1)] << 12) | ((B64_REV[s.charCodeAt(i + 2)] & 63) << 6) | (B64_REV[s.charCodeAt(i + 3)] & 63);
    if (n < out.length) out[n++] = (v >> 16) & 255;
    if (n < out.length) out[n++] = (v >> 8) & 255;
    if (n < out.length) out[n++] = v & 255;
  }
  return out;
}

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};
let seed = 12345;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const sameBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);

// ── UTF-8: نصوص حقيقية ──
const texts = ["", "a", "مريض: أحمد — 16", "😀🦷 emoji", "x".repeat(8191), "x".repeat(8192), "x".repeat(8193), "😀".repeat(5000), "ض".repeat(9000), "\ud800", "a\udc00b", "\ud83d", JSON.stringify(makeDemoBackup(600, 7))];
let allSame = true;
for (const t of texts) {
  const bytes = utf8Encode(t);
  if (utf8Decode(bytes) !== refUtf8Decode(bytes) || utf8Decode(bytes) !== t) allSame = false;
}
ok(`UTF-8: ${texts.length} نصًا حقيقيًا (منها حدود 8192 وأزواج بديلة ومنفردة وديمو 600 مريض) ≡ المرجع ≡ الأصل`, allSame);

// ── UTF-8: بايتات عشوائية تالفة (أي تسلسل) ──
let bad = 0;
for (let k = 0; k < 4000; k++) {
  const len = Math.floor(rnd() * 40);
  const b = new Uint8Array(len).map(() => (rnd() < 0.5 ? Math.floor(rnd() * 256) : 0x80 + Math.floor(rnd() * 128)));
  if (utf8Decode(b) !== refUtf8Decode(b)) bad++;
}
for (let k = 0; k < 30; k++) {
  const b = new Uint8Array(20000 + Math.floor(rnd() * 5000)).map(() => Math.floor(rnd() * 256));
  if (utf8Decode(b) !== refUtf8Decode(b)) bad++;
}
ok("UTF-8: 4030 تسلسل بايتات عشوائي/تالف (قصير وطويل، قطع في آخر تسلسل) ≡ المرجع", bad === 0);
let every = true;
for (let c = 0; c < 256; c++) for (const tail of [[], [1], [200], [255, 255, 255]]) {
  const b = new Uint8Array([c, ...tail]);
  if (utf8Decode(b) !== refUtf8Decode(b)) every = false;
}
ok("UTF-8: كل بايت أول (0..255) مع ذيول قصيرة ومقطوعة ≡ المرجع", every);

// ── base64 (مسار JS الذي نعدّله، ومسار atob الأصلي) ──
let b64bad = 0;
for (let len = 0; len < 200; len++) {
  const b = new Uint8Array(len).map(() => Math.floor(rnd() * 256));
  const s = b64Encode(b, true);
  if (!sameBytes(b64Decode(s, true), refB64DecodeJs(s)) || !sameBytes(b64Decode(s, true), b) || !sameBytes(b64Decode(s), b)) b64bad++;
}
for (const len of [8190, 8191, 8192, 100000, 1381000]) {
  const b = new Uint8Array(len).map(() => Math.floor(rnd() * 256));
  const s = b64Encode(b, true);
  if (!sameBytes(b64Decode(s, true), refB64DecodeJs(s)) || !sameBytes(b64Decode(s, true), b)) b64bad++;
}
ok("base64: أطوال 0..199 وحتى 1.38 مليون بايت (كل أنواع الحشو) ≡ المرجع ≡ الأصل", b64bad === 0);
const rejects = ["A", "AA=", "====", "A===", "AB=C", "AAA", "AA==AA==", "ا", "AA=\n", " AAAA"];
let rej = true;
for (const s of rejects) {
  let a = "", r = "";
  try { b64Decode(s, true); a = "ok"; } catch { a = "throw"; }
  try { refB64DecodeJs(s); r = "ok"; } catch { r = "throw"; }
  if (a !== r) rej = false;
}
ok("base64: المدخلات المرفوضة تُرفض كما في المرجع", rej);

// ── سرعة (إرشادية فقط: Node غير Hermes) ──
const big = utf8Encode(JSON.stringify(makeDemoBackup(600, 7)));
const bigB64 = b64Encode(big, true);
const time = (f: () => void) => { f(); const t = process.hrtime.bigint(); for (let i = 0; i < 5; i++) f(); return Number(process.hrtime.bigint() - t) / 5e6; };
console.log(`حجم الاختبار ${(big.length / 1024).toFixed(0)}ك`);
console.log(`UTF-8  قديم ${time(() => refUtf8Decode(big)).toFixed(1)}ms ← جديد ${time(() => utf8Decode(big)).toFixed(1)}ms`);
console.log(`base64 قديم ${time(() => refB64DecodeJs(bigB64)).toFixed(1)}ms ← جديد ${time(() => b64Decode(bigB64, true)).toFixed(1)}ms (مسار JS)`);

if (failed) {
  console.log(`\n${failed} فشل`);
  process.exit(1);
}
console.log("\nكل الفحوص نجحت");
