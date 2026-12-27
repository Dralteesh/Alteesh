import { create } from "zustand";

export type ToastAction = { label: string; onPress: () => void };
type ToastItem = { id: number; text: string; action?: ToastAction; tone: "info" | "success" | "warn" };

type State = {
  current: ToastItem | null;
  show: (text: string, opts?: { action?: ToastAction; tone?: ToastItem["tone"]; ms?: number }) => void;
  hide: () => void;
};

let seq = 0;
let timer: ReturnType<typeof setTimeout> | null = null;

/** إشعار سفلي قصير (مع زر اختياري مثل «تراجع»)؛ يعرضه ToastHost في الجذر */
export const useToast = create<State>((set) => ({
  current: null,
  show: (text, opts) => {
    if (timer) clearTimeout(timer);
    const id = ++seq;
    set({ current: { id, text, action: opts?.action, tone: opts?.tone ?? "info" } });
    timer = setTimeout(() => set((s) => (s.current?.id === id ? { current: null } : s)), opts?.ms ?? (opts?.action ? 6000 : 2600));
  },
  hide: () => {
    if (timer) clearTimeout(timer);
    set({ current: null });
  },
}));

export const toast = (text: string, tone: "info" | "success" | "warn" = "info") => useToast.getState().show(text, { tone });
