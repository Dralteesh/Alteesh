// صفحة HTML ثابتة للخصوصية/الشروط من أقسام legal.ts (G2). نقي بلا اعتماديات.
import { LEGAL_UPDATED, type LegalSection } from "@/lib/account/legal";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function legalPageHtml(title: string, sections: LegalSection[]): string {
  const body = sections.map((s) => `<section><h2>${esc(s.title)}</h2><p>${esc(s.body)}</p></section>`).join("\n");
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
body{font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;line-height:1.9;max-width:42rem;margin:0 auto;padding:1.5rem;background:#fff;color:#1a1a1a}
h1{font-size:1.5rem}h2{font-size:1.1rem;margin:1.4rem 0 .2rem}p{margin:0;color:#444}.u{color:#777;font-size:.85rem}
@media(prefers-color-scheme:dark){body{background:#111;color:#eee}p{color:#bbb}.u{color:#888}}
</style>
</head>
<body>
<h1>${esc(title)}</h1>
<p class="u">آخر تحديث: ${esc(LEGAL_UPDATED)}</p>
${body}
</body>
</html>
`;
}
