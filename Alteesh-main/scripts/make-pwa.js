/** node scripts/make-pwa.js web-dist — يضيف manifest والأيقونات وService Worker إلى ناتج التصدير */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const out = path.resolve(process.argv[2] || "web-dist");
const src = path.join(__dirname, "..", "web-pwa");
for (const f of fs.readdirSync(src)) if (f !== "sw.js") fs.copyFileSync(path.join(src, f), path.join(out, f));

const htmlPath = path.join(out, "index.html");
const head = [
  '<link rel="manifest" href="/manifest.webmanifest">',
  '<link rel="apple-touch-icon" href="/icon-180.png">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-title" content="Planner">',
  '<meta name="theme-color" content="#ffffff">',
  '<script src="/register.js" defer></script>',
].join("");
let html = fs.readFileSync(htmlPath, "utf8");
if (!html.includes("manifest.webmanifest")) {
  if (!html.includes("</head>")) throw new Error("index.html بلا </head>");
  // viewport-fit=cover للحواف الآمنة، وخط 16px يمنع تكبير Safari عند الكتابة
  const viewport = '<meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover">';
  const style = "<style>input,textarea,select{font-size:16px!important}</style>";
  const page = /<meta name="viewport"[^>]*>/.test(html) ? html.replace(/<meta name="viewport"[^>]*>/, viewport) : html.replace("</head>", viewport + "</head>");
  fs.writeFileSync(htmlPath, page.replace("</head>", head + style + "</head>"));
}

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
const skip = new Set(["sw.js", "_headers", "_redirects", ".assetsignore"]);
const files = walk(out)
  .map((f) => path.relative(out, f).split(path.sep).join("/"))
  .filter((f) => !skip.has(f) && !f.endsWith(".map"))
  .sort();

const sw = fs.readFileSync(path.join(src, "sw.js"), "utf8");
const hash = crypto.createHash("sha256").update(sw);
for (const f of files) hash.update(f).update(fs.readFileSync(path.join(out, f)));
// Cloudflare يعيد توجيه /index.html إلى /
const urls = files.map((f) => (f === "index.html" ? "/" : "/" + encodeURI(f)));
fs.writeFileSync(path.join(out, "sw.js"), sw.replace("__VERSION__", hash.digest("hex").slice(0, 12)).replace("__FILES__", () => JSON.stringify(urls)));
console.log(`PWA: ${urls.length} ملفًا للعمل دون إنترنت`);
