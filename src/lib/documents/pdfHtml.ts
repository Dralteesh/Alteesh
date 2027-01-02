import { signatureSvg, type Signature } from "@/lib/documents/signature";
import { consentSigner } from "@/lib/patients/guardian";
import type { ClinicSession, Patient, Payment, Prescription } from "@/types";
import { fmtDateFull } from "@/lib/common/dates";
import { itemTeeth } from "@/lib/treatment/clinicLink";
import { fmtMoney } from "@/lib/common/format";
import { fmtUsd } from "@/lib/money/currency";
import { PAY_LABEL, itemNet, type PlanFin } from "@/lib/money/planFinance";
import type { TypeSummary } from "@/lib/patients/typeSummary";
import { monthLabel, type ProfitReport } from "@/lib/money/profit";
import { CHARACTER_PARTS } from "@/components/brand/CharacterArt";
import { SHOW_MASCOTS } from "@/components/brand/mascotFlag";

export type DocCtx = {
  clinicName: string;
  doctorName: string;
  /** شعار العيادة كنص data:image أو فارغ */
  logo?: string;
  currency: string;
  /** YYYY-MM-DD */
  dateISO: string;
  /** هوية العيادة في الترويسة */
  phone?: string;
  address?: string;
  license?: string;
  specialty?: string;
  /** صورة الختم data:image (اختياري) */
  stamp?: string;
  /** لغة التسميات: عربي فقط (الافتراضي) أو عربي مع الإنجليزية */
  lang?: "ar" | "both";
  /** مولّد رقم المستند (RX → RX-2026-0007)؛ غيابه = بلا رقم */
  nextNo?: (kind: string) => string;
};

export function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
const nl2br = (s: string) => esc(s).replace(/\r?\n/g, "<br/>");

/** تسمية ثنائية: عربي، ومعه الإنجليزية تحته بخط صغير إن كانت اللغة «both» */
const bi = (ctx: DocCtx, ar: string, en: string) => (ctx.lang === "both" ? `${ar}<span class="en">${esc(en)}</span>` : ar);
/** تسمية سطرية: «المريض / Patient» */
const bl = (ctx: DocCtx, ar: string, en: string) => (ctx.lang === "both" ? `${ar} / <bdi>${esc(en)}</bdi>` : ar);

