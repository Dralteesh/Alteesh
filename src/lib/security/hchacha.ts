/**
 * HChaCha20 (draft-irtf-cfrg-xchacha §2.2): يشتق مفتاحًا فرعيًا (32 بايت) من المفتاح وأول 16 بايت من nonce الـ24.
 * XChaCha20-Poly1305 = ChaCha20-Poly1305 (IETF) بالمفتاح الفرعي وnonce من 12 بايت: أربعة أصفار + آخر 8 بايت من nonce الـ24.
 * نحتاجه لنستعمل `chacha20-poly1305` الأصلي (OpenSSL، متوفر دائمًا في react-native-quick-crypto) بدل `xchacha20-poly1305` الذي يلزمه libsodium مفعَّلًا.
 * منطق نقي بلا اعتماديات؛ الناتج مطابق بايتًا ببايت لـ noble (يتحقق منه الفحص الذاتي في nativeCrypto.ts واختبار scripts/tests/security/test-hchacha.ts).
 */
const rotl = (x: number, n: number) => (x << n) | (x >>> (32 - n));

const le32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

export function hchacha20(key: Uint8Array, nonce16: Uint8Array): Uint8Array {
  if (key.length !== 32 || nonce16.length !== 16) throw new Error("bad hchacha input");
  const s = new Uint32Array(16);
  s[0] = 0x61707865;
  s[1] = 0x3320646e;
  s[2] = 0x79622d32;
  s[3] = 0x6b206574;
  for (let i = 0; i < 8; i++) s[4 + i] = le32(key, i * 4);
  for (let i = 0; i < 4; i++) s[12 + i] = le32(nonce16, i * 4);
  const qr = (a: number, b: number, c: number, d: number) => {
    s[a] = (s[a] + s[b]) | 0;
    s[d] = rotl(s[d] ^ s[a], 16);
    s[c] = (s[c] + s[d]) | 0;
    s[b] = rotl(s[b] ^ s[c], 12);
    s[a] = (s[a] + s[b]) | 0;
    s[d] = rotl(s[d] ^ s[a], 8);
    s[c] = (s[c] + s[d]) | 0;
    s[b] = rotl(s[b] ^ s[c], 7);
  };
  for (let r = 0; r < 10; r++) {
    qr(0, 4, 8, 12);
    qr(1, 5, 9, 13);
    qr(2, 6, 10, 14);
    qr(3, 7, 11, 15);
    qr(0, 5, 10, 15);
    qr(1, 6, 11, 12);
    qr(2, 7, 8, 13);
    qr(3, 4, 9, 14);
  }
  const out = new Uint8Array(32);
  const idx = [0, 1, 2, 3, 12, 13, 14, 15];
  for (let i = 0; i < 8; i++) {
    const v = s[idx[i]];
    out[i * 4] = v & 255;
    out[i * 4 + 1] = (v >>> 8) & 255;
    out[i * 4 + 2] = (v >>> 16) & 255;
    out[i * 4 + 3] = (v >>> 24) & 255;
  }
  return out;
}

/** مفتاح فرعي + nonce من 12 بايت لـ ChaCha20-Poly1305 المكافئ لـ XChaCha20-Poly1305 */
export function xchachaToChacha(key: Uint8Array, nonce24: Uint8Array): { key: Uint8Array; nonce: Uint8Array } {
  if (nonce24.length !== 24) throw new Error("bad nonce");
  const nonce = new Uint8Array(12);
  nonce.set(nonce24.subarray(16), 4);
  return { key: hchacha20(key, nonce24.subarray(0, 16)), nonce };
}
