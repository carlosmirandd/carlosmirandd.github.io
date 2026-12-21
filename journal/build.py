#!/usr/bin/env python3
"""Gera o /journal estático a partir de journal/src/*.md.

Uso (na raiz do repositório):
    pip install markdown pygments pillow   # uma vez
    python3 journal/build.py

Cada post é um arquivo journal/src/<slug>.md começando com:
    ---
    title: título do post
    date: 2026-11-16
    description: uma linha que aparece na lista e no feed
    tags: tag-um, tag-dois
    draft: true               # opcional: não publica
    ---
Arquivos que começam com "_" são ignorados (ex.: _modelo.md).

Saída: journal/index.html, journal/<slug>/index.html e journal/index.xml (RSS).
Arquivos do post (imagens, gráficos, páginas HTML de artefatos, dados) ficam na
pasta journal/src/<slug>/ e são copiados para journal/<slug>/. Dentro do texto
use o nome relativo: ![legenda](grafico.webp).

Recursos do texto (veja journal/src/_modelo.md):
  * imagens com legenda:  ![alt](arquivo.webp "legenda")
  * imagens por tema:     ![alt](claro.png){.only-light}  ![alt](escuro.png){.only-dark}
  * avisos:               > [!note] título   (note, tip, warning, important, caution)
  * código com realce, recolhível com <details markdown="1">
  * abas:                 ::: tabs  /  === título da aba  /  :::
  * tabelas, notas de rodapé, fórmulas ($$ ... $$ e \\( ... \\))
  * artefatos: <iframe src="arquivo.html" height="420"></iframe>, <video>, <audio>
"""
import email.utils
import datetime as dt
import html
import math
import re
import shutil
import sys
from pathlib import Path

try:
    import markdown
except ImportError:
    sys.exit("falta a biblioteca: pip install markdown")
try:
    import pygments  # noqa: F401
    HAS_PYGMENTS = True
except ImportError:
    HAS_PYGMENTS = False
try:
    from PIL import Image
except ImportError:
    Image = None

ROOT = Path(__file__).resolve().parent.parent
J = ROOT / "journal"
SRC = J / "src"
SITE = "https://carlosmirandd.github.io"
AUTHOR = "miranda"
SUBTITLE = "textos e anotações."
MARK = "<!-- gerado por journal/build.py -->"
ASSET_V = "8"  # trocar junto com o ?v= da home quando assets/home.css ou home.js mudarem
MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]

esc = html.escape


def parse(path):
    raw = path.read_text(encoding="utf-8")
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n(.*)$", raw, re.S)
    if not m:
        sys.exit(f"{path.name}: faltou o bloco --- no começo do arquivo")
    meta = {}
    for line in m.group(1).splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            meta[k.strip().lower()] = v.strip().strip('"').strip("'")
    for k in ("title", "date"):
        if not meta.get(k):
            sys.exit(f"{path.name}: falta '{k}' no cabeçalho")
    try:
        date = dt.date.fromisoformat(meta["date"])
    except ValueError:
        sys.exit(f"{path.name}: a data deve ser AAAA-MM-DD")
    body = m.group(2).strip()
    words = len(re.findall(r"\w+", re.sub(r"```.*?```", " ", body, flags=re.S)))
    return {
        "slug": meta.get("slug") or path.stem,
        "title": meta["title"],
        "date": date,
        "description": meta.get("description", ""),
        "image": meta.get("image", ""),
        "tags": [t.strip() for t in meta.get("tags", "").split(",") if t.strip()],
        "draft": meta.get("draft", "").lower() in ("1", "true", "sim", "yes"),
        "body": body,
        "minutes": max(1, math.ceil(words / 200)),
    }


def pt_date(d):
    return f"{d.day} {MESES[d.month - 1]} {d.year}"


CALLOUTS = {"note": "nota", "tip": "dica", "warning": "atenção", "important": "importante", "caution": "cuidado"}


def protect_math(text, maths):
    """Tira as fórmulas do caminho do Markdown (ele estragaria _ e \\)."""
    def keep(display):
        def f(m):
            maths.append((display, m.group(1).strip()))
            return f"MATHTOKEN{len(maths) - 1}END"
        return f
    text = re.sub(r"\$\$(.+?)\$\$", keep(True), text, flags=re.S)
    text = re.sub(r"\\\[(.+?)\\\]", keep(True), text, flags=re.S)
    text = re.sub(r"\\\((.+?)\\\)", keep(False), text, flags=re.S)
    return text