/** الخطوط: DPCairo تُضمَّن من التطبيق (انظر lib/documents/pdf.ts) وإلا تُستعمل خطوط النظام العربية */
const CSS = `
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: "DPCairo","Noto Naskh Arabic","Noto Sans Arabic","Droid Arabic Naskh","Droid Sans Arabic",Roboto,Arial,sans-serif; color:#173B4B; font-size:13.5px; line-height:1.75; padding:16px 22px; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
.en { display:block; font-size:.74em; font-weight:400; opacity:.72; line-height:1.3; }
.head { display:flex; align-items:center; gap:14px; background:#075477; color:#fff; border-radius:16px; padding:14px 16px; break-inside:avoid; page-break-inside:avoid; }
.logo { width:68px; height:68px; border-radius:14px; background:#fff; display:flex; align-items:center; justify-content:center; flex:none; overflow:hidden; }
.logo img { width:100%; height:100%; object-fit:contain; }
.id { flex:1; min-width:0; }
.id h1 { margin:0; font-size:20px; line-height:1.4; }
.id .spec { font-size:12.5px; opacity:.95; }
.id .contact { font-size:11.5px; opacity:.85; margin-top:2px; line-height:1.6; display:flex; flex-wrap:wrap; gap:0 14px; }
.id .contact span.ci { white-space:nowrap; }
.docbox { flex:none; text-align:end; border-inline-start:1px solid rgba(255,255,255,.35); padding-inline-start:14px; font-size:11.5px; line-height:1.6; }
.docbox .dn { font-weight:700; font-size:12.5px; direction:ltr; unicode-bidi:isolate; }
.ttl { text-align:center; color:#075477; font-size:20px; font-weight:700; margin:16px 0 8px; line-height:1.4; break-after:avoid; page-break-after:avoid; }
.meta { display:flex; flex-wrap:wrap; gap:4px 24px; background:#EAF5FA; border-radius:12px; padding:9px 14px; margin:8px 0 12px; break-inside:avoid; page-break-inside:avoid; }
.meta .c { min-width:30%; }
.meta .k { color:#6E8793; font-size:11.5px; }
.cards { display:flex; gap:10px; margin:10px 0 12px; break-inside:avoid; page-break-inside:avoid; }
.card { flex:1; border:1px solid #D8E7ED; border-radius:12px; padding:8px 8px; text-align:center; background:#fff; }
.card .k { font-size:11.5px; color:#6E8793; line-height:1.4; }
.card .v { font-size:17px; font-weight:700; line-height:1.5; }
.card.red { background:#FEF2F2; border-color:#FECACA; color:#B91C1C; }
.card.red .k { color:#B91C1C; }
.card.green { background:#ECFDF5; border-color:#A7F3D0; color:#047857; }
.card.green .k { color:#047857; }
.card.blue { background:#EAF5FA; border-color:#BFE0EE; color:#075477; }
.card.blue .k { color:#075477; }
h3.sec { color:#075477; font-size:14.5px; margin:16px 0 4px; border-bottom:2px solid #D8E7ED; padding-bottom:3px; break-after:avoid; page-break-after:avoid; }
table { width:100%; border-collapse:collapse; margin:6px 0 8px; font-size:12.5px; }
thead { display:table-header-group; }
tr { break-inside:avoid; page-break-inside:avoid; }
th { background:#398FB4; color:#fff; font-weight:600; padding:7px 8px; text-align:start; vertical-align:middle; }
td { padding:6px 8px; border-bottom:1px solid #D8E7ED; vertical-align:top; }
tbody tr:nth-child(even) td { background:#F4FAFC; }
.num { white-space:nowrap; text-align:end; font-variant-numeric:tabular-nums; }
td small, .sub { color:#6E8793; font-size:11.5px; display:block; line-height:1.5; }
.sum { margin:10px 0; margin-inline-start:auto; width:62%; border:1px solid #D8E7ED; border-radius:12px; padding:6px 12px; break-inside:avoid; page-break-inside:avoid; }
.sum .r { display:flex; justify-content:space-between; gap:12px; padding:3px 0; }
.sum .r.big { border-top:1px solid #D8E7ED; margin-top:4px; padding-top:6px; font-weight:700; font-size:15px; color:#075477; }
.note { background:#FFF4C9; border-radius:12px; padding:8px 12px; margin:10px 0; break-inside:avoid; page-break-inside:avoid; }
.rx-mark { font-size:26px; font-weight:700; color:#398FB4; font-style:italic; margin:6px 0 0; line-height:1.2; }
.body { line-height:2; font-size:14.5px; }
.sigrow { display:flex; align-items:flex-end; gap:20px; margin-top:28px; break-inside:avoid; page-break-inside:avoid; }
.stamp { width:104px; height:104px; border:1.5px dashed #8AAAB8; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#8AAAB8; font-size:11px; text-align:center; overflow:hidden; flex:none; }
.stamp img { width:100%; height:100%; object-fit:contain; }
.sigline { flex:1; text-align:center; border-top:1px solid #8AAAB8; padding-top:6px; font-size:12.5px; }
.foot { margin-top:14px; color:#6E8793; font-size:11px; text-align:center; }
table.tc { direction:ltr; margin:8px auto; border-collapse:separate; border-spacing:2px; width:auto; }
.tc td { width:27px; height:27px; padding:0; text-align:center; vertical-align:middle; font-size:10.5px; border:1px solid #D8E7ED; border-radius:6px; background:#fff; }
.tc td.pl { background:#398FB4; color:#fff; border-color:#398FB4; font-weight:700; }
.tc td.dn { background:#188A78; color:#fff; border-color:#188A78; font-weight:700; }
.tc td.ms { background:#E5E7EB; color:#9CA3AF; text-decoration:line-through; }
.tc td.gap { width:10px; border:none; background:none; }
.legend { text-align:center; font-size:11px; color:#6E8793; margin-bottom:6px; }
.legend i { display:inline-block; width:10px; height:10px; border-radius:3px; margin:0 3px 0 8px; vertical-align:middle; }
`;

const doctorLine = (ctx: DocCtx) => (ctx.doctorName ? `د. ${esc(ctx.doctorName.replace(/^د\.?\s*/, ""))}` : "");

