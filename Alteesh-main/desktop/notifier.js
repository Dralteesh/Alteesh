// جدولة تذكيرات ويندوز: القائمة محفوظة (مشفّرة عبر load/save) وتُفحَص دوريًا. بلا اعتماد على electron حتى تُختبر في Node.
const MAX_ITEMS = 500;
const MAX_STALE_MS = 60 * 60 * 1000; // تذكير فاته أكثر من ساعة (البرنامج مغلق) لا يُعرض متأخرًا

function createNotifier({ load, save, show, now = () => Date.now() }) {
  let items = [];
  try {
    const raw = load();
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) items = parsed.filter((i) => i && typeof i.id === "string" && Number.isFinite(i.at));
  } catch {
    items = [];
  }
  const persist = () => save(JSON.stringify(items));
  const str = (v, max, name) => {
    if (typeof v !== "string" || v.length > max) throw new Error(`${name} غير صالح`);
    return v;
  };
  return {
    schedule: (i) => {
      if (!i || typeof i !== "object") throw new Error("تذكير غير صالح");
      const id = str(i.id, 200, "المعرّف");
      if (!Number.isFinite(i.at)) throw new Error("الوقت غير صالح");
      const item = { id, title: str(i.title ?? "", 300, "العنوان"), body: str(i.body ?? "", 1000, "النص"), at: i.at };
      if (i.data != null) item.data = str(i.data, 4000, "البيانات");
      items = items.filter((x) => x.id !== id);
      if (items.length >= MAX_ITEMS) throw new Error("عدد التذكيرات كبير جدًا");
      items.push(item);
      persist();
      return id;
    },
    cancel: (id) => {
      const n = items.length;
      items = items.filter((x) => x.id !== id);
      if (items.length !== n) persist();
    },
    cancelAll: () => {
      if (items.length) {
        items = [];
        persist();
      }
    },
    list: () => items.map((i) => ({ ...i })),
    // يعرض المستحَق ويحذفه من القائمة؛ يعيد عدد ما عُرض
    tick: () => {
      const t = now();
      const due = items.filter((i) => i.at <= t);
      if (!due.length) return 0;
      items = items.filter((i) => i.at > t);
      persist();
      let n = 0;
      for (const i of due) {
        if (t - i.at <= MAX_STALE_MS) {
          show(i);
          n++;
        }
      }
      return n;
    },
  };
}
module.exports = { createNotifier };