def convert_callouts(text):
    lines, out, i = text.split("\n"), [], 0
    while i < len(lines):
        m = re.match(r"^>\s*\[!(\w+)\]\s*(.*)$", lines[i])
        if not m:
            out.append(lines[i])
            i += 1
            continue
        kind = m.group(1).lower()
        title = m.group(2).strip() or CALLOUTS.get(kind, kind)
        i += 1
        body = []
        while i < len(lines) and lines[i].startswith(">"):
            body.append(re.sub(r"^>\s?", "", lines[i]))
            i += 1
        out += ["", f'<div class="callout callout-{esc(kind)}" markdown="1">', "",
                f'<p class="callout-title">{esc(title)}</p>', "", *body, "", "</div>", ""]
    return "\n".join(out)


def convert_tabs(body):
    """::: tabs ... === título ... ::: vira um bloco de abas (as abas são montadas no navegador)."""
    lines, out, i, fence = body.split("\n"), [], 0, False
    while i < len(lines):
        line = lines[i]
        if re.match(r"^\s*(```|~~~)", line):
            fence = not fence
        if fence or not re.match(r"^:::\s*tabs\s*$", line):
            out.append(line)
            i += 1
            continue
        i += 1
        panels, cur, inner = [], None, False
        while i < len(lines):
            l = lines[i]
            if re.match(r"^\s*(```|~~~)", l):
                inner = not inner
            if not inner and re.match(r"^:::\s*$", l):
                i += 1
                break
            m = None if inner else re.match(r"^===\s+(.+?)\s*$", l)
            if m:
                cur = [m.group(1).strip().strip('"'), []]
                panels.append(cur)
            elif cur is not None:
                cur[1].append(l)
            i += 1
        out += ["", '<div class="tabs" markdown="1">', ""]
        for title, content in panels:
            out += [f'<div class="tabpanel" data-title="{esc(title)}" markdown="1">', "", *content, "", "</div>", ""]
        out += ["</div>", ""]
    return "\n".join(out)


def preprocess(body):
    body = convert_tabs(body)
    maths = []
    parts = re.split(r"(```.*?```|~~~.*?~~~)", body, flags=re.S)  # blocos de código ficam intactos
    for k in range(0, len(parts), 2):
        parts[k] = convert_callouts(protect_math(parts[k], maths))
    return "".join(parts), maths


def local_size(slug, rel):
    if Image is None:
        return ""
    f = SRC / slug / rel
    try:
        with Image.open(f) as im:
            return f' width="{im.width}" height="{im.height}"'
    except Exception:
        return ""


def fix_urls(h, slug):
    """Caminhos relativos viram /journal/<slug>/...; imagens locais ganham width/height."""
    def attr(m):
        name, url = m.group(1), m.group(2)
        if re.match(r"^(/|#|[a-z][a-z0-9+.-]*:)", url, re.I):
            return m.group(0)
        return f'{name}="/journal/{slug}/{url}"'
    h = re.sub(r'\b(src|href|poster)="([^"]*)"', attr, h)

    def dims(m):
        tag = m.group(0)
        if " width=" in tag:
            return tag
        s = re.search(r'src="/journal/' + re.escape(slug) + r'/([^"?#]+)', tag)
        return tag.replace("<img ", "<img" + local_size(slug, s.group(1)) + " ", 1) if s else tag
    return re.sub(r"<img [^>]*>", dims, h)


def figures(h):
    def one(img):
        cap = ""
        t = re.search(r' title="([^"]*)"', img)
        if t:
            img = img.replace(t.group(0), "")
            cap = f"<figcaption>{t.group(1)}</figcaption>"
        c = re.search(r'class="([^"]*)"', img)
        only = next((x for x in (c.group(1).split() if c else []) if x.startswith("only-")), "")
        cls = f' class="{only}"' if only else ""
        return f"<figure{cls}>{img}{cap}</figure>"

    def para(m):  # parágrafo só com imagens (uma ou mais): cada uma vira uma figura
        return "".join(one(i) for i in re.findall(r"<img [^>]*>", m.group(1)))
    return re.sub(r"<p>((?:\s*<img [^>]*>\s*)+)</p>", para, h)