/** الإطار الموحّد لكل المستندات: ترويسة العيادة، العنوان، المحتوى، ثم الختم والتوقيع */
function page(
  ctx: DocCtx,
  kind: string,
  title: { ar: string; en: string },
  body: string,
  opts: { signature?: boolean; no?: string } = {},
): string {
  const logo = ctx.logo ? `<div class="logo"><img src="${esc(ctx.logo)}" alt=""/></div>` : "";
  const no = opts.no ?? (kind ? ctx.nextNo?.(kind) : undefined);
  const contact = [
    ctx.phone ? `${bl(ctx, "هاتف", "Tel")}: <bdi dir="ltr">${esc(ctx.phone)}</bdi>` : "",
    ctx.address ? esc(ctx.address) : "",
    ctx.license ? `${bl(ctx, "ترخيص", "Lic.")}: <bdi dir="ltr">${esc(ctx.license)}</bdi>` : "",
  ].filter(Boolean);
  const spec = [ctx.specialty ? esc(ctx.specialty) : "", doctorLine(ctx)].filter(Boolean).join(" • ");
  const head = `<div class="head">${logo}<div class="id"><h1>${esc(ctx.clinicName || "العيادة")}</h1>${spec ? `<div class="spec">${spec}</div>` : ""}${
    contact.length ? `<div class="contact">${contact.map((c) => `<span class="ci">${c}</span>`).join("")}</div>` : ""
  }</div><div class="docbox">${no ? `<div class="dn">${esc(no)}</div>` : ""}<div>${esc(fmtDateFull(ctx.dateISO))}</div></div></div>`;
  const sig =
    opts.signature === false
      ? ""
      : `<div class="sigrow"><div class="stamp">${ctx.stamp ? `<img src="${esc(ctx.stamp)}" alt=""/>` : bl(ctx, "الختم", "Stamp")}</div><div class="sigline">${bl(ctx, "التوقيع", "Signature")}<br/>${
          doctorLine(ctx) || "&nbsp;"
        }</div></div>`;
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><style>${CSS}</style></head><body>
${head}
<div class="ttl">${bi(ctx, esc(title.ar), title.en)}</div>${body}
${sig}
</body></html>`;
}

const patientBlock = (ctx: DocCtx, p: Patient, extra: Array<[string, string]> = []) => {
  const age = p.birthYear ? new Date().getFullYear() - p.birthYear : null;
  const cell = (k: string, v: string) => `<div class="c"><span class="k">${k}</span><br/><b>${v}</b></div>`;
  return `<div class="meta">${cell(bl(ctx, "المريض", "Patient"), esc(p.name))}${age != null ? cell(bl(ctx, "العمر", "Age"), String(age)) : ""}${
    p.phone ? cell(bl(ctx, "الهاتف", "Phone"), `<bdi dir="ltr">${esc(p.phone)}</bdi>`) : ""
  }${extra.map(([k, v]) => cell(k, v)).join("")}</div>`;
};

const cards = (items: Array<{ k: string; v: string; tone?: "red" | "green" | "blue" }>) =>
  `<div class="cards">${items.map((c) => `<div class="card ${c.tone ?? ""}"><div class="k">${c.k}</div><div class="v">${c.v}</div></div>`).join("")}</div>`;

/** مخطط أسنان للقراءة: المخطّط (أزرق) والمنجز (أخضر) والمفقود (مشطوب) — يظهر في كشف الحساب إن وُجدت بنود بأسنان */
const UPPER = ["18", "17", "16", "15", "14", "13", "12", "11", "21", "22", "23", "24", "25", "26", "27", "28"];
const LOWER = ["48", "47", "46", "45", "44", "43", "42", "41", "31", "32", "33", "34", "35", "36", "37", "38"];
function teethChart(ctx: DocCtx, patient: Patient, plans: PlanFin[]): string {
  const planned = new Set<string>();
  const done = new Set<string>();
  for (const x of plans) for (const it of x.plan.items) for (const t of itemTeeth(it)) (it.done ? done : planned).add(t);
  if (!planned.size && !done.size) return "";
  const cell = (t: string) => {
    const cls = done.has(t) && !planned.has(t) ? "dn" : planned.has(t) ? "pl" : patient.teeth?.[t] === "missing" ? "ms" : "";
    return `<td class="${cls}">${t}</td>`;
  };
  const row = (arr: string[]) => `<tr>${arr.slice(0, 8).map(cell).join("")}<td class="gap"></td>${arr.slice(8).map(cell).join("")}</tr>`;
  return `<h3 class="sec">${bi(ctx, "مخطط الأسنان", "Dental chart")}</h3>
<table class="tc">${row(UPPER)}${row(LOWER)}</table>
<div class="legend"><i style="background:#398FB4"></i>${bl(ctx, "مخطّط", "Planned")}<i style="background:#188A78"></i>${bl(ctx, "منجز", "Done")}<i style="background:#E5E7EB"></i>${bl(ctx, "مفقود", "Missing")}</div>`;
}

/** رأس الشخصية كـSVG مضمَّن (للمستندات الموجّهة للمريض) */
function mascotHead(size = 74): string {
  const p = CHARACTER_PARTS.head;
  const [x0, y0, x1, y1] = p.box;
  const w = x1 - x0;
  const h = y1 - y0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${Math.round((size * h) / w)}" viewBox="${x0} ${y0} ${w} ${h}">${p.shapes
    .map(([fill, d]) => `<path d="${d}" fill="${fill}" fill-rule="evenodd"/>`)
    .join("")}</svg>`;
}

/**
 * ورقة «شرح الخطة للمريض»: لغة مبسّطة بلا أسعار. الجمجمة في الترويسة، ثم مخطط الأسنان، ثم خطوات العلاج
 * (القادمة أولًا ثم المنجزة) لكل خطة. للأسعار والدفعات استعمل كشف الحساب.
 */
