#!/usr/bin/env node
/**
 * إعداد التحديثات عبر الهواء (OTA) أثناء CI. تُشغَّل بعد checkout وقبل التثبيت والبناء.
 *
 * - runtimeVersion = بصمة الجزء الأصلي فقط (إضافات app.json + اعتماديات package.json + أيقونات/أصوات).
 *   تغيير JS/الشاشات لا يغيّرها ← يُنشر كتحديث OTA. تغيير أصلي (ودجت جديد، مكتبة، إذن) يغيّرها ← يُبنى APK جديد،
 *   وتبقى الـAPK القديمة بعيدة عن تحديثات لا تناسبها.
 * - بلا EXPO_PROJECT_ID: تُعطَّل التحديثات (يعمل التطبيق كما كان تمامًا).
 * - يكتب في GITHUB_OUTPUT: native=true|false (هل تغيّر الأصلي عن الإيداع السابق)، ota=true|false (هل OTA مفعّل).
 *
 * الاستعمال: node scripts/ota-config.mjs   (أو: node scripts/ota-config.mjs --print لطباعة البصمة فقط)
 */
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const NATIVE_ASSETS = ["assets/icon.png", "assets/adaptive-icon.png", "assets/notification-icon.png", "assets/sounds"];

/** بصمة الجزء الأصلي من نصّي app.json وpackage.json (+ ملفات الأصول إن وُجد مجلد) */
export function nativeFingerprint(appJsonText, pkgJsonText, assetsDir = null) {
  const app = JSON.parse(appJsonText);
  const e = { ...app.expo };
  delete e.version;
  delete e.runtimeVersion;
  delete e.updates;
  if (e.extra) {
    e.extra = { ...e.extra };
    delete e.extra.eas;
  }
  const pkg = JSON.parse(pkgJsonText);
  const h = createHash("sha1");
  h.update(JSON.stringify({ expo: e, deps: pkg.dependencies ?? {} }));
  if (assetsDir) {
    for (const rel of NATIVE_ASSETS) {
      const p = join(assetsDir, rel);
      if (!existsSync(p)) continue;
      const files = statSync(p).isDirectory() ? readdirSync(p).sort().map((f) => join(p, f)) : [p];
      for (const f of files) if (statSync(f).isFile()) h.update(f).update(readFileSync(f));
    }
  }
  return h.digest("hex").slice(0, 12);
}

function git(cmd) {
  try {
    return execSync(`git ${cmd}`, { stdio: ["ignore", "pipe", "ignore"] }).toString();
  } catch {
    return null;
  }
}

function main() {
  const appText = readFileSync("app.json", "utf8");
  const pkgText = readFileSync("package.json", "utf8");
  const now = nativeFingerprint(appText, pkgText, ".");
  if (process.argv.includes("--print")) return console.log(now);

  // الإيداع السابق: بصمته بنفس الصيغة. الأصول تُقارَن عبر git (إن تعذّر → نعدّه تغييرًا أصليًا)
  // الأساس: آخر إيداع قبل هذه الدفعة (github.event.before) كي لا يُفوَّت تغيير أصلي في إيداع وسطي؛ وإلا الإيداع السابق
  const before = (process.env.OTA_BASE || "").trim();
  const base = before && !/^0+$/.test(before) && git(`cat-file -e ${before}`) !== null ? before : "HEAD~1";
  const prevApp = git(`show ${base}:app.json`);
  const prevPkg = git(`show ${base}:package.json`);
  let native = true;
  if (prevApp && prevPkg) {
    const assetsChanged = git(`diff --name-only ${base} HEAD -- ${NATIVE_ASSETS.join(" ")}`);
    const prev = nativeFingerprint(prevApp, prevPkg, null);
    const cur = nativeFingerprint(appText, pkgText, null);
    native = prev !== cur || assetsChanged === null || assetsChanged.trim() !== "";
  }

  const app = JSON.parse(appText);
  app.expo.runtimeVersion = now;
  const id = (process.env.EXPO_PROJECT_ID || "").trim();
  if (id) {
    app.expo.updates = {
      url: `https://u.expo.dev/${id}`,
      enabled: true,
      checkAutomatically: "ON_LOAD",
      fallbackToCacheTimeout: 0,
      requestHeaders: { "expo-channel-name": "production" },
    };
    app.expo.extra = { ...(app.expo.extra ?? {}), eas: { ...(app.expo.extra?.eas ?? {}), projectId: id } };
  } else {
    app.expo.updates = { enabled: false };
  }
  writeFileSync("app.json", JSON.stringify(app, null, 2) + "\n");

  const out = `native=${native}\nota=${!!id}\nruntime=${now}\n`;
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, out);
  console.log(out.trim());
}

if (import.meta.url === `file://${process.argv[1]}`) main();