def render_md(body, slug):
    body, maths = preprocess(body)
    exts = ["fenced_code", "tables", "toc", "footnotes", "sane_lists", "attr_list", "md_in_html"]
    cfg = {"toc": {"toc_depth": "2-3", "permalink": "#", "permalink_title": "link para esta seção"}}
    if HAS_PYGMENTS:
        exts.append("codehilite")
        cfg["codehilite"] = {"guess_lang": False, "css_class": "highlight"}
    md = markdown.Markdown(extensions=exts, extension_configs=cfg)
    out = md.convert(body)
    for n, (display, tex) in enumerate(maths):
        tag = f'<span class="math" data-d="{1 if display else 0}">{esc(tex)}</span>'
        out = out.replace(f"<p>MATHTOKEN{n}END</p>", tag).replace(f"MATHTOKEN{n}END", tag)
    out = re.sub(r"<table\b", '<div class="table-wrap"><table', out)
    out = out.replace("</table>", "</table></div>")
    out = re.sub(r"(<iframe\b(?![^>]*\bloading=)[^>]*)>", r'\1 loading="lazy">', out)
    out = re.sub(r"(<iframe\b[^>]*>\s*</iframe>)", r'<div class="embed">\1</div>', out)
    out = re.sub(r'<a href="(https?://[^"]+)"', r'<a href="\1" rel="noopener"', out)
    out = figures(out)
    out = fix_urls(out, slug)
    out = out.replace("<img ", '<img loading="lazy" ')
    return out, md.toc_tokens, bool(maths)


def toc_html(tokens):
    if sum(1 + len(t.get("children", [])) for t in tokens) < 2:
        return ""
    def li(t):
        kids = "".join(li(c) for c in t.get("children", []))
        kids = f"<ul>{kids}</ul>" if kids else ""
        return f'<li><a href="#{esc(t["id"])}">{esc(t["name"])}</a>{kids}</li>'
    return '<aside class="toc"><p class="tl">nesta página</p><ul>' + "".join(li(t) for t in tokens) + "</ul></aside>"


THEME_BTN = (
    '<button id="theme" type="button" aria-label="Alternar tema claro e escuro" title="Alternar tema">'
    '<svg class="i-sun" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
    '<svg class="i-moon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg></button>'
)


def site_block(name):
    """Pega o topo (ilha, links, tema) e o rodapé da home, para o journal ter a mesma moldura."""
    h = HOME.read_text(encoding="utf-8") if HOME.exists() else ""
    m = re.search(rf"<!-- site:{name} -->\n(.*?)\n<!-- /site:{name} -->", h, flags=re.S)
    return m.group(1) if m else ""


def page(title, description, body, path, wide=False, og_type="website", image=None, head_extra="", foot_extra=""):
    # prévia de link: img/og/<nome>.jpg feita por tools/og/gerar.js; sem ela, a capa ou a foto
    og_name = "journal-" + path.strip("/").split("/")[-1] if path.count("/") > 2 else path.strip("/") or "home"
    if (J.parent / "img" / "og" / f"{og_name}.jpg").exists():
        share = f"{SITE}/img/og/{og_name}.jpg"
        share_size = '\n<meta property="og:image:type" content="image/jpeg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">'
    else:
        share, share_size = image or SITE + "/img/carlos.webp", ""
    url = f"{SITE}{path}"
    return f"""<!doctype html>
{MARK}
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(description)}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(description)}">
<meta property="og:type" content="{og_type}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{share}">
<meta property="og:image:alt" content="{esc(title)}">{share_size}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{share}">
<meta name="theme-color" content="#000000">
<link rel="canonical" href="{url}">
<link rel="alternate" type="application/rss+xml" title="{AUTHOR}" href="/journal/index.xml">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='34' fill='%23ffd23f'/></svg>">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:ital,wght@0,400;0,500;0,700;1,400&display=swap" rel="stylesheet">
<script>var s=null;try{{s=localStorage.getItem("theme")}}catch(e){{}}document.documentElement.dataset.theme=s==="light"||s==="dark"?s:matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";</script>
<link rel="stylesheet" href="/assets/home.css?v={ASSET_V}">
<link rel="stylesheet" href="/journal/journal.css?v={ASSET_V}">
<noscript><style>.rise,.reveal{{opacity:1!important;filter:none!important;transform:none!important}}</style></noscript>
{head_extra}</head>
<body class="jr">
{site_block("top")}
<div class="wrap{' wide' if wide else ''}">
{body}
</div>
{site_block("foot")}
<script src="/assets/home.js?v={ASSET_V}"></script>
{foot_extra}</body>
</html>
"""