export function explainHtml(ctx: DocCtx, patient: Patient, plans: PlanFin[]): string {
  const withItems = plans.filter((x) => x.plan.items.length);
  const toothLabel = (it: Parameters<typeof itemTeeth>[0]) => {
    const t = itemTeeth(it);
    return t.length ? ` <small>${bl(ctx, "سن", "Tooth")} ${esc(t.join("،"))}</small>` : "";
  };
  const block = withItems
    .map((x) => {
      const todo = x.plan.items.filter((i) => !i.done);
      const done = x.plan.items.filter((i) => i.done);
      const li = (it: (typeof todo)[number], i: number, ok: boolean) =>
        `<tr><td class="num" style="width:34px"><b>${ok ? "✓" : i + 1}</b></td><td>${esc(it.procedure)}${toothLabel(it)}</td></tr>`;
      const rows = [...todo.map((it, i) => li(it, i, false)), ...done.map((it, i) => li(it, i, true))].join("");
      const prog = `${done.length} / ${x.plan.items.length}`;
      return `<h3 class="sec">${esc(x.plan.title)} <small>${bl(ctx, "المنجز", "Done")}: ${prog}</small></h3>
<table><thead><tr><th style="width:34px">#</th><th>${bi(ctx, "الخطوة", "Step")}</th></tr></thead><tbody>${rows}</tbody></table>`;
    })
    .join("");
  const hello = `<div class="meta" style="align-items:center;gap:14px;flex-wrap:nowrap">${SHOW_MASCOTS ? `<div style="flex:none">${mascotHead()}</div>` : ""}<div class="c" style="flex:1"><b>${bl(
    ctx,
    "خطة علاجك باختصار",
    "Your treatment plan at a glance",
  )}</b><br/><span class="k">${
    withItems.length ? "هذه الأسنان والخطوات التي اتفقنا عليها، وسنخبرك بموعد كل خطوة." : "لا توجد خطة علاج مسجّلة بعد."
  }</span></div></div>`;
  const body = `${patientBlock(ctx, patient)}
${hello}
${teethChart(ctx, patient, withItems)}
${block}
<div class="note">${bl(ctx, "إن شعرت بألم أو تورّم أو لاحظت أي شيء غير معتاد بين المواعيد، تواصل معنا فورًا.", "If you feel pain, swelling, or anything unusual between visits, contact us right away.")}</div>`;
  return page(ctx, "", { ar: "شرح خطة العلاج", en: "Your treatment plan" }, body, { signature: false });
}

/**
 * ملخص المريض بصفحة واحدة لنمطه (تقويم/زرع/عصب/تيجان/أطفال): الحقائق، تقدّم الخطة، آخر الزيارات والقادمة، والمتبقي ماليًا.
 * `money: false` يخفي المالية (لمن لا يملك صلاحية المدفوعات).
 */
export function typeSummaryHtml(ctx: DocCtx, patient: Patient, s: TypeSummary, o: { money?: boolean } = {}): string {
  const f = (n: number) => esc(fmtMoney(n, ctx.currency));
  const showMoney = o.money !== false && !!s.money;
  const top = cards([
    ...(s.progress.total ? [{ k: bl(ctx, "المنجز من الخطة", "Plan progress"), v: `${s.progress.done} / ${s.progress.total}`, tone: "blue" as const }] : []),
    ...(showMoney && s.money
      ? [
          { k: bl(ctx, "المدفوع", "Paid"), v: f(s.money.paid), tone: "green" as const },
          { k: bl(ctx, "المتبقي", "Remaining"), v: s.money.remaining > 0 ? f(s.money.remaining) : bl(ctx, "مسدَّد", "Settled"), tone: s.money.remaining > 0 ? ("red" as const) : ("green" as const) },
        ]
      : []),
  ]);
  const factRows = s.facts.map(([k, v]) => `<tr><td style="width:38%"><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`).join("");
  const itemRows = s.items
    .map((it, i) => `<tr><td class="num" style="width:34px"><b>${it.done ? "✓" : i + 1}</b></td><td>${esc(it.procedure)}${it.teeth.length ? ` <small>${bl(ctx, "سن", "Tooth")} ${esc(it.teeth.join("،"))}</small>` : ""}</td></tr>`)
    .join("");
  const dateRows = (list: { date: string; procedure: string }[]) =>
    list.map((v) => `<tr><td class="num" style="width:92px">${esc(v.date)}</td><td>${esc(v.procedure)}</td></tr>`).join("");
  const section = (title: string, rows: string) => (rows ? `<h3 class="sec">${title}</h3><table><tbody>${rows}</tbody></table>` : "");
  const body = `${patientBlock(ctx, patient)}
${top}
${section(bi(ctx, "الحالة", "Status"), factRows)}
${section(bi(ctx, "بنود الخطة", "Plan items"), itemRows)}
${section(bi(ctx, "آخر الزيارات", "Recent visits"), dateRows(s.visits))}
${section(bi(ctx, "المواعيد القادمة", "Upcoming"), dateRows(s.upcoming))}
${!factRows && !itemRows && !s.visits.length ? `<div class="note">${bl(ctx, "لا بيانات مسجّلة بعد لهذا النمط.", "No data recorded yet for this type.")}</div>` : ""}`;
  return page(ctx, "", { ar: `ملخص ${s.label}`, en: "Treatment summary" }, body, { signature: false });
}

