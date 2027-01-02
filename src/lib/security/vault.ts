import CryptoJS from "crypto-js";
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { nativeAead } from "@/lib/security/nativeCrypto";

/**
 * تشفير نصوص التخزين المحلي (منطق نقي: العشوائية تُمرَّر من الخارج).
 * المفتاح الرئيسي (32 بايت hex) ← مفتاحا تشفير وتوثيق، ثم AES-256-CBC + HMAC-SHA256 (تشفير ثم توثيق).
 * الصيغة: enc1:<iv hex>.<ciphertext base64>.<mac hex>
 *
 * enc2 (الأسرع بكثير على Hermes، ويُكتب به الآن): XChaCha20-Poly1305 (مكتبة noble المدقَّقة)، مفتاح مشتق HMAC("enc2", master):
 * enc2:<nonce hex 48>.<(ciphertext+tag) base64>. كان AES في CryptoJS يحجب خيط JS عدة ثوانٍ لكل كتابة عند مئات المرضى.
 * `open` يقرأ الصيغتين، فتبقى البيانات القديمة (enc1) مقروءة ثم تُعاد كتابتها enc2 عند أول حفظ.
 */
export const VAULT_PREFIX = "enc1:";
export const VAULT2_PREFIX = "enc2:";

const cache = new Map<string, { enc: CryptoJS.lib.WordArray; mac: CryptoJS.lib.WordArray }>();

function subkeys(masterHex: string) {
  let k = cache.get(masterHex);
  if (!k) {
    const master = CryptoJS.enc.Hex.parse(masterHex);
    k = { enc: CryptoJS.HmacSHA256("enc", master), mac: CryptoJS.HmacSHA256("mac", master) };
    cache.set(masterHex, k);
  }
  return k;
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export const isSealed = (raw: string) => raw.startsWith(VAULT_PREFIX) || raw.startsWith(VAULT2_PREFIX);

export function seal(plain: string, masterHex: string, ivHex: string): string {
  const k = subkeys(masterHex);
  const ct = CryptoJS.AES.encrypt(plain, k.enc, { iv: CryptoJS.enc.Hex.parse(ivHex), mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7 }).ciphertext.toString(
    CryptoJS.enc.Base64,
  );
  const mac = CryptoJS.HmacSHA256(`${ivHex}.${ct}`, k.mac).toString();
  return `${VAULT_PREFIX}${ivHex}.${ct}.${mac}`;
}

// ───────────── enc2 ─────────────

const key2Cache = new Map<string, Uint8Array>();
const AAD2 = new Uint8Array([0x65, 0x6e, 0x63, 0x32]); // "enc2": يربط النص المشفّر باسم الصيغة

function hexToBytes(h: string): Uint8Array {
  if (h.length % 2 || /[^0-9a-f]/i.test(h)) throw new Error("bad hex");
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
  return out;
}

function key2(masterHex: string): Uint8Array {
  let k = key2Cache.get(masterHex);
  if (!k) {
    k = hexToBytes(CryptoJS.HmacSHA256("enc2", CryptoJS.enc.Hex.parse(masterHex)).toString());
    key2Cache.set(masterHex, k);
  }
  return k;
}

/** UTF-8 يدويًا (لا نعتمد على TextEncoder/TextDecoder في كل بيئات Hermes). الأحرف المنفردة من زوج بديل تُرمَّز 3 بايت وتعود كما هي */
export function utf8Encode(str: string): Uint8Array {
  const out = new Uint8Array(str.length * 3);
  let n = 0;
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c < 0x80) out[n++] = c;
    else if (c < 0x800) {
      out[n++] = 0xc0 | (c >> 6);
      out[n++] = 0x80 | (c & 63);
    } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length && (str.charCodeAt(i + 1) & 0xfc00) === 0xdc00) {
      c = 0x10000 + ((c & 0x3ff) << 10) + (str.charCodeAt(++i) & 0x3ff);
      out[n++] = 0xf0 | (c >> 18);
      out[n++] = 0x80 | ((c >> 12) & 63);
      out[n++] = 0x80 | ((c >> 6) & 63);
      out[n++] = 0x80 | (c & 63);
    } else {
      out[n++] = 0xe0 | (c >> 12);
      out[n++] = 0x80 | ((c >> 6) & 63);
      out[n++] = 0x80 | (c & 63);
    }
  }
  return out.subarray(0, n);
}

/** TextDecoder الأصلي إن وُجد (أسرع بكثير)؛ أي ناتج فيه U+FFFD (بايتات تالفة أو حرف بديل منفرد) يُعاد فكّه بالمسار JS ليبقى السلوك مطابقًا */
export function utf8Decode(b: Uint8Array): string {
  if (typeof TextDecoder === "function" && b.length > 2048) {
    try {
      const s = new TextDecoder("utf-8").decode(b);
      if (s.indexOf("\uFFFD") < 0) return s;
    } catch {}
  }
  return utf8DecodeJs(b);
}

