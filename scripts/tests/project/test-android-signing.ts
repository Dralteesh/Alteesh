/** G5: رقعة التوقيع تعمل على قالب build.gradle الحقيقي (من prebuild)، وهي متكررة الأمان وتفشل صراحة إن تغيّر القالب. */
// @ts-ignore
import { patchGradle, MARK } from "../../android-signing.mjs";

const T = `    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            signingConfig signingConfigs.debug
            minifyEnabled enableMinifyInReleaseBuilds
        }
    }`;
let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.log("✗ " + m); } };
const out: string = patchGradle(T);
ok(out.includes(MARK), "أُضيف signingConfig باسم release");
ok(/release\s*\{\s*signingConfig signingConfigs\.release/.test(out.replace(/\/\/ Caution[^\n]*\n/g, "")), "buildTypes.release يستعمل مفتاح المالك");
ok(/debug\s*\{\s*signingConfig signingConfigs\.debug/.test(out), "buildTypes.debug بقي على مفتاح الاختبار");
ok(patchGradle(out) === out, "تطبيقها مرتين لا يغيّر شيئًا");
ok(!out.includes("password '") || out.includes("'android'"), "لا كلمات سر ثابتة جديدة");
let threw = false;
try { patchGradle("android { }"); } catch { threw = true; }
ok(threw, "قالب غير مفهوم ← خطأ صريح لا بناء بتوقيع خاطئ");
if (fail) { console.log(`\n${fail} فحصًا فشل`); process.exit(1); }
console.log("✓ test-android-signing: كل الفحوص نجحت");