/** وصفة طبية */
export function rxHtml(ctx: DocCtx, patient: Patient, rx: Prescription): string {
  const rows = rx.lines
    .map((l, i) => `<tr><td class="num">${i + 1}</td><td><b>${esc(l.drug)}</b></td><td>${l.dosage ? esc(l.dosage) : "—"}</td></tr>`)
    .join("");
  const body = `${patientBlock(ctx, patient, [[bl(ctx, "تاريخ الوصفة", "Date"), esc(rx.date)]])}
<div class="rx-mark">Rx</div>
<table><thead><tr><th style="width:36px">#</th><th>${bi(ctx, "الدواء", "Medication")}</th><th>${bi(ctx, "الجرعة وطريقة الاستعمال", "Dosage & directions")}</th></tr></thead><tbody>${rows || `<tr><td colspan="3">—</td></tr>`}</tbody></table>
${rx.notes ? `<div class="note"><b>${bl(ctx, "تعليمات", "Instructions")}:</b> ${nl2br(rx.notes)}</div>` : ""}
<p style="text-align:center;margin-top:14px">${bi(ctx, "مع تمنياتنا بالشفاء العاجل.", "Wishing you a speedy recovery.")}</p>`;
  return page(ctx, "RX", { ar: "وصفة طبية", en: "Prescription" }, body);
}

/** كشف حساب مريض */
export function statementHtml(
  ctx: DocCtx,
  patient: Patient,
  sessions: ClinicSession[],
  payments: Payment[],
  /** مالية خطط العلاج (اختياري): تُطبع قبل الجلسات */
  plans?: PlanFin[],
): string {
  const f = (n: number) => esc(fmtMoney(n, ctx.currency));
  const charged = sessions.reduce((a, s) => a + s.cost, 0);
  const paid = payments.reduce((a, p) => a + p.amount, 0);
  const balance = charged - paid;
  const usd = (a?: { amount: number }) => (a ? `<small>${esc(fmtUsd(a.amount))}</small>` : "");
  const sRows = [...sessions]
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map(
      (s) =>
        `<tr><td class="num">${esc(s.date)}</td><td>${esc(s.procedure)}${s.tooth ? ` <small>${bl(ctx, "سن", "Tooth")} ${esc(s.tooth)}</small>` : ""}</td><td class="num">${f(s.cost)}${usd(s.foreign)}</td></tr>`,
    )
    .join("");
  const pRows = [...payments]
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((p) => `<tr><td class="num">${esc(p.date)}</td><td>${esc(p.note ?? "")}</td><td class="num">${f(p.amount)}${usd(p.foreign)}</td></tr>`)
    .join("");
  const planBlock = (plans ?? [])
    .filter((x) => x.plan.items.length)
    .map((x) => {
      const rows = x.plan.items
        .map((it) => {
          const st = x.items.get(it.id);
          const teeth = itemTeeth(it);
          const tl = teeth.length ? ` <small>${bl(ctx, "سن", "Tooth")} ${esc(teeth.join("،"))}</small>` : it.tooth ? ` <small>${bl(ctx, "سن", "Tooth")} ${esc(it.tooth)}</small>` : "";
          return `<tr><td>${esc(it.procedure)}${tl}</td><td class="num">${f(it.cost)}${it.discount ? `<small>${bl(ctx, "خصم", "Discount")} ${f(it.discount)}${it.discountNote ? ` — ${esc(it.discountNote)}` : ""}</small>` : ""}</td><td class="num">${f(itemNet(it))}</td><td>${it.done ? bl(ctx, "منجز", "Done") : bl(ctx, "قيد الخطة", "Planned")}${st ? `<small>${PAY_LABEL[st.status]}</small>` : ""}</td></tr>`;
        })
        .join("");
      return `<h3 class="sec">${esc(x.plan.title)}</h3><table><thead><tr><th>${bi(ctx, "البند", "Item")}</th><th>${bi(ctx, "التكلفة", "Cost")}</th><th>${bi(ctx, "الصافي", "Net")}</th><th>${bi(ctx, "الحالة", "Status")}</th></tr></thead><tbody>${rows}</tbody></table>
<div class="sum"><div class="r"><span>${bl(ctx, "الصافي", "Net")}</span><b>${f(x.net)}</b></div><div class="r"><span>${bl(ctx, "المدفوع", "Paid")}</span><b>${f(x.paid)}</b></div>${x.discount ? `<div class="r"><span>${bl(ctx, "إجمالي الخصم", "Total discount")}</span><b>${f(x.discount)}</b></div>` : ""}<div class="r big"><span>${bl(ctx, "المتبقي", "Remaining")}</span><span>${f(x.remaining)}</span></div></div>`;
    })
    .join("");
  const paidIn = payments.filter((p) => p.amount > 0).reduce((a, p) => a + p.amount, 0);
  const refunded = payments.filter((p) => p.amount < 0).reduce((a, p) => a - p.amount, 0);
  const owing = Math.max(0, balance);
  const top = cards([
    { k: bl(ctx, "المنجز (مستحق)", "Charged"), v: f(charged), tone: "blue" },
    { k: bl(ctx, "المدفوع", "Paid"), v: f(paidIn), tone: "green" },
    ...(refunded ? [{ k: bl(ctx, "المسترَد", "Refunded"), v: f(refunded) }] : []),
    { k: bl(ctx, "المتبقي", "Balance due"), v: owing > 0 ? f(owing) : bl(ctx, "مسدَّد", "Settled"), tone: owing > 0 ? ("red" as const) : ("green" as const) },
  ]);
  const body = `${patientBlock(ctx, patient)}
${top}
${plans?.length ? teethChart(ctx, patient, plans) : ""}
${planBlock}
<h3 class="sec">${bi(ctx, "الجلسات", "Sessions")}</h3><table><thead><tr><th style="width:92px">${bi(ctx, "التاريخ", "Date")}</th><th>${bi(ctx, "الإجراء", "Procedure")}</th><th>${bi(ctx, "التكلفة", "Cost")}</th></tr></thead><tbody>${sRows || `<tr><td colspan="3">—</td></tr>`}</tbody></table>
<h3 class="sec">${bi(ctx, "الدفعات", "Payments")}</h3><table><thead><tr><th style="width:92px">${bi(ctx, "التاريخ", "Date")}</th><th>${bi(ctx, "ملاحظة", "Note")}</th><th>${bi(ctx, "المبلغ", "Amount")}</th></tr></thead><tbody>${pRows || `<tr><td colspan="3">—</td></tr>`}</tbody></table>
<div class="sum"><div class="r"><span>${bl(ctx, "المستحق", "Charged")}</span><b>${f(charged)}</b></div><div class="r"><span>${bl(ctx, "المدفوع", "Paid")}</span><b>${f(paid)}</b></div><div class="r big"><span>${owing > 0 ? bl(ctx, "المتبقي", "Balance due") : bl(ctx, "الحساب", "Account")}</span><span>${owing > 0 ? f(owing) : bl(ctx, "مسدَّد", "Settled")}</span></div></div>`;
  return page(ctx, "ST", { ar: "كشف حساب", en: "Statement of account" }, body, { signature: false });
}

