// المرحلة 1: مفتاح التشفير في الذاكرة فقط. الحماية الحقيقية (safeStorage/DPAPI) في المرحلة 2.
const mem = new Map();
module.exports = {
  __esModule: true,
  getItemAsync: async (k) => mem.get(k) ?? null,
  setItemAsync: async (k, v) => void mem.set(k, v),
  deleteItemAsync: async (k) => void mem.delete(k),
  isAvailableAsync: async () => true,
  WHEN_UNLOCKED: 0, AFTER_FIRST_UNLOCK: 1, ALWAYS: 2, WHEN_UNLOCKED_THIS_DEVICE_ONLY: 3, AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 4, ALWAYS_THIS_DEVICE_ONLY: 5,
};