POST_JS = """<script>
(function(){
  var bar=document.querySelector(".progress i"),art=document.querySelector("article");
  if(bar&&art){var f=function(){var r=art.getBoundingClientRect(),t=r.height-innerHeight;bar.style.transform="scaleX("+Math.min(1,Math.max(0,-r.top/(t>0?t:1)))+")"};addEventListener("scroll",f,{passive:true});f()}
  document.querySelectorAll(".prose pre").forEach(function(pre){
    var w=pre.closest(".highlight");
    if(!w){w=document.createElement("div");w.className="highlight";pre.parentNode.insertBefore(w,pre);w.appendChild(pre)}
    var b=document.createElement("button");b.type="button";b.className="copy";b.textContent="copiar";
    b.addEventListener("click",function(){
      navigator.clipboard.writeText(pre.innerText).then(function(){b.textContent="copiado";setTimeout(function(){b.textContent="copiar"},1500)}).catch(function(){})
    });
    w.appendChild(b);
  });
  document.querySelectorAll(".prose img").forEach(function(img){
    if(img.closest("a"))return;
    img.addEventListener("click",function(){
      var o=document.createElement("div");o.className="lb";
      var i=new Image();i.src=img.currentSrc||img.src;i.alt=img.alt;o.appendChild(i);
      o.addEventListener("click",function(){o.remove()});document.body.appendChild(o);
    });
  });
  document.querySelectorAll(".tabs").forEach(function(t,n){
    var panels=[].slice.call(t.children).filter(function(c){return c.classList.contains("tabpanel")});
    var bar=document.createElement("div");bar.className="tablist";bar.setAttribute("role","tablist");
    var btns=[];
    function sel(i,focus){btns.forEach(function(b,k){b.setAttribute("aria-selected",k===i?"true":"false");b.tabIndex=k===i?0:-1;panels[k].hidden=k!==i});if(focus)btns[i].focus()}
    panels.forEach(function(p,i){
      var b=document.createElement("button");b.type="button";b.setAttribute("role","tab");b.textContent=p.dataset.title;
      b.id="tab-"+n+"-"+i;p.id="panel-"+n+"-"+i;p.setAttribute("role","tabpanel");p.setAttribute("aria-labelledby",b.id);b.setAttribute("aria-controls",p.id);
      b.addEventListener("click",function(){sel(i)});
      b.addEventListener("keydown",function(e){
        if(e.key==="ArrowRight"){e.preventDefault();sel((i+1)%panels.length,true)}
        if(e.key==="ArrowLeft"){e.preventDefault();sel((i-1+panels.length)%panels.length,true)}
      });
      bar.appendChild(b);btns.push(b);
    });
    t.classList.add("js");t.insertBefore(bar,t.firstChild);sel(0);
  });
  document.addEventListener("keydown",function(e){if(e.key==="Escape"){var o=document.querySelector(".lb");if(o)o.remove()}});
})();
</script>
"""
MATH_HEAD = '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">\n'
MATH_JS = """<script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
<script>window.addEventListener("load",function(){document.querySelectorAll(".math").forEach(function(el){
  try{katex.render(el.textContent,el,{displayMode:el.dataset.d==="1",throwOnError:false})}catch(e){}})});</script>
"""