export type ReceiptDoc = { payment: Payment; /** عنوان خطة العلاج المدفوع لها */ planTitle?: string; /** رصيد المريض بعد هذه الدفعة (موجب = متبقٍ عليه) */ balance: number; /** المتبقي من الخطة بعد الدفعة */ planRemaining?: number };

/** إيصال استلام دفعة */
export function receiptHtml(ctx: DocCtx, patient: Patient, r: ReceiptDoc): string {
  const f = (n: number) => esc(fmtMoney(n, ctx.currency));
  const p = r.payment;
  const top = cards([
    { k: bl(ctx, "المبلغ المستلَم", "Amount received"), v: f(p.amount), tone: "green" },
    ...(r.planRemaining != null ? [{ k: bl(ctx, "المتبقي من الخطة", "Plan remaining"), v: f(Math.max(0, r.planRemaining)), tone: "blue" as const }] : []),
    { k: bl(ctx, "رصيد المريض", "Account balance"), v: r.balance > 0 ? f(r.balance) : bl(ctx, "مسدَّد", "Settled"), tone: r.balance > 0 ? ("red" as const) : ("green" as const) },
  ]);
  const body = `${patientBlock(ctx, patient, [[bl(ctx, "تاريخ الدفعة", "Payment date"), esc(p.date)], ...(r.planTitle ? ([[bl(ctx, "عن", "For"), esc(r.planTitle)]] as Array<[string, string]>) : [])])}
${top}
<table><thead><tr><th>${bi(ctx, "البيان", "Description")}</th><th>${bi(ctx, "المبلغ", "Amount")}</th></tr></thead><tbody><tr><td>${esc(p.note || "دفعة من حساب العلاج")}</td><td class="num">${f(p.amount)}${p.foreign ? `<small>${esc(fmtUsd(p.foreign.amount))}</small>` : ""}</td></tr></tbody></table>`;
  return page(ctx, "RC", { ar: "إيصال استلام", en: "Payment receipt" }, body);
}