export function utf8DecodeJs(b: Uint8Array): string {
  // مخزن Uint16Array ثابت بدل مصفوفة عادية تكبر: أقل تخصيصًا وأسرع على Hermes. السلوك مطابق حرفيًا للنسخة السابقة حتى مع البايتات التالفة
  // (القراءة بعد النهاية تعطي undefined فتصير 0 بعد `& 63`، وقيم الوحدات تُقتطع mod 65536 كما في fromCharCode)
  const n = b.length;
  const parts: string[] = [];
  const buf = new Uint16Array(8194); // أقصى ما تضيفه دورة واحدة وحدتان فوق حد التفريغ 8192
  let pos = 0;
  let i = 0;
  while (i < n) {
    const c = b[i++];
    if (c < 0x80) buf[pos++] = c;
    else if (c < 0xe0) buf[pos++] = ((c & 0x1f) << 6) | (b[i++] & 63);
    else if (c < 0xf0) buf[pos++] = ((c & 0x0f) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
    else {
      const v = (((c & 0x07) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63)) - 0x10000;
      buf[pos++] = 0xd800 + (v >> 10);
      buf[pos++] = 0xdc00 + (v & 0x3ff);
    }
    if (pos >= 8192) {
      parts.push(String.fromCharCode.apply(null, buf.subarray(0, pos) as unknown as number[]));
      pos = 0;
    }
  }
  if (pos) parts.push(String.fromCharCode.apply(null, buf.subarray(0, pos) as unknown as number[]));
  return parts.length === 1 ? parts[0] : parts.join("");
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_REV = (() => {
  const m = new Int16Array(128).fill(-1);
  for (let i = 0; i < 64; i++) m[B64.charCodeAt(i)] = i;
  return m;
})();

/** base64: btoa الأصلي إن وُجد (أسرع)، وإلا حلقة JS. `force` للاختبار */
export function b64Encode(b: Uint8Array, forceJs = false): string {
  if (!forceJs && typeof btoa === "function") {
    const parts: string[] = [];
    for (let i = 0; i < b.length; i += 8190) parts.push(String.fromCharCode.apply(null, b.subarray(i, i + 8190) as unknown as number[]));
    return btoa(parts.join(""));
  }
  const out: string[] = [];
  let chunk = "";
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    chunk += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < b.length ? B64[(n >> 6) & 63] : "=") + (i + 2 < b.length ? B64[n & 63] : "=");
    if (chunk.length >= 8192) {
      out.push(chunk);
      chunk = "";
    }
  }
  out.push(chunk);
  return out.join("");
}

export function b64Decode(s: string, forceJs = false): Uint8Array {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s) || s.length % 4) throw new Error("bad base64");
  if (!forceJs && typeof atob === "function") {
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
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

/** تشفير enc2: nonce من 24 بايت (48 خانة hex) عشوائي يُمرَّر من الخارج */
export function sealFast(plain: string, masterHex: string, nonceHex: string): string {
  const nonce = hexToBytes(nonceHex);
  if (nonce.length !== 24) throw new Error("bad nonce");
  const k = key2(masterHex);
  const pt = utf8Encode(plain);
  const ct = nativeAead(true, k, nonce, AAD2, pt) ?? xchacha20poly1305(k, nonce, AAD2).encrypt(pt);
  return `${VAULT2_PREFIX}${nonceHex}.${b64Encode(ct)}`;
}

/** مستقبِل اختياري لأزمنة مراحل الفك (للقياس فقط؛ لا يغيّر النتيجة) */
export type PhaseRec = (label: string, ms: number) => void;

function open2(sealed: string, masterHex: string, rec?: PhaseRec): string {
  const [nonceHex, ct] = sealed.slice(VAULT2_PREFIX.length).split(".");
  if (!nonceHex || !ct) throw new Error("bad format");
  const nonce = hexToBytes(nonceHex);
  if (nonce.length !== 24) throw new Error("bad format");
  let pt: Uint8Array;
  try {
    const t0 = Date.now();
    const bytes = b64Decode(ct);
    const t1 = Date.now();
    const k = key2(masterHex);
    // native أولًا؛ إن فشل لأي سبب (بما فيه توثيق خاطئ) يقرر noble النتيجة النهائية
    pt = nativeAead(false, k, nonce, AAD2, bytes) ?? xchacha20poly1305(k, nonce, AAD2).decrypt(bytes);
    rec?.("base64", t1 - t0);
    rec?.("XChaCha", Date.now() - t1);
  } catch {
    throw new Error("bad mac");
  }
  const t2 = Date.now();
  const out = utf8Decode(pt);
  rec?.("UTF-8", Date.now() - t2);
  return out;
}

/** يرمي خطأً إن كان التوثيق أو فك التشفير فاشلًا (مفتاح خاطئ أو بيانات تالفة) */
export function open(sealed: string, masterHex: string, rec?: PhaseRec): string {
  if (!isSealed(sealed)) throw new Error("not sealed");
  if (sealed.startsWith(VAULT2_PREFIX)) return open2(sealed, masterHex, rec);
  const [iv, ct, mac] = sealed.slice(VAULT_PREFIX.length).split(".");
  if (!iv || !ct || !mac) throw new Error("bad format");
  const k = subkeys(masterHex);
  const t0 = Date.now();
  const expect = CryptoJS.HmacSHA256(`${iv}.${ct}`, k.mac).toString();
  if (!safeEqual(expect, mac)) throw new Error("bad mac");
  rec?.("HMAC", Date.now() - t0);
  const t1 = Date.now();
  const dec = CryptoJS.AES.decrypt(CryptoJS.lib.CipherParams.create({ ciphertext: CryptoJS.enc.Base64.parse(ct) }), k.enc, {
    iv: CryptoJS.enc.Hex.parse(iv),
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });
  const out = dec.toString(CryptoJS.enc.Utf8);
  rec?.("AES-CBC", Date.now() - t1);
  return out;
}
