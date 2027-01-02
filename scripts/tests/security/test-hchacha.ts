/**
 * HChaCha20 + مكافئ XChaCha20-Poly1305 عبر chacha20-poly1305 (يُستعمل مع المحرك الأصلي): npx --yes tsx scripts/tests/security/test-hchacha.ts
 * المراجع: متجهات draft-irtf-cfrg-xchacha (§2.2.1 و A.3.1). والتحقق من الجهة الأخرى بـ chacha20-poly1305 في Node (OpenSSL).
 * لا يحتاج `npm install`.
 */
import { createCipheriv, createDecipheriv, randomBytes } from "crypto";
import { hchacha20, xchachaToChacha } from "../../../src/lib/security/hchacha";

let failed = 0;
const hex = (b: Uint8Array) => Buffer.from(b).toString("hex");
const eq = (name: string, got: string, want: string) => {
  const ok = got === want;
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${got}\n    want: ${want}`}`);
};

const key = Uint8Array.from({ length: 32 }, (_, i) => i);
const n16 = Uint8Array.from(Buffer.from("000000090000004a0000000031415927", "hex"));
eq("HChaCha20 (draft §2.2.1)", hex(hchacha20(key, n16)), "82413b4227b27bfed30e42508a877d73a0f9e4d58a74a853c12ec41326d3ecdc");

// A.3.1
const k = Uint8Array.from(Buffer.from("808182838485868788898a8b8c8d8e8f909192939495969798999a9b9c9d9e9f", "hex"));
const nonce = Uint8Array.from(Buffer.from("404142434445464748494a4b4c4d4e4f5051525354555657", "hex"));
const aad = Buffer.from("50515253c0c1c2c3c4c5c6c7", "hex");
const pt = Buffer.from("4c616469657320616e642047656e746c656d656e206f662074686520636c617373206f66202739393a204966204920636f756c64206f6666657220796f75206f6e6c79206f6e652074697020666f7220746865206675747572652c2073756e73637265656e20776f756c642062652069742e", "hex");
const want = "bd6d179d3e83d43b9576579493c0e939572a1700252bfaccbed2902c21396cbb731c7f1b0b4aa6440bf3a82f4eda7e39ae64c6708c54c216cb96b72e1213b4522f8c9ba40db5d945b11b69b982c1bb9e3f3fac2bc369488f76b2383565d3fff921f9664c97637da9768812f615c68b13b52ec0875924c1c7987947deafd8780acf49";

const sub = xchachaToChacha(k, nonce);
const c = createCipheriv("chacha20-poly1305", sub.key, sub.nonce, { authTagLength: 16 });
c.setAAD(aad);
const ct = Buffer.concat([c.update(pt), c.final()]);
eq("XChaCha AEAD (draft A.3.1) عبر chacha20-poly1305", Buffer.concat([ct, c.getAuthTag()]).toString("hex"), want);

// ذهابًا وإيابًا بمفاتيح عشوائية وأحجام مختلفة
for (const n of [0, 1, 15, 16, 17, 64, 1000, 65537]) {
  const kk = randomBytes(32), nn = randomBytes(24), dd = randomBytes(4), pp = randomBytes(n);
  const s = xchachaToChacha(kk, nn);
  const e = createCipheriv("chacha20-poly1305", s.key, s.nonce, { authTagLength: 16 });
  e.setAAD(dd);
  const cc = Buffer.concat([e.update(pp), e.final()]);
  const tag = e.getAuthTag();
  const d = createDecipheriv("chacha20-poly1305", s.key, s.nonce, { authTagLength: 16 });
  d.setAAD(dd);
  d.setAuthTag(tag);
  eq(`roundtrip ${n}`, Buffer.concat([d.update(cc), d.final()]).toString("hex"), pp.toString("hex"));
}
console.log(failed ? `\n${failed} فشل` : "\nكل الفحوص نجحت");
process.exit(failed ? 1 : 0);
