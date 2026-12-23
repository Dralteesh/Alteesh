// تسجيل عامل الخدمة، وشريط «نسخة جديدة»: لا يُعاد التحميل إلا بضغط المستخدم.
(function () {
  if (!("serviceWorker" in navigator)) return;
  var asked = false;
  function offer(worker) {
    if (document.getElementById("dp-update")) return;
    var b = document.createElement("button");
    b.id = "dp-update";
    b.dir = "rtl";
    b.textContent = "نسخة جديدة جاهزة — اضغط للتحديث";
    b.style.cssText =
      "position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:100000;padding:14px;border:0;border-radius:12px;background:#0e131c;color:#fff;font-size:16px";
    b.onclick = async function () {
      b.disabled = true;
      try {
        if (window.__dpFlush) await window.__dpFlush(); // ما لم يُحفظ بعد يُكتب قبل إعادة التحميل
      } catch (e) {}
      asked = true;
      worker.postMessage("SKIP_WAITING");
    };
    document.body.appendChild(b);
  }
  navigator.serviceWorker.addEventListener("controllerchange", function () {
    if (asked) location.reload();
  });
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("/sw.js").then(function (reg) {
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener("updatefound", function () {
        var w = reg.installing;
        w.addEventListener("statechange", function () {
          if (w.state === "installed" && navigator.serviceWorker.controller) offer(w);
        });
      });
      document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "visible") reg.update().catch(function () {});
      });
    });
  });
})();