/** تقرير الربح الشهري */
export function profitHtml(ctx: DocCtx, r: ProfitReport): string {
  const f = (n: number) => esc(fmtMoney(n, ctx.currency));
  const rows = (items: string[][], head: string[]) =>
    items.length
      ? `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${items.map((x) => `<tr>${x.map((c, i) => `<td${i > 0 ? ' class="num"' : ""}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`
      : `<div class="meta">${bl(ctx, "لا بيانات", "No data")}</div>`;
  const top = cards([
    { k: `${bl(ctx, "المقبوض (صافي)", "Collected (net)")}${r.refunds ? `<br/><small>${bl(ctx, "منها استرداد", "incl. refunds")} ${f(r.refunds)}</small>` : ""}`, v: f(r.collected), tone: "blue" },
    { k: bl(ctx, "المصاريف", "Expenses"), v: f(r.expenses) },
    { k: bl(ctx, "صافي الربح", "Net profit"), v: f(r.net), tone: r.net >= 0 ? "green" : "red" },
  ]);
  const body = `<div class="meta"><div class="c"><b>${esc(monthLabel(r.month))}</b></div><div class="c"><span class="k">${bl(ctx, "المستحق الجديد (علاجات/ذمم)", "New charges")}</span> <b>${f(r.charged)}</b></div></div>
${top}
<h3 class="sec">${bi(ctx, "المصاريف حسب النوع", "Expenses by category")}</h3>${rows(r.expenseByCat.map((x) => [esc(x.cat), f(x.total)]), [bi(ctx, "النوع", "Category"), bi(ctx, "المبلغ", "Amount")])}
<h3 class="sec">${bi(ctx, "الإيراد حسب الإجراء", "Revenue by procedure")}</h3>${rows(r.byProcedure.map((x) => [esc(x.name), String(x.count), f(x.total)]), [bi(ctx, "الإجراء", "Procedure"), bi(ctx, "العدد", "Count"), bi(ctx, "الإيراد", "Revenue")])}
<h3 class="sec">${bi(ctx, "ربح الخطط (المقبوض والمصاريف المربوطة بها)", "Plan profit")}</h3>${rows(r.byPlan.map((x) => [`${esc(x.patient)} — ${esc(x.title)}`, f(x.collected), f(x.expenses), f(x.profit)]), [bi(ctx, "الخطة", "Plan"), bi(ctx, "المقبوض", "Collected"), bi(ctx, "المصاريف", "Expenses"), bi(ctx, "الربح", "Profit")])}`;
  return page(ctx, "", { ar: "تقرير الربح الشهري", en: "Monthly profit report" }, body, { signature: false });
}

/** تقرير طبي بنص حر */
export function medicalReportHtml(ctx: DocCtx, patient: Patient, text: string): string {
  const body = `${patientBlock(ctx, patient)}<div class="body">${nl2br(text.trim() || "—")}</div>`;
  return page(ctx, "MR", { ar: "تقرير طبي", en: "Medical report" }, body);
}

/** إجازة مرضية */
export function sickLeaveHtml(ctx: DocCtx, patient: Patient, o: { days: number; from: string; reason?: string }): string {
  const days = Math.max(1, Math.round(o.days));
  const body = `${patientBlock(ctx, patient)}
${cards([
  { k: bl(ctx, "مدة الراحة", "Rest period"), v: `${days} ${days === 1 ? "يوم" : "أيام"}`, tone: "blue" },
  { k: bl(ctx, "اعتبارًا من", "From"), v: esc(o.from) },
])}
<div class="body"><p>أشهد أنا الموقّع أدناه بأن المريض المذكور أعلاه راجع العيادة بتاريخ ${esc(o.from)}، وتستدعي حالته الراحة لمدة <b>${days}</b> ${days === 1 ? "يوم" : "أيام"} اعتبارًا من تاريخ ${esc(o.from)}.</p>
${o.reason ? `<p><b>${bl(ctx, "التشخيص/السبب", "Diagnosis/Reason")}:</b> ${nl2br(o.reason)}</p>` : ""}
<p>أعطي هذا التقرير بناءً على طلبه.</p></div>`;
  return page(ctx, "SL", { ar: "إجازة مرضية", en: "Sick leave certificate" }, body);
}

/** نموذج موافقة مستنيرة مع مكان توقيع المريض والطبيب */
export function consentHtml(ctx: DocCtx, patient: Patient, title: string, body: string, signature?: Signature | null): string {
  const html = `${patientBlock(ctx, patient)}<div class="body">${nl2br(body)}</div>
<div class="sigrow"><div class="sigline">${signatureSvg(signature)}${bl(ctx, "توقيع المريض / الولي", "Patient / guardian signature")}<br/>${esc(consentSigner(patient).isGuardian ? `${consentSigner(patient).label}: ${consentSigner(patient).name}` : patient.name)}</div>
<div class="stamp">${ctx.stamp ? `<img src="${esc(ctx.stamp)}" alt=""/>` : bl(ctx, "الختم", "Stamp")}</div>
<div class="sigline">${bl(ctx, "الطبيب", "Doctor")}<br/>${doctorLine(ctx) || "&nbsp;"}</div></div>`;
  return page(ctx, "CN", { ar: title, en: "Informed consent" }, html, { signature: false });
}

/** تقرير قياسات اللثة */
export function perioHtml(ctx: DocCtx, patient: Patient, date: string, teeth: Record<string, { pd: Array<number | null>; bop: boolean; rec?: number; mob?: number }>, st: { teeth: number; avg: number; deepSites: number; deepPct: number; bopPct: number }): string {
  const rows = Object.keys(teeth)
    .sort((a, b) => Number(a) - Number(b))
    .map((k) => {
      const t = teeth[k];
      const cell = (v: number | null) => `<td class="num"${v != null && v >= 4 ? ' style="background:#fee2e2;font-weight:700"' : ""}>${v ?? "—"}</td>`;
      return `<tr><td><b>${esc(k)}</b></td>${t.pd.map(cell).join("")}<td>${t.bop ? bl(ctx, "نعم", "Yes") : "—"}</td><td class="num">${t.rec ?? "—"}</td><td class="num">${t.mob ?? "—"}</td></tr>`;
    })
    .join("");
  const top = cards([
    { k: bl(ctx, "متوسط عمق الجيب", "Mean pocket depth"), v: `${st.avg.toFixed(1)} mm`, tone: "blue" },
    { k: bl(ctx, "مواقع ≥ 4 مم", "Sites ≥ 4 mm"), v: `${st.deepSites} (${Math.round(st.deepPct * 100)}%)`, tone: st.deepSites ? "red" : "green" },
    { k: bl(ctx, "نزف عند الفحص", "Bleeding on probing"), v: `${Math.round(st.bopPct * 100)}%` },
  ]);
  const body = `${patientBlock(ctx, patient, [[bl(ctx, "تاريخ الفحص", "Exam date"), esc(date)]])}
${top}
<table><thead><tr><th>${bi(ctx, "السن", "Tooth")}</th><th>د-وحشي</th><th>د-وسط</th><th>د-أنسي</th><th>ل-وحشي</th><th>ل-وسط</th><th>ل-أنسي</th><th>${bi(ctx, "نزف", "BOP")}</th><th>${bi(ctx, "تراجع", "Rec.")}</th><th>${bi(ctx, "حركة", "Mob.")}</th></tr></thead><tbody>${rows}</tbody></table>
<div class="foot">د = دهليزي، ل = لساني. الخلايا الحمراء عمق ≥ 4 مم.</div>`;
  return page(ctx, "PR", { ar: "مخطط اللثة", en: "Periodontal chart" }, body, { signature: false });
}

export type InvoiceDoc = { number: number; date: string; lines: Array<{ desc: string; qty: number; price: number }>; discount: number; /** رصيد المريض الحالي (ذمة) */ balance: number; notes?: string };

/** فاتورة مرقّمة */
export function invoiceHtml(ctx: DocCtx, patient: Patient, inv: InvoiceDoc): string {
  const sub = inv.lines.reduce((a, l) => a + l.qty * l.price, 0);
  const total = Math.max(0, sub - inv.discount);
  const m = (n: number) => esc(fmtMoney(n, ctx.currency));
  const rows = inv.lines
    .map((l, i) => `<tr><td class="num">${i + 1}</td><td>${esc(l.desc)}</td><td class="num">${l.qty}</td><td class="num">${m(l.price)}</td><td class="num">${m(l.qty * l.price)}</td></tr>`)
    .join("");
  const body = `${patientBlock(ctx, patient, [[bl(ctx, "رقم الفاتورة", "Invoice no."), String(inv.number)], [bl(ctx, "التاريخ", "Date"), esc(inv.date)]])}
<table><thead><tr><th style="width:34px">#</th><th>${bi(ctx, "البند", "Item")}</th><th>${bi(ctx, "الكمية", "Qty")}</th><th>${bi(ctx, "السعر", "Price")}</th><th>${bi(ctx, "المجموع", "Total")}</th></tr></thead><tbody>${rows}</tbody></table>
<div class="sum"><div class="r"><span>${bl(ctx, "المجموع", "Subtotal")}</span><b>${m(sub)}</b></div>${inv.discount ? `<div class="r"><span>${bl(ctx, "الحسم", "Discount")}</span><b>${m(inv.discount)}</b></div>` : ""}<div class="r big"><span>${bl(ctx, "الصافي", "Total due")}</span><span>${m(total)}</span></div><div class="r"><span>${bl(ctx, "رصيد حساب المريض الحالي", "Current account balance")}</span><b>${m(inv.balance)}</b></div></div>${inv.notes ? `<div class="note">${nl2br(inv.notes)}</div>` : ""}`;
  return page(ctx, "INV", { ar: "فاتورة", en: "Invoice" }, body, { no: `INV-${String(inv.number).padStart(4, "0")}` });
}

/** يدمج عدة مستندات HTML في ملف واحد، كل مستند في صفحة مستقلة */
export function combineHtml(docs: string[]): string {
  if (docs.length <= 1) return docs[0] ?? "";
  const css = /<style>([\s\S]*?)<\/style>/.exec(docs[0])?.[1] ?? "";
  const bodies = docs.map((d) => /<body>([\s\S]*?)<\/body>/.exec(d)?.[1] ?? "");
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><style>${css}.pg{page-break-after:always;break-after:page}.pg:last-child{page-break-after:auto;break-after:auto}</style></head><body>${bodies.map((b) => `<div class="pg">${b}</div>`).join("")}</body></html>`;
}
