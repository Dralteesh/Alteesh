const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

// crypto-js يحاول require("crypto") (وحدة Node) داخل try/catch؛ نحوّلها إلى وحدة فارغة حتى لا تفشل الحزمة.
const upstream = config.resolver.resolveRequest;
// ويندوز (ويب): مكتبات هاتف بلا بديل ويب تُستبدل ببدائل فارغة؛ لا يمس الأندرويد
const path = require("path");
const WEB_STUB = path.join(__dirname, "src/web/stub.js");
const WEB_REPLACE = {
  "react-native-android-widget": WEB_STUB,
  "react-native-alarmageddon": WEB_STUB,
  "react-native-webview": WEB_STUB,
  "expo-background-task": WEB_STUB,
  "expo-task-manager": WEB_STUB,
  "expo-updates": WEB_STUB,
  "expo-intent-launcher": WEB_STUB,
  "expo-navigation-bar": WEB_STUB,
  "expo-local-authentication": WEB_STUB,
  "expo-secure-store": path.join(__dirname, "src/web/secureStoreStub.js"),
  "expo-file-system/legacy": path.join(__dirname, "src/web/fileSystemLegacy.js"),
  "expo-sharing": path.join(__dirname, "src/web/sharing.js"),
  "expo-document-picker": path.join(__dirname, "src/web/documentPicker.js"),
  "expo-print": path.join(__dirname, "src/web/print.js"),
  "expo-notifications": path.join(__dirname, "src/web/notificationsStub.js"),
  "@react-native-async-storage/async-storage": path.join(__dirname, "src/web/asyncStorage.js"),
};
config.resolver.resolveRequest = (context, moduleName, platform) => {
  // tslib: حزمة ESM تستورد نسخة UMD فتصير default غير معرّفة => "Cannot destructure property '__extends'"
  if (platform === "web" && moduleName === "tslib") {
    try {
      return { type: "sourceFile", filePath: path.join(path.dirname(require.resolve("tslib/package.json")), "tslib.es6.js") };
    } catch {}
  }
  if (platform === "web" && WEB_REPLACE[moduleName]) return { type: "sourceFile", filePath: WEB_REPLACE[moduleName] };
  if (moduleName === "crypto" && /node_modules[\\/]crypto-js[\\/]/.test(context.originModulePath)) {
    return { type: "empty" };
  }
  return (upstream ?? context.resolveRequest)(context, moduleName, platform);
};

// تعمية JavaScript: أسماء مختصرة حتى للمستوى الأعلى (أندرويد وويندوز)
config.transformer.minifierConfig = {
  ...config.transformer.minifierConfig,
  mangle: { ...config.transformer.minifierConfig?.mangle, toplevel: true },
};

module.exports = withNativeWind(config, { input: "./global.css" });
