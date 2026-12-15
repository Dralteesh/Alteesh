// ويندوز: المفتاح الرئيسي محفوظ مشفّرًا بحماية ويندوز (DPAPI عبر safeStorage) في العملية الرئيسية.
// خارج Electron يعود إلى الذاكرة فقط.
const mem = new Map();
const sec = () => globalThis.planner && globalThis.planner.secret;
module.exports = {
  __esModule: true,
  getItemAsync: async (k) => (sec() ? sec().get(k) : mem.get(k) ?? null),
  setItemAsync: async (k, v) => (sec() ? sec().set(k, v) : void mem.set(k, v)),
  deleteItemAsync: async (k) => (sec() ? sec().delete(k) : void mem.delete(k)),
  isAvailableAsync: async () => true,
  WHEN_UNLOCKED: 0, AFTER_FIRST_UNLOCK: 1, ALWAYS: 2, WHEN_UNLOCKED_THIS_DEVICE_ONLY: 3, AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 4, ALWAYS_THIS_DEVICE_ONLY: 5,
};
