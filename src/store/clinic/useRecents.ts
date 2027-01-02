import { create } from "zustand";
import { persist } from "zustand/middleware";
import { storage } from "@/lib/data/storage";

/** `params` اختياري (مريض بعينه مثلًا): العناصر القديمة المحفوظة بدونه تعمل كما كانت */
export type Recent = { href: string; title: string; icon: string; params?: Record<string, string> };
const MAX = 6;

/** هوية الوجهة: الرابط مع وسائطه، فيُميَّز مريضان يشتركان في رابط «المرضى» */
export const recentKey = (r: Pick<Recent, "href" | "params">): string =>
  r.params ? `${r.href}?${Object.keys(r.params).sort().map((k) => `${k}=${r.params![k]}`).join("&")}` : r.href;

type State = {
  items: Recent[];
  push: (r: Recent) => void;
  clear: () => void;
};

/** آخر الوجهات التي فتحها المستخدم (من البحث أو قائمة الأدوات) لاختصار الوصول */
export const useRecents = create<State>()(
  persist(
    (set) => ({
      items: [],
      push: (r) => set((s) => ({ items: [r, ...s.items.filter((x) => recentKey(x) !== recentKey(r))].slice(0, MAX) })),
      clear: () => set({ items: [] }),
    }),
    { name: "dp.recents.v1", storage },
  ),
);
