/* título da home: "eu crio software / apps / sites". O ponto final é uma bomba em pixels, no estilo Bomberman,
   que cai, queima o pavio e leva a palavra embora. Sem JavaScript, ou com movimento reduzido, fica "eu crio software." */
(function () {
  "use strict";
  var h1 = document.querySelector(".hero .hl"), word = h1 && h1.querySelector(".grad");
  if (!word || !h1.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var WORDS = ["software", "apps", "sites"], root = document.documentElement;
  var SPRING = "cubic-bezier(.22,1.5,.36,1)", OUT = "cubic-bezier(.16,1,.3,1)";
  // b corpo, h brilho, s sombra, c gargalo
  var ART = ["", "", "", "", "....cccc....", "....bbbb....", "..bbbbbbbb..", ".bbhhbbbbbb.", ".bhhbbbbbbb.", "bbhbbbbbbbbs", "bbbbbbbbbbbs", "bbbbbbbbbbbs", "bbbbbbbbbbss", ".bbbbbbbbss.", ".bbbbbbbsss.", "..bbbbssss..", "....ssss...."];
  var FUSE = [[10, 1], [9, 0], [8, 0], [7, 1], [6, 2], [6, 3]]; // da ponta para o corpo
  var COLS = 12, ROWS = ART.length;

  var st = document.createElement("style");
  st.textContent = ".hl.bmb{white-space:nowrap;-webkit-user-select:none;user-select:none}@media (max-width:392px){.hl.bmb{font-size:11.2vw}}" +
    ".bmb .bp,.bmb .bw,.bmb .bl,.bmb .bb{display:inline-block}.bmb .bw{font-kerning:none}" +
    ".bmb .bl{background-image:var(--grad);background-repeat:no-repeat;-webkit-background-clip:text;background-clip:text;color:transparent;padding:.08em .05em .2em;margin:-.08em -.05em -.2em;will-change:transform,opacity}" +
    ".bmb .bb{position:relative;vertical-align:baseline;margin-left:.13em;transform-origin:50% 100%;will-change:transform}" +
    ".bmb .bb svg{display:block;overflow:visible;shape-rendering:crispEdges;color:var(--ink);--brilho:#9a9aa3;--sombra:#c3c3cc}:root[data-theme=light] .bmb .bb svg{--brilho:#fff;--sombra:#000}" +
    ".bmb canvas{position:absolute;pointer-events:none;z-index:2}";
  document.head.appendChild(st);

  // monta: [eu crio] [palavra em letras] [bomba] + tela dos efeitos
  function el(tag, cls, into) { var e = document.createElement(tag); if (cls) e.className = cls; if (into) into.appendChild(e); return e; }
  h1.setAttribute("aria-label", "eu crio software, apps e sites.");
  h1.textContent = ""; h1.classList.add("bmb");
  var line = el("span", "", h1); line.setAttribute("aria-hidden", "true");
  var pre = el("span", "bp", line); pre.textContent = "eu crio";
  line.appendChild(document.createTextNode(" "));
  var box = el("span", "bw", line), bomb = el("span", "bb", line);
  var cv = el("canvas", "", h1), cx = cv.getContext("2d");
  cv.setAttribute("aria-hidden", "true");
  var letters = [], fuseEls = [], px = 3, bp = 4; // px: pixel da bomba; bp: pixel do fogo

  function rect(x, y, w, fill, c) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="1" fill="' + fill + '"' + (c ? ' class="' + c + '"' : "") + "/>"; }
  function drawBomb() {
    // pixel da arte sempre inteiro, para a borda ficar nítida
    var fs = parseFloat(getComputedStyle(h1).fontSize), d = Math.max(1, Math.round(devicePixelRatio || 1));
    px = Math.max(1, Math.round(fs * .031 * d) / d); bp = Math.max(2, Math.round(fs * .041));
    var s = "", fill = { b: "currentColor", c: "#77777f", h: "var(--brilho)", s: "var(--sombra)" };
    ART.forEach(function (r, y) { for (var x = 0, n; x < r.length; x += n) { n = 1; while (r[x + n] === r[x]) n++; if (fill[r[x]]) s += rect(x, y, n, fill[r[x]]); } });
    FUSE.forEach(function (f) { s += rect(f[0], f[1], 1, "#b07a3c", "f"); });
    bomb.innerHTML = '<svg width="' + COLS * px + '" height="' + ROWS * px + '" viewBox="0 0 ' + COLS + " " + ROWS + '">' + s + "</svg>";
    fuseEls = bomb.querySelectorAll(".f");
  }
  function setWord(w) {
    box.textContent = "";
    letters = w.split("").map(function (c) { var s = el("span", "bl", box); s.textContent = c; return s; });
    var x0 = letters[0].offsetLeft, last = letters[letters.length - 1], W = last.offsetLeft + last.offsetWidth - x0;
    letters.forEach(function (s) { s.style.backgroundSize = W + "px 100%"; s.style.backgroundPosition = (x0 - s.offsetLeft) + "px 0"; });
  }

  /* ---------- efeitos na tela: faísca, chama em cruz, fagulhas e fumaça ---------- */
  var parts = [], flame = null, spark = null, raf = 0, last = 0, cw = 0, ch = 0, padY = 0;
  function size() {
    var d = Math.min(3, devicePixelRatio || 1), hero = h1.parentElement;
    padY = Math.round(h1.offsetHeight * 1.5); cw = hero.clientWidth; ch = h1.offsetHeight + padY * 2;
    cv.width = Math.round(cw * d); cv.height = Math.round(ch * d);
    cv.style.cssText = "width:" + cw + "px;height:" + ch + "px;top:" + -padY + "px;left:" + -h1.offsetLeft + "px";
    cx.setTransform(d, 0, 0, d, 0, 0);
  }
  // posição da bomba na tela dos efeitos (sem contar a animação dela)
  function spot() { return { x: bomb.offsetLeft + h1.offsetLeft, y: bomb.offsetTop + padY }; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  var FIRE = ["#fff6d6", "#ffd23f", "#ffa52e", "#ff6a1f"];
  function add(x, y, vx, vy, life, s, color, g, drag) { parts.push({ x: x, y: y, vx: vx, vy: vy, t: 0, life: life, s: s, c: color, g: g, d: drag || 0 }); }

  function drawFlame(f) {
    // cruz de quadrados: cresce, treme e se desfaz das pontas para o centro
    var k = f.t / f.life, grow = Math.min(1, k / .22), fade = Math.max(0, (k - .45) / .55), p = bp, n = Math.round(f.reach / p);
    var len = Math.round(n * (1 - Math.pow(1 - grow, 3)));
    [[5, 0, "#ff6a1f"], [4, 1, "#ffa52e"], [3, 2, "#ffd23f"], [1.5, 4, "#fff6d6"]].forEach(function (L) {
      cx.fillStyle = L[2];
      for (var i = -len + L[1]; i <= len - L[1]; i++) {
        var d = Math.abs(i), a = d / Math.max(1, len), end = len - L[1] - d;
        // miolo gordo, braço com a borda viva e ponta arredondada
        var half = Math.round((L[0] - .8 + 2.6 * Math.pow(1 - a, 3) - (end < 1 ? 2 : end < 2 ? 1 : 0)) * (1 - fade * (.6 + a * .9)) + Math.sin(d * .75 - Math.floor(f.t / 40) * 1.3) * .7);
        if (half <= 0) continue;
        cx.fillRect(Math.round(f.x + i * p - p / 2), Math.round(f.y - (half - .5) * p), p, (half * 2 - 1) * p);
        cx.fillRect(Math.round(f.x - (half - .5) * p), Math.round(f.y + i * p - p / 2), (half * 2 - 1) * p, p);
      }
    });
  }
  function frame(now) {
    var dt = Math.min(40, now - last || 16), s = dt / 1000; last = now;
    cx.clearRect(0, 0, cw, ch);
    if (flame) {
      var k = flame.t / flame.life, r = flame.reach * 2.4, a = Math.max(0, 1 - k * 1.5) * .5;
      if (a > 0) {
        var g = cx.createRadialGradient(flame.x, flame.y, 0, flame.x, flame.y, r);
        g.addColorStop(0, "rgba(255,180,70," + a + ")"); g.addColorStop(1, "rgba(255,140,40,0)");
        cx.fillStyle = g; cx.fillRect(flame.x - r, flame.y - r, r * 2, r * 2);
      }
    }
    parts = parts.filter(function (p) {
      p.t += dt; if (p.t >= p.life) return false;
      p.vy += p.g * s; var q = Math.max(0, 1 - p.d * s); p.vx *= q; p.vy *= q; p.x += p.vx * s; p.y += p.vy * s;
      var k = p.t / p.life, z = Math.max(1, p.s * (1 - k * .6));
      cx.globalAlpha = k > .6 ? (1 - k) / .4 : 1;
      cx.fillStyle = typeof p.c === "string" ? p.c : p.c[Math.min(p.c.length - 1, Math.floor(k * p.c.length))];
      cx.fillRect(p.x - z / 2, p.y - z / 2, z, z);
      return true;
    });
    cx.globalAlpha = 1;
    if (flame) { flame.t += dt; if (flame.t >= flame.life) flame = null; else drawFlame(flame); }
    if (spark) {
      var o = spot(), f = FUSE[Math.min(FUSE.length - 1, spark.i)], X = o.x + (f[0] + .5) * px, Y = o.y + (f[1] + .5) * px, big = Math.floor(now / 55) % 2;
      cx.fillStyle = "#ff8a3d"; var z1 = px * (big ? 3 : 1), z2 = px * (big ? 1 : 3);
      cx.fillRect(X - z1 / 2, Y - z2 / 2, z1, z2); cx.fillRect(X - z2 / 2, Y - z1 / 2, z2, z1);
      cx.fillStyle = "#fff6d6"; cx.fillRect(X - px / 2, Y - px / 2, px, px);
      if (Math.random() < dt / 28) add(X, Y, rnd(-40, 90) * bp / 4, rnd(-120, -20) * bp / 4, rnd(220, 480), bp * rnd(.4, .8), FIRE, 260 * bp / 4);
    }
    raf = flame || spark || parts.length ? requestAnimationFrame(frame) : 0;
  }
  function run() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  /* ---------- roteiro ---------- */
  var skip = null, seen = true, wake = null;
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function fuseWait(ms) { return new Promise(function (r) { var t = setTimeout(r, ms); skip = function () { clearTimeout(t); r(); }; }); }
  function onScreen() { return seen && !document.hidden ? Promise.resolve() : new Promise(function (r) { wake = r; }); }
  function check() { if (wake && seen && !document.hidden) { var w = wake; wake = null; w(); } }
  if ("IntersectionObserver" in window) new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; check(); }).observe(h1);
  document.addEventListener("visibilitychange", check);
  // clicar no título estoura na hora
  h1.addEventListener("click", function () { if (skip) skip(); });

  function drop() {
    var o = { duration: 760, fill: "both" };
    bomb.style.visibility = "";
    return bomb.animate([
      { transform: "translateY(-1.7em) scale(.94,1.08)", opacity: 0, easing: "cubic-bezier(.55,0,.9,.5)" },
      { opacity: 1, offset: .12, transform: "translateY(-1.6em) scale(.94,1.08)", easing: "cubic-bezier(.55,0,.9,.5)" },
      { transform: "none", offset: .46, easing: "ease-out" },
      { transform: "scale(1.24,.76)", offset: .55, easing: "ease-out" },
      { transform: "translateY(-.17em) scale(.97,1.04)", offset: .72, easing: "ease-in" },
      { transform: "scale(1.08,.93)", offset: .88, easing: "ease-out" },
      { transform: "none", opacity: 1 }], o).finished;
  }
  async function burn() {
    size(); spark = { i: 0 }; run();
    // o pavio encurta e a bomba pulsa cada vez mais rápido
    var beat = bomb.animate([{ transform: "none" }, { transform: "scale(1.13,1.1)" }, { transform: "none" }], { duration: 560, iterations: Infinity, easing: "ease-in-out" });
    var out = false, over = fuseWait(2100).then(function () { out = true; });
    for (var i = 0; i < FUSE.length && !out; i++) {
      spark.i = i; beat.playbackRate = 1 + i * .35;
      await Promise.race([wait(350), over]);
      if (i < FUSE.length - 1) fuseEls[i].style.opacity = 0;
    }
    await over; skip = null; beat.cancel();
    await bomb.animate([{ transform: "none" }, { transform: "scale(.86)", offset: .35 }, { transform: "scale(1.42)" }], { duration: 170, easing: "ease-in" }).finished;
    spark = null;
  }
  async function blast() {
    var o = spot(), X = o.x + 6 * px, Y = o.y + 11 * px, em = parseFloat(getComputedStyle(h1).fontSize), i, a, v;
    bomb.style.visibility = "hidden";
    flame = { x: X, y: Y, t: 0, life: 560, reach: em * .74 };
    for (i = 0; i < 46; i++) { a = rnd(0, Math.PI * 2); v = rnd(1.2, 6.4) * em; add(X, Y, Math.cos(a) * v, Math.sin(a) * v - em * 1.6, rnd(420, 1050), bp * rnd(.5, 1.5), FIRE, em * 9, 1.6); }
    var smoke = root.dataset.theme === "light" ? ["#8f8f97", "#b9b9c0", "#dcdce1"] : ["#77777d", "#4b4b50", "#2a2a2d"];
    for (i = 0; i < 16; i++) { a = rnd(0, Math.PI * 2); v = rnd(.3, 1.5) * em; add(X + rnd(-1, 1) * em * .3, Y + rnd(-1, 1) * em * .2, Math.cos(a) * v, Math.sin(a) * v - em * .5, rnd(700, 1300), bp * rnd(1.4, 2.8), smoke, -em * .5, 1.8); }
    run();
    pre.animate([{ transform: "none" }, { transform: "translateX(-.07em) rotate(-.7deg)", offset: .2, easing: "ease-out" }, { transform: "translateX(.02em)", offset: .6 }, { transform: "none" }], { duration: 520 });
    // a onda alcança primeiro as letras de perto da bomba, e elas voam mais longe
    var bx = bomb.offsetLeft, W = Math.max(1, bx - letters[0].offsetLeft);
    var fly = letters.map(function (s) {
      // arremesso de verdade: velocidade inicial e gravidade; as de longe sobem mais retas, para não bater no "eu crio"
      var d = Math.min(1, (bx - s.offsetLeft) / W), f = 1.2 - d * .45, vx = -rnd(.7, 1.5) * (1 - d * .92) * f, vy = -rnd(2.5, 3.6) * f, r = rnd(-150, 60) * f, kf = [];
      for (var n = 0; n <= 14; n++) { var t = n / 14 * .78; kf.push({ transform: "translate(" + vx * t + "em," + (vy * t + 4.6 * t * t) + "em) rotate(" + r * t + "deg)", opacity: t < .42 ? 1 : Math.max(0, 1 - (t - .42) / .34) }); }
      return s.animate(kf, { duration: 780, delay: d * 130, fill: "both" }).finished;
    });
    await Promise.all(fly);
  }
  function enter(w) {
    // a frase se recentra deslizando, sem pular
    var was = pre.getBoundingClientRect().left;
    setWord(w);
    var d = was - pre.getBoundingClientRect().left;
    pre.animate([{ transform: "translateX(" + d + "px)" }, { transform: "none" }], { duration: 700, easing: OUT });
    return Promise.all(letters.map(function (s, i) {
      return s.animate([{ transform: "translateY(.55em) scale(.7) rotate(5deg)", opacity: 0, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0)", offset: .5 }, { transform: "none", opacity: 1 }],
        { duration: 620, delay: 60 + i * 38, easing: SPRING, fill: "both" }).finished;
    }));
  }

  drawBomb(); setWord(WORDS[0]);
  var i = 0;
  (async function () {
    if (document.fonts) await document.fonts.ready;
    bomb.style.visibility = "hidden";
    await wait(root.classList.contains("intro") ? 2700 : 1100);
    for (;;) {
      await onScreen();
      drawBomb(); setWord(WORDS[i]);
      await drop();
      await wait(120);
      await burn();
      await blast();
      i = (i + 1) % WORDS.length;
      drawBomb(); // mesma largura: só devolve o pavio
      await enter(WORDS[i]);
    }
  })();
})();
