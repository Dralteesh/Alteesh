module.exports = function (api) {
  // الويب (ويندوز) فقط: zustand 5 يستعمل import.meta وهو يكسر حزمة الويب فتظهر شاشة بيضاء.
  // الشرط على المنصة حتى لا يتغيّر شيء في بناء الأندرويد.
  const isWeb = api.caller((c) => !!c && c.platform === "web");
  api.cache.using(() => isWeb);
  return {
    presets: [
      ["babel-preset-expo", { jsxImportSource: "nativewind", ...(isWeb ? { unstable_transformImportMeta: true } : {}) }],
      "nativewind/babel",
    ],
  };
};
