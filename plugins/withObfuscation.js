// يفعّل R8 (تعمية الجزء الأصلي) في نسخة أندرويد. للتراجع: احذف "./plugins/withObfuscation" من app.json.
const { withGradleProperties, withDangerousMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

const KEEP = `
# dp: أجزاء تُستدعى بالاسم، تعميتها تكسر المنبّه والودجت
-keep class com.rnalarmmodule.** { *; }
-keep class com.reactnativeandroidwidget.** { *; }
-keep class com.doctorplanner.app.** { *; }
`;

module.exports = (config) => {
  config = withGradleProperties(config, (c) => {
    const key = "android.enableMinifyInReleaseBuilds";
    c.modResults = c.modResults.filter((p) => p.key !== key);
    c.modResults.push({ type: "property", key, value: "true" });
    return c;
  });
  return withDangerousMod(config, [
    "android",
    async (c) => {
      const f = path.join(c.modRequest.platformProjectRoot, "app", "proguard-rules.pro");
      const s = fs.readFileSync(f, "utf8");
      if (!s.includes("# dp:")) fs.writeFileSync(f, s + KEEP);
      return c;
    },
  ]);
};
