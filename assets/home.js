(function () {
  var root = document.documentElement;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* tema claro e escuro (a escolha fica no localStorage, igual ao journal) */
  var themeBtn = document.getElementById("theme");
  if (themeBtn) themeBtn.addEventListener("click", function () {
    var next = (root.dataset.theme || "dark") === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) {}
  });

  /* título: cada letra vira um alvo que pula e muda de cor sob o cursor */
  document.querySelectorAll(".hl .w").forEach(function (word) {
    Array.prototype.slice.call(word.childNodes).forEach(function split(node) {
      if (node.nodeType === 3) {
        var frag = document.createDocumentFragment();
        node.textContent.split("").forEach(function (c) {
          var s = document.createElement("span");
          s.className = "ch";
          s.textContent = c;
          frag.appendChild(s);
        });
        node.parentNode.replaceChild(frag, node);
      } else if (node.nodeType === 1 && !node.classList.contains("badge")) {
        Array.prototype.slice.call(node.childNodes).forEach(split);
      }
    });
  });

  /* adesivos que flutuam nos lados do herói */
  var ICONS = {
    bit: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="7" width="16" height="12" rx="4"/><rect x="11.2" y="2" width="1.6" height="5" rx=".8"/><circle cx="12" cy="2.4" r="1.6"/><circle cx="9" cy="13" r="1.6" fill="#ffd23f"/><circle cx="15" cy="13" r="1.6" fill="#ffd23f"/></svg>',
    code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h2l1.6-2h5.8L16.5 6h2A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.8"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 17.5V5.2l11-2.2v12.3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><ellipse cx="6.5" cy="17.8" rx="3.2" ry="2.6"/><ellipse cx="17.5" cy="15.6" rx="3.2" ry="2.6"/></svg>',
    term: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7l5 5-5 5M12.5 18H19"/></svg>'
  };
  var TILE_BG = {
    bit: "background:#ffd23f;color:#7c3aed",
    code: "background:#7c3aed",
    cam: "background:#1b1b1f",
    note: "background:linear-gradient(135deg,#7c3aed,#ff6aa2 70%,#ffd23f)",
    term: "background:#0e0e10;color:#ffd23f"
  };
  function face(it) {
    if (it.w) return '<span class="sw" style="font-weight:' + (it.fw || 700) + '"><b class="' + (it.m || "") + '"></b>' + it.w + "</span>";
    if (it.s) return '<span class="ss"><img src="img/' + it.s + '-mobile.webp" alt="" loading="lazy" width="72" height="150"></span>';
    return '<span class="tile" style="' + TILE_BG[it.t] + '">' + ICONS[it.t] + "</span>";
  }
  var LEFT = [
    { w: "ARIM TECH", fw: 800, x: 14, d: 1, r: -6, p: 0 },
    { s: "easybeach", x: 62, d: .85, r: 9, p: .12 },
    { t: "bit", x: 8, d: .9, r: -10, p: .24 },
    { w: "AcervIF", fw: 600, m: "c", x: 40, d: .45, r: 4, p: .33 },
    { t: "cam", x: 70, d: .6, r: 8, p: .42 },
    { w: "Ventrium", fw: 500, m: "t", x: 22, d: .75, r: -3, p: .52 },
    { s: "alertabr", x: 6, d: .4, r: -8, p: .63 },
    { t: "code", x: 58, d: 1, r: 6, p: .72 },
    { w: "IFRJ", fw: 900, x: 30, d: .55, r: -5, p: .84 },
    { t: "note", x: 72, d: .35, r: -12, p: .92 }
  ];
  var RIGHT = [
    { w: "EasyBeach", fw: 700, m: "c", x: 30, d: .95, r: 5, p: 0 },
    { t: "term", x: 72, d: .5, r: -9, p: .1 },
    { s: "inovaligas", x: 10, d: .8, r: -7, p: .2 },
    { w: "ÓRIVA", fw: 800, x: 52, d: .6, r: 4, p: .31 },
    { t: "bit", x: 64, d: .38, r: 12, p: .4 },
    { w: "AlertaBR", fw: 600, m: "t", x: 18, d: 1, r: -4, p: .5 },
    { s: "acervif", x: 66, d: .7, r: 10, p: .61 },
    { w: "Inova Ligas", fw: 500, x: 24, d: .42, r: 3, p: .71 },
    { t: "code", x: 8, d: .65, r: -14, p: .8 },
    { w: "IEEE", fw: 800, m: "c", x: 50, d: .88, r: -6, p: .9 }
  ];
  function build(list, host) {
    if (!host) return;
    list.forEach(function (it) {
      var dur = 62 - it.d * 26; /* os mais perto passam mais rápido */
      var el = document.createElement("div");
      el.className = "st" + (it.d >= .7 ? " hit" : "");
      el.style.cssText = "--x:" + it.x + "%;--d:" + it.d + ";--r:" + it.r + "deg;--dur:" + dur + "s;--dl:" + (-it.p * dur).toFixed(2) + "s;--bt:" + (3.2 + (1 - it.d) * 3).toFixed(2) + "s;--y:" + Math.round(it.p * 90) + ";--s:" + (.5 + it.d * .5).toFixed(2) + ";--b:" + ((1 - it.d) * 7).toFixed(1) + "px;--a:" + (.45 + it.d * .55).toFixed(2);
      el.innerHTML = '<div class="pp"><div class="bob"><span class="face">' + face(it) + "</span></div></div>";
      host.appendChild(el);
    });
  }
  build(LEFT, document.getElementById("laneL"));
  build(RIGHT, document.getElementById("laneR"));

  /* no celular: os mesmos adesivos numa faixa que corre */
  var marq = document.getElementById("marq");
  if (marq) {
    var pick = LEFT.concat(RIGHT).filter(function (it) { return it.d >= .6; });
    var html = pick.map(function (it) { return '<span class="face" style="--r:0deg">' + face(it) + "</span>"; }).join("");
    marq.innerHTML = html + html;
  }

  /* profundidade: os adesivos acompanham o cursor de leve */
  var hero = document.querySelector(".hero");
  if (hero && finePointer && !reduce) {
    var raf = 0, mx = 0, my = 0;
    addEventListener("pointermove", function (e) {
      mx = e.clientX / innerWidth * 2 - 1;
      my = e.clientY / innerHeight * 2 - 1;
      if (!raf) raf = requestAnimationFrame(function () {
        raf = 0;
        hero.style.setProperty("--mx", mx.toFixed(3));
        hero.style.setProperty("--my", my.toFixed(3));
      });
    }, { passive: true });
  }

  /* rastro: o cursor pinta por dentro das letras da marca-d'água */
  var SVGNS = "http://www.w3.org/2000/svg";
  document.querySelectorAll("svg[data-trail]").forEach(function (svg) {
    var g = svg.querySelector(".blobs"), last = null, n = 0;
    if (!g || reduce) return;
    svg.addEventListener("pointermove", function (e) {
      var m = svg.getScreenCTM();
      if (!m) return;
      var pt = svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      var p = pt.matrixTransform(m.inverse());
      if (last && Math.hypot(p.x - last.x, p.y - last.y) < 14) return;
      last = p;
      if (g.childNodes.length > 70) g.removeChild(g.firstChild);
      var c = document.createElementNS(SVGNS, "circle");
      c.setAttribute("cx", p.x.toFixed(1));
      c.setAttribute("cy", p.y.toFixed(1));
      c.setAttribute("r", "58");
      c.setAttribute("class", "blob" + (++n % 6 === 0 ? " b2" : ""));
      c.addEventListener("animationend", function () { c.remove(); });
      g.appendChild(c);
    });
    svg.addEventListener("pointerleave", function () { last = null; });
  });

  /* ilha do topo: abre no hover e uma vez depois da entrada */
  var island = document.getElementById("island");
  var autoT = 0;
  function openIsland(on) { if (island) island.classList.toggle("open", on); }
  if (island) {
    var isl = island.querySelector(".isl");
    island.addEventListener("mouseenter", function () { clearTimeout(autoT); openIsland(true); });
    island.addEventListener("mouseleave", function () { openIsland(false); });
    island.addEventListener("focusin", function () { openIsland(true); });
    island.addEventListener("focusout", function (e) { if (!island.contains(e.relatedTarget)) openIsland(false); });
    isl.addEventListener("click", function (e) {
      if (!finePointer && !e.target.closest("a")) openIsland(!island.classList.contains("open"));
    });
    document.addEventListener("click", function (e) { if (!island.contains(e.target)) openIsland(false); });
  }

  /* hora de Niterói na pílula fechada */
  var tick = document.getElementById("tick");
  function clock() {
    if (!tick) return;
    try {
      tick.textContent = "niterói " + new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date());
    } catch (e) { tick.textContent = "niterói"; }
  }
  clock(); setInterval(clock, 20000);

  /* elementos que aparecem ao rolar */
  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    reveals.forEach(function (el) { io.observe(el); });
  } else reveals.forEach(function (el) { el.classList.add("in"); });

  /* janelas e cartões inclinam na direção do cursor */
  if (finePointer && !reduce) {
    document.querySelectorAll(".win, .pc").forEach(function (el) {
      var tgt = el.classList.contains("pc") ? el.querySelector(".pcb") : el;
      var max = el.classList.contains("pc") ? 10 : 6;
      el.addEventListener("pointermove", function (e) {
        var r = tgt.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        tgt.style.setProperty("--rx", ((x - .5) * max).toFixed(2) + "deg");
        tgt.style.setProperty("--ry", ((.5 - y) * max).toFixed(2) + "deg");
        tgt.style.setProperty("--gx", (x * 100).toFixed(1) + "%");
        tgt.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
      });
      el.addEventListener("pointerleave", function () {
        tgt.style.setProperty("--rx", "0deg");
        tgt.style.setProperty("--ry", "0deg");
      });
    });
  }

  /* página de projetos: os botões em volta trocam a tela do celular */
  var shot = document.getElementById("shot");
  if (shot) {
    var swaps = document.querySelectorAll(".swap"), swapT = 0;
    function show(btn) {
      if (btn.classList.contains("on")) return;
      swaps.forEach(function (b) { b.classList.toggle("on", b === btn); });
      shot.classList.add("swapping");
      clearTimeout(swapT);
      swapT = setTimeout(function () {
        shot.src = "/img/" + btn.dataset.shot + "-mobile.webp";
        shot.alt = btn.dataset.name + " no celular";
        shot.onload = function () { shot.classList.remove("swapping"); };
      }, 220);
    }
    swaps.forEach(function (b) {
      b.addEventListener("mouseenter", function () { if (finePointer) show(b); });
      b.addEventListener("click", function () {
        if (b.classList.contains("on")) { var t = document.getElementById(b.dataset.shot); if (t) t.scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); }
        else show(b);
      });
    });
  }

  /* entrada: uma onda de cor passa pelas letras e as colunas descem */
  function ready() {
    root.classList.add("ready");
    if (island && intro && finePointer && !reduce) autoT = setTimeout(function () {
      openIsland(true);
      autoT = setTimeout(function () { if (island && !island.matches(":hover")) openIsland(false); }, 3800);
    }, 1400);
  }
  var intro = document.getElementById("intro");
  if (!intro || !root.classList.contains("intro")) { requestAnimationFrame(ready); return; }
  try { sessionStorage.setItem("intro", "1"); } catch (e) {}
  var letters = intro.querySelectorAll(".word span:not(.hand)");
  var wave = 0, waveT = setInterval(function () {
    var i = wave++ % (letters.length + 4);
    if (letters[i]) {
      letters[i].classList.add("on");
      setTimeout(function () { letters[i].classList.remove("on"); }, 160);
    }
  }, 110);
  var t0 = Date.now(), done = false;
  function leave() {
    if (done) return;
    done = true;
    clearInterval(waveT);
    intro.classList.add("out");
    setTimeout(ready, 350);
    setTimeout(function () { root.classList.remove("intro"); intro.remove(); }, 1300);
  }
  function whenLoaded() { setTimeout(leave, Math.max(0, 1700 - (Date.now() - t0))); }
  if (document.readyState === "complete") whenLoaded(); else addEventListener("load", whenLoaded);
  setTimeout(leave, 5000);
})();
