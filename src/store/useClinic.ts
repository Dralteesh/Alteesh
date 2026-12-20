import { applyRestOnDone, revertRestOnUndo } from "@/lib/healing";
import { create } from "zustand";
import { withChairStamp } from "@/lib/chairTime";
import { withConfirmReset } from "@/lib/apptConfirm";
import { startVisitPatch } from "@/lib/visitLink";
import { persist } from "zustand/middleware";
import { uid } from "@/lib/id";
import { itemNet } from "@/lib/planFinance";
import { STORAGE_KEYS, secureStorage } from "@/lib/storage";
import type {
  Appointment,
  AppointmentStatus,
  ClinicSession,
  Drug,
  Expense,
  InventoryItem,
  Patient,
  Payment,
  Prescription,
  StockMove,
  StockMoveKind,
  ToothStatus,
  TreatmentPlan,
  PlanItem,
} from "@/types";

type NewPatient = Omit<Patient, "id" | "createdAt" | "teeth" | "status"> &
  Partial<Pick<Patient, "status" | "teeth">>;
type NewAppointment = Omit<Appointment, "id" | "createdAt" | "status"> &
  Partial<Pick<Appointment, "status">>;
/** `id` اختياري: أول جلسة تنشأ من الزيارة تأخذ معرّف الزيارة المحجوز على الموعد (خطة الربط أ2) */
type NewSession = Omit<ClinicSession, "id" | "createdAt"> & { id?: string };
type NewPayment = Omit<Payment, "id" | "createdAt">;

type ClinicState = {
  patients: Patient[];
  appointments: Appointment[];
  sessions: ClinicSession[];
  payments: Payment[];
  drugs: Drug[];
  prescriptions: Prescription[];
  inventory: InventoryItem[];
  stockMoves: StockMove[];
  plans: TreatmentPlan[];
  expenses: Expense[];

  addPatient: (p: NewPatient) => string;
  updatePatient: (id: string, patch: Partial<Patient>) => void;
  /** يحذف المريض وكل ما يتعلق به */
  removePatient: (id: string) => void;
  setTooth: (patientId: string, tooth: string, status: ToothStatus | null) => void;

  addAppointment: (a: NewAppointment) => string;
  updateAppointment: (id: string, patch: Partial<Appointment>) => void;
  setAppointmentStatus: (id: string, status: AppointmentStatus) => void;
  /** «بدء الزيارة»: وصل + بدء مؤقت الجلسة + حجز معرّف الزيارة (انظر lib/chairTime.ts وlib/visitLink.ts) */
  startAppointment: (id: string) => void;
  removeAppointment: (id: string) => void;

  addSession: (s: NewSession) => void;
  removeSession: (id: string) => void;
  addPayment: (p: NewPayment) => void;
  /** تعديل دفعة (المبلغ/التاريخ/الملاحظة/الخطة) */
  updatePayment: (id: string, patch: Partial<Omit<Payment, "id" | "createdAt">>) => void;
  /** تعديل جلسة/ذمة (التكلفة/التاريخ/البيان) */
  updateSession: (id: string, patch: Partial<Omit<ClinicSession, "id" | "createdAt">>) => void;
  removePayment: (id: string) => void;

  addDrug: (d: Omit<Drug, "id" | "createdAt" | "active">) => void;
  updateDrug: (id: string, patch: Partial<Drug>) => void;
  removeDrug: (id: string) => void;

  addPrescription: (p: Omit<Prescription, "id" | "createdAt">) => string;
  removePrescription: (id: string) => void;

  addInventoryItem: (i: Omit<InventoryItem, "id" | "createdAt" | "active">) => void;
  updateInventoryItem: (id: string, patch: Partial<InventoryItem>) => void;
  /** يسجّل حركة ويحدّث كمية المادة: in يزيد، out ينقص (لا يقل عن 0)، adjust يضبط الكمية */
  moveStock: (itemId: string, kind: StockMoveKind, quantity: number, note?: string, sessionId?: string) => void;
  removeInventoryItem: (id: string) => void;

  addExpense: (e: Omit<Expense, "id" | "createdAt">) => void;
  removeExpense: (id: string) => void;

  addPlan: (patientId: string, title: string, items: Omit<PlanItem, "id" | "done" | "sessionId">[]) => string;
  updatePlan: (id: string, patch: Partial<Pick<TreatmentPlan, "title" | "status" | "consent">>) => void;
  removePlan: (id: string) => void;
  addPlanItem: (planId: string, item: Omit<PlanItem, "id" | "done" | "sessionId">) => void;
  /** يضيف بنودًا لخطة المريض الحالية (أحدث خطة، أو تُنشأ «خطة علاج») ويُرجع معرّفات البنود الجديدة بالترتيب */
  addPlanItems: (patientId: string, items: Omit<PlanItem, "id" | "done" | "sessionId">[], planId?: string) => string[];
  /** يعدّل بندًا (مثل dueOn) في أي خطة */
  patchPlanItem: (itemId: string, patch: Partial<Omit<PlanItem, "id">>) => void;
  removePlanItem: (planId: string, itemId: string) => void;
  /** إنجاز بند: يضع علامة تم وينشئ جلسة بنفس التكلفة (تدخل في حساب المريض) */
  completePlanItem: (
    planId: string,
    itemId: string,
    date: string,
    /** ملاحظة الزيارة تُضاف لملاحظات الجلسة */ note?: string,
    /** ربط الجلسة بزيارتها: الموعد، ومعرّف الجلسة المحجوز (لأول بند فقط) — خطة الربط أ2 */
    link?: { appointmentId?: string; sessionId?: string },
  ) => void;
  /** تراجع عن الإنجاز: يحذف الجلسة المرتبطة */
  undoPlanItem: (planId: string, itemId: string) => void;

  resetAll: () => void;
};

