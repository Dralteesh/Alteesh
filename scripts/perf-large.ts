// B7: قياس المنطق النقي مع 3000 مريض و15000 موعد (بيانات تجريبية في الذاكرة فقط). لا يدخل npm test.
// npx --yes tsx scripts/perf-large.ts [عدد المرضى] [عدد المواعيد]
// الأرقام هنا لحاسوب التطوير؛ أرقام الهاتف (الإقلاع وتبويب العيادة) تُقاس على الجهاز من «قياس الأداء».
import { agendaFor, type AgendaInput } from "../src/lib/schedule/agenda";
import { patientMatches } from "../src/lib/patients/patientSearch";
import { addDays } from "../src/lib/common/dates";

const N = Number(process.argv[2] ?? 3000), M = Number(process.argv[3] ?? 15000);
const first = ["محمد", "أحمد", "سلمى", "رنا", "عمر", "ليلى", "يزن", "هبة", "خالد", "دانة"], last = ["العلي", "الحسن", "الخطيب", "داود", "سليمان", "الأحمد", "نجار", "ديب"];
const patients = Array.from({ length: N }, (_, i) => ({ id: `p${i}`, name: `${first[i % 10]} ${last[(i * 7) % 8]} ${i}`, phone: `09${String(30000000 + i * 37).slice(0, 8)}`, fileNumber: `F${i}`, tags: i % 5 ? [] : ["VIP"] }));
const appts = Array.from({ length: M }, (_, i) => ({ id: `a${i}`, patientId: `p${i % N}`, date: addDays("2026-01-01", i % 365), startTime: `${String(8 + (i % 9)).padStart(2, "0")}:00`, durationMin: 30, procedure: "حشوة", status: "scheduled", createdAt: i }));
const input = { events: [], appointments: appts, patients } as unknown as AgendaInput;

const time = <T,>(label: string, fn: () => T, reps = 5) => {
  const ts: number[] = [];
  for (let i = 0; i < reps; i++) { const t = performance.now(); fn(); ts.push(performance.now() - t); }
  ts.sort((a, b) => a - b);
  console.log(`| ${label} | ${ts[Math.floor(reps / 2)].toFixed(1)} ms |`);
};
console.log(`المرضى ${N} • المواعيد ${M}\n| العملية | الوسيط |\n|---|---|`);
time("بحث بالاسم (مطابق نادر)", () => patients.filter((p) => patientMatches(p, "سلمى الداود 2999")));
time("بحث بحرف واحد (كل النتائج تقريبًا)", () => patients.filter((p) => patientMatches(p, "م")));
time("بحث برقم هاتف", () => patients.filter((p) => patientMatches(p, "0930")));
time("جدول يوم واحد", () => agendaFor("2026-06-15", input));
time("شهر كامل (42 خلية)", () => { for (let i = 0; i < 42; i++) agendaFor(addDays("2026-06-01", i), input); });
time("أسبوع كامل مع الأسماء", () => { for (let i = 0; i < 7; i++) agendaFor(addDays("2026-06-14", i), input); });
