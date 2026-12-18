import CryptoJS from "crypto-js";
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";

/**
 * تسريع native اختياري عبر react-native-quick-crypto لـ PBKDF2 وXChaCha20-Poly1305.
 * عند أول استعمال يُجرى فحص صحة (نتائج معروفة تُقارَن بالمكتبات JS)؛ إن فشل أي شيء (المكتبة غير موجودة، تغيّر الواجهة، نتيجة مختلفة)
 * يُعطَّل المسار native نهائيًا ويبقى الكود JS القديم يعمل كما كان. فلا يتغير شكل البيانات ولا النتائج أبدًا.
 */
type Q = any;
let q: Q | null | undefined; // undefined: لم تُفحص بعد، null: معطّلة
let pbkdfOk = false;
let aeadOk = false;

const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const fromHex = (h: string) => Uint8Array.from(h.match(/../g) ?? [], (x) => parseInt(x, 16));

function buf(q: Q, u: Uint8Array): any {
  const B = q.Buffer ?? (globalThis as any).Buffer;
  return B ? B.from(u) : u;
}

function rawPbkdf2(q: Q, password: string, saltHex: string, iter: number): string {
  const out = q.pbkdf2Sync(password, buf(q, fromHex(saltHex)), iter, 32, "sha256");
  return toHex(new Uint8Array(out));
}

function rawAead(q: Q, enc: boolean, key: Uint8Array, nonce: Uint8Array, aad: Uint8Array, data: Uint8Array): Uint8Array {
  if (enc) {
    const c = q.createCipheriv("xchacha20-poly1305", buf(q, key), buf(q, nonce), { authTagLength: 16 });
    c.setAAD(buf(q, aad));
    const a = new Uint8Array(c.update(buf(q, data)));
    const b = new Uint8Array(c.final());
    const tag = new Uint8Array(c.getAuthTag());
    const out = new Uint8Array(a.length + b.length + tag.length);
    out.set(a, 0);
    out.set(b, a.length);
    out.set(tag, a.length + b.length);
    return out;
  }
  const ct = data.subarray(0, data.length - 16);
  const tag = data.subarray(data.length - 16);
  const d = q.createDecipheriv("xchacha20-poly1305", buf(q, key), buf(q, nonce), { authTagLength: 16 });
  d.setAAD(buf(q, aad));
  d.setAuthTag(buf(q, tag));
  const a = new Uint8Array(d.update(buf(q, ct)));
  const b = new Uint8Array(d.final());
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

function load(): Q | null {
  if (q !== undefined) return q;
  q = null;
  try {
    const m: Q = require("react-native-quick-crypto");
    const lib: Q = m?.default?.pbkdf2Sync || m?.default?.createCipheriv ? { ...m, ...m.default } : m;
    try {
      const salt = "00112233445566778899aabbccddeeff";
      const ref = CryptoJS.PBKDF2("kat-pässword", CryptoJS.enc.Hex.parse(salt), { keySize: 8, iterations: 3, hasher: CryptoJS.algo.SHA256 }).toString();
      pbkdfOk = rawPbkdf2(lib, "kat-pässword", salt, 3) === ref;
    } catch {
      pbkdfOk = false;
    }
    try {
      const key = new Uint8Array(32).map((_, i) => i + 1);
      const nonce = new Uint8Array(24).map((_, i) => 200 - i);
      const aad = new Uint8Array([0x65, 0x6e, 0x63, 0x32]);
      const pt = new Uint8Array(1000).map((_, i) => (i * 7) & 255);
      const ref = xchacha20poly1305(key, nonce, aad).encrypt(pt);
      const mine = rawAead(lib, true, key, nonce, aad, pt);
      const back = rawAead(lib, false, key, nonce, aad, ref);
      aeadOk = toHex(mine) === toHex(ref) && toHex(back) === toHex(pt);
    } catch {
      aeadOk = false;
    }
    q = pbkdfOk || aeadOk ? lib : null;
  } catch {
    q = null;
  }
  return q;
}

/** PBKDF2-SHA256 → 32 بايت كـ hex، أو null إن لم يتوفر native سليم */
export function nativePbkdf2Hex(password: string, saltHex: string, iter: number): string | null {
  const l = load();
  if (!l || !pbkdfOk) return null;
  try {
    return rawPbkdf2(l, password, saltHex, iter);
  } catch {
    return null;
  }
}

export const nativePbkdf2Available = () => !!load() && pbkdfOk;

/** XChaCha20-Poly1305 native؛ null إن لم يتوفر أو فشل (يرجع المستدعي إلى noble ليقرر) */
export function nativeAead(enc: boolean, key: Uint8Array, nonce: Uint8Array, aad: Uint8Array, data: Uint8Array): Uint8Array | null {
  const l = load();
  if (!l || !aeadOk) return null;
  try {
    return rawAead(l, enc, key, nonce, aad, data);
  } catch {
    return null;
  }
}
