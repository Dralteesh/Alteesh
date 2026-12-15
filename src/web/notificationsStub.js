// ويندوز (المرحلة 1–3): لا إشعارات بعد. الواجهة تعمل دون أخطاء، والإشعارات الحقيقية مرحلة لاحقة (Notification من Electron).
const denied = { status: "denied", granted: false, canAskAgain: false, expires: "never" };
const enums = new Proxy({}, { get: (_t, k) => (k === "__esModule" ? undefined : String(k)) });
const impl = {
  getPermissionsAsync: async () => denied,
  requestPermissionsAsync: async () => denied,
  getAllScheduledNotificationsAsync: async () => [],
  getLastNotificationResponseAsync: async () => null,
  getLastNotificationResponse: () => null,
  scheduleNotificationAsync: async () => "web-noop",
  addNotificationResponseReceivedListener: () => ({ remove() {} }),
  addNotificationReceivedListener: () => ({ remove() {} }),
};
module.exports = new Proxy(
  { __esModule: true },
  {
    get: (t, k) => {
      if (k in t) return t[k];
      if (typeof k !== "string" || k === "then") return undefined;
      if (k === "default") return module.exports;
      if (k in impl) return impl[k];
      return /^[A-Z]/.test(k) ? enums : async () => undefined;
    },
  },
);
