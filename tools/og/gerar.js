// Gera as prévias de link (og:image, 1200x630) do portfólio.
// Uso, na raiz do repositório, com um servidor local na porta 8765:
//   python3 -m http.server 8765 &  node tools/og/gerar.js
// Depois rode python3 journal/build.py para o journal apontar para as imagens.
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "../..");
const BASE = process.env.OG_BASE || "http://127.0.0.1:8765";
const OUT = path.join(ROOT, "img/og");
fs.mkdirSync(OUT, { recursive: true });

// posts: lidos da lista do journal já gerada
const list = fs.readFileSync(path.join(ROOT, "journal/index.html"), "utf8");
const posts = [...list.matchAll(/<a class="post[^"]*" href="\/journal\/([^/]+)\/"[^>]*>.*?<img src="([^"]+)".*?<time[^>]*>([^<]+)<\/time> · (\d+) min<\/span><b>(.*?)<\/b>/g)]
  .map(m => ({ slug: m[1], cover: m[2], date: m[3], min: m[4], title: m[5] }));

const jobs = [
  { file: "home.jpg", kind: "home", tint: "#0ea5e9", eye: "portfólio", title: "eu crio <em>software</em>.", sub: "Desenvolvedor, fundador da ARIM TECH e estudante de engenharia de computação." },
  { file: "projetos.jpg", kind: "proj", tint: "#f97316", eye: "projetos", title: "coisas que estão <em>no ar</em>.", sub: "Sites, sistemas e apps que eu construí, do zero ao lançamento.", url: "carlosmirandd.github.io/projetos" },
  { file: "journal.jpg", kind: "jr", tint: "#7c3aed", eye: "journal", title: "textos e <em>anotações</em>.", sub: "Relatórios e reflexões de quem constrói software.", url: "carlosmirandd.github.io/journal", covers: posts.map(p => p.cover) },
  ...posts.map(p => ({ file: `journal-${p.slug}.jpg`, kind: "post", tint: "#ffd23f", eye: `journal · ${p.date} · ${p.min} min`, title: p.title, cover: p.cover, url: "carlosmirandd.github.io/journal" })),
];

(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (const j of jobs) {
    const q = new URLSearchParams({ kind: j.kind, tint: j.tint, eye: j.eye, title: j.title, sub: j.sub || "", url: j.url || "carlosmirandd.github.io" });
    if (j.cover) q.set("cover", j.cover);
    (j.covers || []).forEach(c => q.append("cover", c));
    await page.goto(`${BASE}/tools/og/card.html?${q}`);
    await page.waitForFunction(() => document.body.dataset.ready && [...document.images].every(i => i.complete));
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(OUT, j.file), type: "jpeg", quality: 88 });
    console.log("img/og/" + j.file);
  }
  await b.close();
})();