def list_page(posts):
    if posts:
        cards = []
        for i, p in enumerate(posts):
            img = (p.get("og_image") or "").replace(SITE, "")
            pic = (f'<span class="pim"><img src="{esc(img)}" alt="" width="1200" height="630" loading="lazy"></span>' if img
                   else '<span class="pim ph"></span>')
            desc = f'<span class="d">{esc(p["description"])}</span>' if p["description"] else ""
            cards.append(
                f'      <a class="post reveal" href="/journal/{esc(p["slug"])}/" style="--i:{i}">{pic}'
                f'<span class="pb"><span class="pm"><time datetime="{p["date"].isoformat()}">{pt_date(p["date"])}</time> · {p["minutes"]} min</span>'
                f'<b>{esc(p["title"])}</b>{desc}<span class="go">ler →</span></span></a>'
            )
        lst = '    <div class="posts">\n' + "\n".join(cards) + "\n    </div>"
    else:
        lst = '    <p class="m">nada publicado ainda.</p>'
    body = f"""  <main class="col">
    <header class="jhead">
      <h1 class="hl rise" style="--i:0"><span class="w">journal</span></h1>
      <p class="sub rise" style="--i:1">{esc(SUBTITLE)}</p>
      <a class="btn sec sm rise" style="--i:2" href="/journal/index.xml">assinar o rss</a>
    </header>
{lst}
  </main>"""
    return page(f"journal · {AUTHOR}", SUBTITLE, body, "/journal/")


def post_page(p, prev, nxt):
    content, tokens, has_math = render_md(p["body"], p["slug"])
    p["html"] = content
    p["math"] = has_math
    img = p["image"] or (re.search(r'<img [^>]*src="([^"]+)"', content) or [None, None])[1]
    if img and not re.match(r"^https?://", img):  # caminho relativo à pasta do post ou da raiz do site
        img = SITE + (img if img.startswith("/") else f"/journal/{p['slug']}/{img}")
    p["og_image"] = img
    tags = ", ".join(esc(t) for t in p["tags"])
    meta = f'<time datetime="{p["date"].isoformat()}">{pt_date(p["date"])}</time> · {p["minutes"]} min de leitura' + (f" · {tags}" if tags else "")
    nav = ""
    if prev or nxt:
        a = f'<a class="p" href="/journal/{esc(prev["slug"])}/"><span>← mais antigo</span>{esc(prev["title"])}</a>' if prev else "<span></span>"
        b = f'<a class="n" href="/journal/{esc(nxt["slug"])}/"><span>mais novo →</span>{esc(nxt["title"])}</a>' if nxt else "<span></span>"
        nav = f'\n      <nav class="pn">{a}{b}</nav>'
    sub = f'\n      <p class="sub">{esc(p["description"])}</p>' if p["description"] else ""
    body = f"""  <div class="progress" aria-hidden="true"><i></i></div>
  <div class="post-grid">
    <article>
      <a class="back" href="/journal/">← journal</a>
      <p class="meta">{meta}</p>
      <h1 class="pt">{esc(p["title"])}</h1>{sub}
      <hr>
      <div class="prose">
{content}
      </div>{nav}
    </article>
    {toc_html(tokens)}
  </div>"""
    return page(f'{p["title"]} · {AUTHOR}', p["description"] or p["title"], body, f'/journal/{p["slug"]}/', wide=True, og_type="article",
                image=img, head_extra=MATH_HEAD if has_math else "", foot_extra=(MATH_JS if has_math else "") + POST_JS)


def absolutize(h):
    h = re.sub(r'(src|href)="/(?!/)', rf'\1="{SITE}/', h)
    return h


