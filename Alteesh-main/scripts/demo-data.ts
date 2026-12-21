/**
 * مولّد بيانات تجريبية كبيرة (منطق نقي، حتمي بالبذرة) لقياس أداء التطبيق مع مئات المرضى.
 * يُنتج نسخة احتياطية بصيغة التطبيق نفسها (`makeBackup`)، فتُستعاد من «استعادة من ملف».
 * لا إعدادات داخلها (settings فارغة) فلا تتغيّر عملتك ولا أي إعداد عند استعادتها.
 * تحذير: استعدها على هاتف/محاكي تجريبي بلا حساب مزامنة، وإلا ستنتشر البيانات التجريبية في سحابتك.
 */
import { makeBackup, type Backup } from "../src/lib/backupFormat";

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MALE = ["أحمد", "محمد", "محمود", "خالد", "عمر", "علي", "حسن", "حسين", "يوسف", "إبراهيم", "سامر", "فادي", "ماهر", "طارق", "ياسر", "بلال", "زياد", "رامي", "عمّار", "وليد"];
const FEMALE = ["فاطمة", "سارة", "ليلى", "هدى", "رنا", "دعاء", "نور", "ريم", "لينا", "مريم", "آية", "سلمى", "جود", "هالة", "رغد", "ميس", "سوزان", "إيمان", "شهد", "لمى"];
const FAMILY = ["العلي", "الحسن", "الخطيب", "النجار", "الحداد", "القاسم", "المصري", "الشامي", "البيطار", "الدرويش", "السيد", "عيسى", "ديب", "صالح", "حمدان", "الأحمد", "الإبراهيم", "الشيخ", "الكردي", "العثمان"];
const PROCS: { name: string; cost: number; min: number }[] = [
  { name: "حشوة ضوئية", cost: 150000, min: 45 },
  { name: "تنظيف وتلميع", cost: 100000, min: 30 },
  { name: "قلع", cost: 75000, min: 30 },
  { name: "علاج عصب", cost: 300000, min: 60 },
  { name: "تاج خزف", cost: 450000, min: 60 },
  { name: "متابعة تقويم", cost: 100000, min: 30 },
  { name: "استشارة وفحص", cost: 50000, min: 20 },
  { name: "تبييض", cost: 400000, min: 60 },
];
const STATUSES = ["done", "done", "done", "done", "no_show", "cancelled", "postponed"] as const;
const TEETH = ["11", "12", "13", "14", "15", "16", "17", "21", "22", "23", "24", "25", "26", "27", "31", "32", "33", "34", "35", "36", "37", "41", "42", "43", "44", "45", "46", "47"];
const TOOTH_ST = ["caries", "filling", "rct", "crown", "missing"] as const;

const DAY = 86_400_000;
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const pad = (n: number) => String(n).padStart(3, "0");

/** n مريض، وبالمتوسط ~5 مواعيد و4 جلسات و3.5 دفعات و1.3 خطة لكل مريض، موزّعة على سنة سابقة وشهر قادم */
export function makeDemoBackup(n = 600, seed = 20261214, today = new Date("2026-12-14T09:00:00")): Backup {
  const r = rng(seed);
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(r() * a.length)];
  const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const now = today.getTime();

  const patients: Record<string, unknown>[] = [];
  const appointments: Record<string, unknown>[] = [];
  const sessions: Record<string, unknown>[] = [];
  const payments: Record<string, unknown>[] = [];
  const plans: Record<string, unknown>[] = [];
  const prescriptions: Record<string, unknown>[] = [];
  let ai = 0, si = 0, yi = 0, li = 0, ri = 0;

  for (let i = 1; i <= n; i++) {
    const female = r() < 0.5;
    const id = `demo-p-${pad(i)}`;
    const teeth: Record<string, string> = {};
    for (let k = int(0, 6); k > 0; k--) teeth[pick(TEETH)] = pick(TOOTH_ST);
    const created = now - int(30, 1000) * DAY;
    patients.push({
      id,
      name: `${pick(female ? FEMALE : MALE)} ${pick(MALE)} ${pick(FAMILY)}`,
      phone: `09${int(30, 99)}${String(int(0, 999999)).padStart(6, "0")}`,
      birthYear: int(1950, 2018),
      gender: female ? "female" : "male",
      status: r() < 0.9 ? "active" : "finished",
      fileNumber: String(1000 + i),
      ...(r() < 0.12 ? { medicalAlerts: "سكري" } : {}),
      teeth,
      createdAt: created,
    });

    for (let k = int(2, 8); k > 0; k--) {
      const proc = pick(PROCS);
      const off = int(-340, 30);
      const date = ymd(new Date(now + off * DAY));
      const status = off > 0 ? "scheduled" : pick(STATUSES);
      const h = int(9, 18);
      appointments.push({
        id: `demo-a-${++ai}`,
        patientId: id,
        date,
        startTime: `${String(h).padStart(2, "0")}:${pick(["00", "30"])}`,
        durationMin: proc.min,
        procedure: proc.name,
        status,
        createdAt: now + off * DAY - 5 * DAY,
      });
    }
    for (let k = int(1, 7); k > 0; k--) {
      const proc = pick(PROCS);
      sessions.push({
        id: `demo-s-${++si}`,
        patientId: id,
        date: ymd(new Date(now - int(1, 340) * DAY)),
        procedure: proc.name,
        tooth: pick(TEETH),
        cost: proc.cost,
        createdAt: now - int(1, 340) * DAY,
      });
    }
    for (let k = int(1, 6); k > 0; k--) {
      payments.push({
        id: `demo-y-${++yi}`,
        patientId: id,
        date: ymd(new Date(now - int(1, 340) * DAY)),
        amount: pick([50000, 100000, 150000, 200000, 300000]),
        createdAt: now - int(1, 340) * DAY,
      });
    }
    if (r() < 0.75) {
      const items = Array.from({ length: int(1, 5) }, (_, j) => {
        const proc = pick(PROCS);
        return { id: `demo-pi-${i}-${j}`, procedure: proc.name, tooth: pick(TEETH), cost: proc.cost, done: r() < 0.4 };
      });
      plans.push({ id: `demo-l-${++li}`, patientId: id, title: "خطة علاج", items, createdAt: created });
    }
    if (r() < 0.2) {
      prescriptions.push({
        id: `demo-r-${++ri}`,
        patientId: id,
        date: ymd(new Date(now - int(1, 340) * DAY)),
        lines: [{ drug: "أموكسيسيلين 500", dosage: "كبسولة كل 8 ساعات لمدة 5 أيام" }],
        createdAt: now - int(1, 340) * DAY,
      });
    }
  }

  const expenses = Array.from({ length: Math.round(n / 3) }, (_, j) => ({
    id: `demo-x-${j + 1}`,
    date: ymd(new Date(now - int(1, 340) * DAY)),
    category: pick(["rent", "materials", "lab", "salary", "utilities", "maintenance", "other"] as const),
    amount: pick([100000, 250000, 500000, 1000000]),
    createdAt: now - int(1, 340) * DAY,
  }));

  return makeBackup({ events: [], tasks: [], notes: [] }, { patients, appointments, sessions, payments, plans, prescriptions, expenses }, [], {}, {}, today, []);
}
