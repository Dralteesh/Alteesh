// يحفظ ملفات التطبيق ليفتح دون إنترنت. VERSION وFILES يملؤهما scripts/make-pwa.js عند البناء.
const VERSION = "__VERSION__";
const FILES = __FILES__;
const CACHE = "dp-" + VERSION;

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) =>
      Promise.all(
        FILES.map(async (url) => {
          const res = await fetch(url, { cache: "reload" });
          if (!res.ok) throw new Error(url + " " + res.status);
          // Safari يرفض ردًا «معاد توجيهه» لطلب فتح الصفحة
          await c.put(url, new Response(await res.blob(), { status: res.status, headers: res.headers }));
        }),
      ),
    ),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("dp-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// النسخة الجديدة تنتظر حتى يضغط المستخدم «تحديث»
self.addEventListener("message", (e) => {
  if (e.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (c) => (await c.match(req.mode === "navigate" ? "/" : req, { ignoreVary: true })) || fetch(req)),
  );
});
