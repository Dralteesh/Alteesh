// G5: توقيع APK الإصدار بمفتاح المالك الثابت بدل مفتاح الاختبار العام.
// يعمل بعد `expo prebuild`. إن غابت الأسرار لا يغيّر شيئًا (يبقى التوقيع كما هو اليوم) ويطبع تحذيرًا.
// الأسرار (GitHub ← Settings ← Secrets): ANDROID_KEYSTORE_BASE64 و ANDROID_KEYSTORE_PASSWORD و ANDROID_KEY_ALIAS و ANDROID_KEY_PASSWORD.
import { readFileSync, writeFileSync } from "node:fs";

export const MARK = "// dp-release-signing";

/** يحوّل نص build.gradle المولَّد: يضيف signingConfig باسم release ويجعل buildTypes.release يستعمله. يرمي خطأ إن تغيّر القالب. */
export function patchGradle(src) {
  if (src.includes(MARK)) return src; // مطبَّق سابقًا
  const sc = /signingConfigs\s*\{\s*debug\s*\{[^}]*\}/s.exec(src);
  if (!sc) throw new Error("لم أجد signingConfigs.debug في build.gradle: تغيّر القالب");
  const release = `
        release { ${MARK}
            storeFile file(System.getenv("DP_KEYSTORE_PATH"))
            storePassword System.getenv("DP_KEYSTORE_PASSWORD")
            keyAlias System.getenv("DP_KEY_ALIAS")
            keyPassword System.getenv("DP_KEY_PASSWORD")
        }`;
  let out = src.slice(0, sc.index + sc[0].length) + release + src.slice(sc.index + sc[0].length);
  const rel = /(buildTypes\s*\{.*?release\s*\{[^}]*?)signingConfig\s+signingConfigs\.debug/s;
  if (!rel.test(out)) throw new Error("لم أجد signingConfig داخل buildTypes.release: تغيّر القالب");
  out = out.replace(rel, "$1signingConfig signingConfigs.release");
  return out;
}

if (process.argv[1] && process.argv[1].endsWith("android-signing.mjs")) {
  const need = ["DP_KEYSTORE_PATH", "DP_KEYSTORE_PASSWORD", "DP_KEY_ALIAS", "DP_KEY_PASSWORD"];
  const missing = need.filter((k) => !process.env[k]);
  if (missing.length) {
    console.log("⚠ مفتاح التوقيع غير مضبوط (" + missing.join(", ") + "): سيُوقَّع APK بمفتاح الاختبار العام. للإطلاق اتبع docs/SIGNING-AR.md");
    process.exit(0);
  }
  const f = "android/app/build.gradle";
  writeFileSync(f, patchGradle(readFileSync(f, "utf8")));
  console.log("✓ سيُوقَّع APK بمفتاح المالك");
}
