// ويندوز: التذكيرات تُجدول عبر جسر الإشعارات في العملية الرئيسية (desktop/notifier.js) وتُعرض كإشعارات ويندوز.
// خارج Electron (متصفح/تطوير) لا شيء يُعرض والواجهة تعمل بلا أخطاء.
const bridge = () => globalThis.planner && globalThis.planner.notify;
const granted = () => ({ status: bridge() ? "granted" : "denied", granted: !!bridge(), canAskAgain: false, expires: "never" });
const enums = new Proxy({}, { get: (_t, k) => (k === "__esModule" ? undefined : String(k)) });
const atOf = (t) => {
  if (!t) return Date.now();
  if (t instanceof Date || typeof t === "number") return +new Date(t);
  if (t.date != null) return +new Date(t.date);
  if (typeof t.seconds === "number") return Date.now() + t.seconds * 1000;
  return Date.now();
};
const impl = {
  getPermissionsAsync: async () => granted(),
  requestPermissionsAsync: async () => granted(),
  getAllScheduledNotificationsAsync: async () => {
    const b = bridge();
    if (!b) return [];
    return (await b.list()).map((i) => ({ identifier: i.id, content: { title: i.title, body: i.body, data: i.data ? JSON.parse(i.data) : {} }, trigger: { type: "date", value: i.at } }));
  },
  scheduleNotificationAsync: async (req) => {
    const id = (req && req.identifier) || `n-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const b = bridge();
    if (!b) return id;
    const c = (req && req.content) || {};
    await b.schedule({ id, title: String(c.title ?? ""), body: String(c.body ?? ""), at: atOf(req && req.trigger), data: c.data ? JSON.stringify(c.data) : undefined });
    return id;
  },
  cancelScheduledNotificationAsync: async (id) => {
    const b = bridge();
    if (b) await b.cancel(String(id));
  },
  cancelAllScheduledNotificationsAsync: async () => {
    const b = bridge();
    if (b) await b.cancelAll();
  },
  getLastNotificationResponseAsync: async () => null,
  getLastNotificationResponse: () => null,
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
