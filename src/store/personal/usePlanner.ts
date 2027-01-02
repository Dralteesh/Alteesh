import { create } from "zustand";
import { persist } from "zustand/middleware";
import { uid } from "@/lib/common/id";
import { STORAGE_KEYS, secureStorage } from "@/lib/data/storage";
import type { PlannerEvent, Task } from "@/types";

type NewEvent = Omit<PlannerEvent, "id" | "createdAt">;
type NewTask = Pick<Task, "title"> & Partial<Pick<Task, "priority" | "type" | "dueDate">>;

type PlannerState = {
  events: PlannerEvent[];
  tasks: Task[];

  addEvent: (e: NewEvent) => string;
  updateEvent: (id: string, patch: Partial<NewEvent>) => void;
  removeEvent: (id: string) => void;

  addTask: (t: NewTask) => string;
  updateTask: (id: string, patch: Partial<Task>) => void;
  toggleTask: (id: string) => void;
  removeTask: (id: string) => void;
  clearDoneTasks: () => void;

  resetAll: () => void;
};

export const usePlanner = create<PlannerState>()(
  persist(
    (set) => ({
      events: [],
      tasks: [],

      addEvent: (e) => {
        const id = uid();
        set((s) => ({ events: [...s.events, { ...e, id, createdAt: Date.now() }] }));
        return id;
      },
      updateEvent: (id, patch) =>
        set((s) => ({ events: s.events.map((e) => (e.id === id ? { ...e, ...patch } : e)) })),
      removeEvent: (id) => set((s) => ({ events: s.events.filter((e) => e.id !== id) })),

      addTask: (t) => {
        const id = uid();
        const task: Task = {
          id,
          title: t.title,
          priority: t.priority ?? "normal",
          type: t.type,
          dueDate: t.dueDate,
          done: false,
          createdAt: Date.now(),
        };
        set((s) => ({ tasks: [task, ...s.tasks] }));
        return id;
      },
      updateTask: (id, patch) =>
        set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
      toggleTask: (id) =>
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === id
              ? { ...t, done: !t.done, doneAt: t.done ? undefined : Date.now() }
              : t,
          ),
        })),
      removeTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),
      clearDoneTasks: () => set((s) => ({ tasks: s.tasks.filter((t) => !t.done) })),

      resetAll: () => set({ events: [], tasks: [] }),
    }),
    {
      name: STORAGE_KEYS.planner,
      storage: secureStorage,
      partialize: (s) => ({ events: s.events, tasks: s.tasks }),
    },
  ),
);