def feed(posts):
    now = email.utils.format_datetime(dt.datetime.now(dt.timezone.utc))
    last = email.utils.format_datetime(dt.datetime.combine(posts[0]["date"], dt.time(), dt.timezone.utc)) if posts else now
    items = []
    for p in posts:
        link = f'{SITE}/journal/{p["slug"]}/'
        pub = email.utils.format_datetime(dt.datetime.combine(p["date"], dt.time(), dt.timezone.utc))
        cats = "".join(f"\n  <category>{esc(t)}</category>" for t in p["tags"])
        og = p.get("og_image")
        mt = {"webp": "image/webp", "png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "gif": "image/gif", "svg": "image/svg+xml"}.get((og or "").rsplit(".", 1)[-1].lower())
        media = f'\n  <media:content url="{esc(og)}" medium="image"' + (f' type="{mt}"' if mt else "") + "/>" if og and og.startswith("http") else ""
        items.append(
            f"""<item>
  <title>{esc(p["title"])}</title>
  <dc:creator>{AUTHOR}</dc:creator>
  <link>{link}</link>
  <description><![CDATA[ {p["description"]} ]]></description>{cats}
  <guid>{link}</guid>
  <pubDate>{pub}</pubDate>
  <content:encoded><![CDATA[ {absolutize(p["html"]).replace("]]>", "]]&gt;")} ]]></content:encoded>{media}
</item>"""
        )
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:atom="http://www.w3.org/2005/Atom"
     xmlns:content="http://purl.org/rss/1.0/modules/content/"
     xmlns:dc="http://purl.org/dc/elements/1.1/"
     xmlns:media="http://search.yahoo.com/mrss/"
     version="2.0">
<channel>
<title>{AUTHOR}</title>
<link>{SITE}/journal/</link>
<atom:link href="{SITE}/journal/index.xml" rel="self" type="application/rss+xml"/>
<description>{esc(SUBTITLE)}</description>
<generator>journal/build.py</generator>
<language>pt-BR</language>
<lastBuildDate>{last}</lastBuildDate>
{chr(10).join(items)}
</channel>
</rss>
"""


HOME = J.parent / "index.html"


def home_latest(post):
    """Atualiza o bloco 'veja meu artigo mais recente' da home (entre <!-- journal:latest --> e <!-- /journal:latest -->)."""
    if not HOME.exists():
        return
    h = HOME.read_text(encoding="utf-8")
    if "<!-- journal:latest -->" not in h:
        return
    img = (post.get("og_image") or "").replace(SITE, "")
    pic = (f'<span class="lim"><img src="{esc(img)}" alt="Capa do artigo {esc(post["title"])}" width="1200" height="630" loading="lazy"></span>'
           if img else "")
    desc = f'<span class="ld">{esc(post["description"])}</span>' if post["description"] else ""
    block = f"""<!-- journal:latest -->
  <section id="artigo">
    <h2>veja meu artigo mais recente</h2>
    <a class="latest" href="/journal/{esc(post["slug"])}/">
      {pic}
      <span class="lb">
        <span class="lm">{pt_date(post["date"])} · {post["minutes"]} min de leitura</span>
        <span class="lt">{esc(post["title"])}</span>
        {desc}
        <span class="lgo">ler o artigo →</span>
      </span>
    </a>
  </section>
  <!-- /journal:latest -->"""
    h = re.sub(r"<!-- journal:latest -->.*?<!-- /journal:latest -->", lambda m: block, h, count=1, flags=re.S)
    HOME.write_text(h, encoding="utf-8")


def main():
    posts = []
    for f in sorted(SRC.glob("*.md")):
        if f.name.startswith("_"):
            continue
        p = parse(f)
        if not p["draft"]:
            posts.append(p)
    slugs = [p["slug"] for p in posts]
    if len(slugs) != len(set(slugs)):
        sys.exit("dois posts com o mesmo slug")
    posts.sort(key=lambda p: (p["date"], p["slug"]), reverse=True)

    # remove páginas geradas que não existem mais
    for d in J.iterdir():
        idx = d / "index.html"
        if d.is_dir() and d.name != "src" and idx.exists() and MARK in idx.read_text(encoding="utf-8") and d.name not in slugs:
            shutil.rmtree(d)
            print("removido:", d.name)

    for i, p in enumerate(posts):
        nxt = posts[i - 1] if i > 0 else None            # mais novo
        prev = posts[i + 1] if i + 1 < len(posts) else None  # mais antigo
        out = J / p["slug"]
        out.mkdir(exist_ok=True)
        if (SRC / p["slug"]).is_dir():
            shutil.copytree(SRC / p["slug"], out, dirs_exist_ok=True, ignore=shutil.ignore_patterns(".*"))
        (out / "index.html").write_text(post_page(p, prev, nxt), encoding="utf-8")
    (J / "index.html").write_text(list_page(posts), encoding="utf-8")
    (J / "index.xml").write_text(feed(posts), encoding="utf-8")
    if posts:
        home_latest(posts[0])
    print(f"{len(posts)} post(s) publicados")


if __name__ == "__main__":
    main()
