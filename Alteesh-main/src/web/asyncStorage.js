// ويندوز (الويب): بديل @react-native-async-storage يحفظ على قرص الكمبيوتر عبر جسر kv (مثل بقية البيانات)
// بدل localStorage: فيدخل في النسخ الاحتياطي الدوري والمشفّر ويُستعاد معه، ولا يضيع بمسح بيانات المتصفح.
// المفاتيح بالبادئة «as:». ما كان محفوظًا قديمًا في localStorage يُنقل عند أول قراءة ثم يُحذف منه.
// خارج Electron (متصفح/تطوير) أو لمفتاح غير مسموح به: localStorage كما كان.
const KEY_OK = /^[A-Za-z0-9_.:\-]{1,196}$/;
const PREFIX = "as:";
const bridge = () => {
  const b = globalThis.planner && globalThis.planner.kv;
  return b && typeof b.get === "function" ? b : null;
};
const ls = () => {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
};
const lsGet = (k) => {
  try {
    const s = ls();
    return s ? s.getItem(k) : null;
  } catch {
    return null;
  }
};
const lsSet = (k, v) => {
  try {
    const s = ls();
    if (s) s.setItem(k, v);
  } catch {}
};
const lsDel = (k) => {
  try {
    const s = ls();
    if (s) s.removeItem(k);
  } catch {}
};
const viaKv = (k) => !!bridge() && typeof k === "string" && KEY_OK.test(k);

async function getItem(k) {
  if (!viaKv(k)) return lsGet(k);
  const b = bridge();
  const v = await b.get(PREFIX + k);
  if (v !== null && v !== undefined) return v;
  const legacy = lsGet(k);
  if (legacy === null) return null;
  await b.set(PREFIX + k, legacy); // إن فشل الحفظ يبقى القديم ولا يُحذف
  lsDel(k);
  return legacy;
}
async function setItem(k, v) {
  const s = String(v);
  if (!viaKv(k)) return lsSet(k, s);
  await bridge().set(PREFIX + k, s);
  lsDel(k); // كي لا يعود القديم بعد الحذف
}
async function removeItem(k) {
  if (viaKv(k)) await bridge().remove(PREFIX + k);
  lsDel(k);
}
async function mergeItem(k, v) {
  const cur = await getItem(k);
  let base = {};
  try {
    base = cur ? JSON.parse(cur) : {};
  } catch {}
  await setItem(k, JSON.stringify({ ...base, ...JSON.parse(v) }));
}

const AsyncStorage = {
  getItem,
  setItem,
  removeItem,
  mergeItem,
  multiGet: async (keys) => Promise.all(keys.map(async (k) => [k, await getItem(k)])),
  multiSet: async (pairs) => {
    for (const [k, v] of pairs) await setItem(k, v);
  },
  multiRemove: async (keys) => {
    for (const k of keys) await removeItem(k);
  },
  // جسر kv لا يسرد المفاتيح؛ لا يستعمل التطبيق هذه الدوال، وتُرجع ما في localStorage فقط
  getAllKeys: async () => {
    try {
      const s = ls();
      return s ? Object.keys(s) : [];
    } catch {
      return [];
    }
  },
  clear: async () => {
    throw new Error("clear غير مدعوم على ويندوز");
  },
};

module.exports = { __esModule: true, default: AsyncStorage, ...AsyncStorage };
