// ويندوز (ويب): react-native-web يجعل Alert.alert بلا أثر، فلا يرى المستخدم تأكيد الحذف ولا رسائل الخطأ.
// هنا منطق نقي (بلا DOM) يحوّل استدعاء Alert.alert إلى نافذتي المتصفح الأصليتين alert/confirm، فيُختبر في Node.
// القاعدة: زر واحد أو بلا أزرار = رسالة ثم onPress. زران = تأكيد (موافق ينفّذ زر الإجراء، إلغاء ينفّذ زر الإلغاء).
// ثلاثة فأكثر = نسأل عن أزرار الإجراء واحدًا واحدًا بالترتيب، وأول موافقة تُنفَّذ؛ وإن رُفضت كلها ينفَّذ زر الإلغاء.
const text = (title, message) => [title, message].filter((s) => typeof s === "string" && s.trim()).join("\n\n");

function createAlert(win) {
  const say = (m) => (typeof win.alert === "function" ? void win.alert(m) : undefined);
  const ask = (m) => (typeof win.confirm === "function" ? !!win.confirm(m) : false);
  const run = (b) => {
    if (b && typeof b.onPress === "function") b.onPress();
  };
  return function alert(title, message, buttons) {
    const body = text(title, message);
    const list = Array.isArray(buttons) ? buttons.filter(Boolean) : [];
    if (list.length === 0) return say(body);
    if (list.length === 1) {
      say(body);
      return run(list[0]);
    }
    const cancel = list.find((b) => b.style === "cancel");
    const actions = list.filter((b) => b !== cancel);
    if (list.length === 2) {
      // الموافق عليه هو زر الإجراء؛ وإن لم يوجد زر إلغاء صريح فالأول إلغاء والأخير إجراء
      const act = cancel ? actions[0] : list[1];
      const no = cancel || list[0];
      return ask(body) ? run(act) : run(no);
    }
    for (const b of actions) {
      if (ask(`${body}\n\n«${b.text ?? ""}»؟`)) return run(b);
    }
    return run(cancel);
  };
}

module.exports = { createAlert, text };
