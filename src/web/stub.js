// بديل مكتبات الهاتف التي لا تعمل على ويندوز (المرحلة 1): كل استدعاء لا يفعل شيئًا،
// وأي مكوّن (مثل WebView) لا يرسم شيئًا. يُستعمل فقط في منصة الويب عبر metro.config.js.
const noop = () => undefined;
const stub = new Proxy(noop, {
  get: (_t, k) => (k === "__esModule" ? true : k === "default" ? stub : k === "then" ? undefined : stub),
  apply: () => undefined,
});
module.exports = stub;
