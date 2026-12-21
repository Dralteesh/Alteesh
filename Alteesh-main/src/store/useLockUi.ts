import { create } from "zustand";

/** هل شاشة القفل تغطي التطبيق الآن؟ (غير محفوظ). تقرؤه النوافذ التلقائية كي لا تظهر فوق القفل. */
export const useLockUi = create<{ covering: boolean }>(() => ({ covering: false }));
