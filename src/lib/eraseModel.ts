// مسح بيانات الجهاز كاملًا (G1). منطق نقي بلا React ولا ملفات، قابل للاختبار.

/** الكلمة التي تُكتب في تأكيد «مسح بيانات هذا الجهاز» (الوضع المحلي) */
export const ERASE_WORD = "مسح";

export function isEraseWord(text: string): boolean {
  return text.trim() === ERASE_WORD;
}

/**
 * ما يُبقى داخل مجلد التطبيق عند المسح: قاعدة SQLite (تُفرَّغ جدولها لا ملفها لأنها مفتوحة)
 * وكل اسم يبدأ بنقطة (ملفات النظام وexpo-updates، ليست بياناتنا).
 */
export function isKeptInDocDir(name: string): boolean {
  return name === "SQLite" || name.startsWith(".");
}

/** خطوات المسح بالترتيب. الاختبار يطابقها مع eraseAll.ts كي لا يتبدّل الترتيب بصمت */
export const ERASE_STEPS = ["memory", "native", "secure", "files", "signal"] as const;

/** تنبيه آخر نسخة احتياطية قبل أي حذف */
export function backupNotice(lastBackupAt: number | undefined, now: number = Date.now()): { warn: boolean; text: string } {
  if (!lastBackupAt) return { warn: true, text: "لم تأخذ نسخة احتياطية من هذا الجهاز بعد. بعد الحذف لا يمكن استرجاع شيء." };
  const days = Math.floor((now - lastBackupAt) / 86_400_000);
  if (days >= 7) return { warn: true, text: `آخر نسخة احتياطية قبل ${days} يومًا. كل ما أضفته بعدها سيضيع.` };
  return { warn: false, text: days <= 0 ? "آخر نسخة احتياطية: اليوم." : `آخر نسخة احتياطية قبل ${days} يومًا.` };
}

/** ما يُمسح عند «مسح بيانات هذا الجهاز» (الوضع المحلي بلا حساب) */
export function eraseDeviceLines(): string[] {
  return [
    "تُمسح من هذا الجهاز كل البيانات: المرضى والمواعيد والمال والصور والمستندات والمعرفة والأماكن والإعدادات والمنبّهات.",
    "تُمسح أيضًا النسخ المؤقتة (ملفات التصدير والمشاركة) ومفتاح التشفير، ويعود التطبيق كأول تشغيل.",
    "ملفات القرآن والمراجع المنزَّلة تُمسح أيضًا وتُنزَّل ثانية عند الحاجة.",
    "لا يمكن التراجع. النسخ التي صدّرتها أنت إلى ملفاتك أو واتساب تبقى عندك، فاحذفها بنفسك إن أردت.",
  ];
}