export const useClinic = create<ClinicState>()(
  persist(
    (set) => ({
      patients: [],
      appointments: [],
      sessions: [],
      payments: [],
      drugs: [],
      prescriptions: [],
      inventory: [],
      stockMoves: [],
      plans: [],
      expenses: [],

      addPatient: (p) => {
        const id = uid();
        const patient: Patient = {
          ...p,
          id,
          status: p.status ?? "active",
          teeth: p.teeth ?? {},
          createdAt: Date.now(),
        };
        set((s) => ({ patients: [patient, ...s.patients] }));
        return id;
      },
      updatePatient: (id, patch) =>
        set((s) => ({ patients: s.patients.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
      removePatient: (id) =>
        set((s) => ({
          patients: s.patients.filter((p) => p.id !== id),
          appointments: s.appointments.filter((a) => a.patientId !== id),
          sessions: s.sessions.filter((x) => x.patientId !== id),
          payments: s.payments.filter((x) => x.patientId !== id),
          prescriptions: s.prescriptions.filter((x) => x.patientId !== id),
          plans: s.plans.filter((x) => x.patientId !== id),
        })),
      setTooth: (patientId, tooth, status) =>
        set((s) => ({
          patients: s.patients.map((p) => {
            if (p.id !== patientId) return p;
            const teeth = { ...p.teeth };
            if (status) teeth[tooth] = status;
            else delete teeth[tooth];
            return { ...p, teeth };
          }),
        })),

      addAppointment: (a) => {
        const id = uid();
        const appt: Appointment = {
          ...a,
          id,
          status: a.status ?? "scheduled",
          createdAt: Date.now(),
        };
        set((s) => ({ appointments: [...s.appointments, appt] }));
        return id;
      },
      updateAppointment: (id, patch) =>
        set((s) => ({
          appointments: s.appointments.map((a) => (a.id === id ? { ...a, ...withChairStamp(a, withConfirmReset(a, patch), Date.now()) } : a)),
        })),
      setAppointmentStatus: (id, status) =>
        set((s) => ({
          appointments: s.appointments.map((a) => (a.id === id ? { ...a, ...withChairStamp(a, { status }, Date.now()) } : a)),
        })),
      startAppointment: (id) =>
        set((s) => ({
          appointments: s.appointments.map((a) => {
            const p = a.id === id ? startVisitPatch(a, Date.now()) : null;
            return p ? { ...a, ...p } : a;
          }),
        })),
      removeAppointment: (id) =>
        set((s) => ({ appointments: s.appointments.filter((a) => a.id !== id) })),

      addSession: (x) =>
        set((s) => ({ sessions: [{ ...x, id: x.id ?? uid(), createdAt: Date.now() }, ...s.sessions] })),
      removeSession: (id) => set((s) => ({ sessions: s.sessions.filter((x) => x.id !== id) })),
      addPayment: (x) =>
        set((s) => ({ payments: [{ ...x, id: uid(), createdAt: Date.now() }, ...s.payments] })),
      removePayment: (id) => set((s) => ({ payments: s.payments.filter((x) => x.id !== id) })),
      updatePayment: (id, patch) => set((s) => ({ payments: s.payments.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
      updateSession: (id, patch) => set((s) => ({ sessions: s.sessions.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),

      addDrug: (d) =>
        set((s) => ({ drugs: [{ ...d, id: uid(), active: true, createdAt: Date.now() }, ...s.drugs] })),
      updateDrug: (id, patch) =>
        set((s) => ({ drugs: s.drugs.map((d) => (d.id === id ? { ...d, ...patch } : d)) })),
      removeDrug: (id) => set((s) => ({ drugs: s.drugs.filter((d) => d.id !== id) })),

      addPrescription: (p) => {
        const id = uid();
        set((s) => ({ prescriptions: [{ ...p, id, createdAt: Date.now() }, ...s.prescriptions] }));
        return id;
      },
      removePrescription: (id) =>
        set((s) => ({ prescriptions: s.prescriptions.filter((x) => x.id !== id) })),

      addInventoryItem: (i) =>
        set((s) => ({
          inventory: [{ ...i, id: uid(), active: true, createdAt: Date.now() }, ...s.inventory],
        })),
      updateInventoryItem: (id, patch) =>
        set((s) => ({ inventory: s.inventory.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),
      moveStock: (itemId, kind, quantity, note, sessionId) =>
        set((s) => {
          const item = s.inventory.find((i) => i.id === itemId);
          if (!item || !Number.isFinite(quantity) || quantity < 0) return {};
          const after =
            kind === "in" ? item.quantity + quantity : kind === "out" ? Math.max(0, item.quantity - quantity) : quantity;
          const move: StockMove = { id: uid(), itemId, kind, quantity, after, note, ...(sessionId ? { sessionId } : {}), createdAt: Date.now() };
          return {
            inventory: s.inventory.map((i) => (i.id === itemId ? { ...i, quantity: after } : i)),
            stockMoves: [move, ...s.stockMoves],
          };
        }),
      removeInventoryItem: (id) =>
        set((s) => ({
          inventory: s.inventory.filter((i) => i.id !== id),
          stockMoves: s.stockMoves.filter((m) => m.itemId !== id),
        })),

      addExpense: (e) =>
        set((s) => ({ expenses: [{ ...e, id: uid(), createdAt: Date.now() }, ...s.expenses] })),
      removeExpense: (id) => set((s) => ({ expenses: s.expenses.filter((x) => x.id !== id) })),

      addPlan: (patientId, title, items) => {
        const id = uid();
        const plan: TreatmentPlan = {
          id,
          patientId,
          title,
          items: items.map((i) => ({ ...i, id: uid(), done: false })),
          createdAt: Date.now(),
        };
        set((s) => ({ plans: [plan, ...s.plans] }));
        return id;
      },
      updatePlan: (id, patch) =>
        set((s) => ({ plans: s.plans.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
      removePlan: (id) => set((s) => ({ plans: s.plans.filter((p) => p.id !== id) })),
      addPlanItem: (planId, item) =>
        set((s) => ({
          plans: s.plans.map((p) =>
            p.id === planId ? { ...p, items: [...p.items, { ...item, id: uid(), done: false }] } : p,
          ),
        })),
      addPlanItems: (patientId, items, planId) => {
        const ids = items.map(() => uid());
        set((s) => {
          const made: PlanItem[] = items.map((i, n) => ({ ...i, id: ids[n], done: false }));
          const cur = (planId ? s.plans.find((p) => p.id === planId && p.patientId === patientId) : undefined) ?? s.plans.find((p) => p.patientId === patientId);
          if (cur) return { plans: s.plans.map((p) => (p.id === cur.id ? { ...p, items: [...p.items, ...made] } : p)) };
          const plan: TreatmentPlan = { id: uid(), patientId, title: "خطة علاج", items: made, createdAt: Date.now() };
          return { plans: [plan, ...s.plans] };
        });
        return ids;
      },
      patchPlanItem: (itemId, patch) =>
        set((s) => ({
          plans: s.plans.map((p) => (p.items.some((i) => i.id === itemId) ? { ...p, items: p.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)) } : p)),
        })),
      removePlanItem: (planId, itemId) =>
        set((s) => ({
          plans: s.plans.map((p) =>
            p.id === planId ? { ...p, items: p.items.filter((i) => i.id !== itemId) } : p,
          ),
        })),
      completePlanItem: (planId, itemId, date, note, link) =>
        set((s) => {
          const plan = s.plans.find((p) => p.id === planId);
          const item = plan?.items.find((i) => i.id === itemId);
          if (!plan || !item || item.done) return {};
          // معرّف محجوز مستعمل مسبقًا (جلسة بنفس المعرّف موجودة) ← لا نكرّره، فيأخذ معرّفًا جديدًا
          const reserved = link?.sessionId && !s.sessions.some((x) => x.id === link.sessionId) ? link.sessionId : undefined;
          const session: ClinicSession = {
            id: reserved ?? uid(),
            patientId: plan.patientId,
            date,
            procedure: item.procedure,
            tooth: item.tooth ?? (item.teeth?.length ? item.teeth.join("،") : undefined),
            notes: `من خطة العلاج: ${plan.title}${item.discount ? ` (بعد خصم ${item.discount}${item.discountNote ? ` — ${item.discountNote}` : ""})` : ""}${note ? `\n${note}` : ""}`,
            cost: itemNet(item),
            ...(link?.appointmentId ? { appointmentId: link.appointmentId } : {}),
            createdAt: Date.now(),
          };
          return {
            sessions: [session, ...s.sessions],
            plans: s.plans.map((p) =>
              p.id === planId
                ? { ...p, items: applyRestOnDone(p.items.map((i) => (i.id === itemId ? { ...i, done: true, sessionId: session.id } : i)), itemId, date) }
                : p,
            ),
          };
        }),
      undoPlanItem: (planId, itemId) =>
        set((s) => {
          const plan = s.plans.find((p) => p.id === planId);
          const item = plan?.items.find((i) => i.id === itemId);
          if (!plan || !item || !item.done) return {};
          return {
            sessions: s.sessions.filter((x) => x.id !== item.sessionId),
            plans: s.plans.map((p) =>
              p.id === planId
                ? { ...p, items: revertRestOnUndo(p.items.map((i) => (i.id === itemId ? { ...i, done: false, sessionId: undefined } : i)), itemId) }
                : p,
            ),
          };
        }),

      resetAll: () =>
        set({
          patients: [],
          appointments: [],
          sessions: [],
          payments: [],
          drugs: [],
          prescriptions: [],
          inventory: [],
          stockMoves: [],
          plans: [],
          expenses: [],
        }),
    }),
    {
      name: STORAGE_KEYS.clinic,
      storage: secureStorage,
      partialize: (s) => ({
        patients: s.patients,
        appointments: s.appointments,
        sessions: s.sessions,
        payments: s.payments,
        drugs: s.drugs,
        prescriptions: s.prescriptions,
        inventory: s.inventory,
        stockMoves: s.stockMoves,
        plans: s.plans,
        expenses: s.expenses,
      }),
    },
  ),
);

export { patientBalance } from "@/lib/balances";
