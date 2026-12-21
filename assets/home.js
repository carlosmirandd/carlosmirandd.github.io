/* portfólio: tema, relógio, entrada, dock que amplia, palco de projetos e movimento na rolagem.
   Tudo confere se a peça existe, para servir à home, a /projetos/ e ao journal. */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  function $(s, el) { return (el || doc).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); }

  /* tema */
  var themeBtn = $("#theme");
  if (themeBtn) themeBtn.addEventListener("click", function () {
    var dark = root.dataset.theme ? root.dataset.theme === "dark" : !matchMedia("(prefers-color-scheme: light)").matches;
    root.dataset.theme = dark ? "light" : "dark";
    try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
  });
  if (!root.dataset.theme) root.dataset.theme = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";

  /* barra: linha aparece depois de rolar */
  var nav = $(".nav");
  function onScrollNav() { if (nav) nav.classList.toggle("scrolled", scrollY > 8); }
  addEventListener("scroll", onScrollNav, { passive: true }); onScrollNav();

  /* relógio de Niterói */
  var clock = $("#clock");
  if (clock) {
    var fmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
    var tick = function () { clock.textContent = "niterói " + fmt.format(new Date()); };
    tick(); setInterval(tick, 20000);
  }

  /* entrada: uma vez por sessão */
  var intro = $("#intro");
  if (intro && root.classList.contains("intro")) {
    var done = function () {
      intro.classList.add("out");
      root.classList.remove("intro");
      try { sessionStorage.setItem("intro", "1"); } catch (e) {}
      setTimeout(function () { intro.remove(); }, 800);
    };
    setTimeout(done, 1500);
    intro.addEventListener("click", done);
  }

  /* dock: amplia perto do cursor, como no macOS */
  $$(".dock").forEach(function (dock) {
    if (!fine || calm) return;
    var items = $$("a", dock);
    dock.addEventListener("mousemove", function (e) {
      items.forEach(function (a) {
        var r = a.getBoundingClientRect(), c = r.left + r.width / 2;
        var d = Math.abs(e.clientX - c), s = 1 + Math.max(0, 1 - d / 130) * 0.55;
        a.style.setProperty("--s", s.toFixed(3));
      });
    });
    dock.addEventListener("mouseleave", function () {
      items.forEach(function (a) { a.style.setProperty("--s", 1); });
    });
  });

  /* palco: o dock troca o projeto */
  var P = {
    easybeach: { name: "EasyBeach", tag: "As praias de Niterói em tempo real.", tint: "#0ea5e9", logo: "easybeach.webp", mac: true, duo: false },
    acervif: { name: "AcervIF", tag: "O acervo da engenharia do IFRJ Niterói.", tint: "#10b981", logo: "acervif.webp", mac: true, duo: true },
    inovaligas: { name: "Inova Ligas", tag: "Equipes, projetos e competições num lugar só.", tint: "#f97316", logo: "inovaligas.webp", mac: true, duo: false },
    alertabr: { name: "AlertaBR", tag: "Os avisos do tempo, município por município.", tint: "#f5a524", logo: "alertabr.webp", mac: true, duo: true },
    ifcar: { name: "IFCar", tag: "Vai para o IFRJ? Vá junto.", tint: "#2f9e41", logo: "ifcar.svg", mac: false, duo: false }
  };
  var ORDER = ["easybeach", "acervif", "inovaligas", "alertabr", "ifcar"];
  $$("[data-stage]").forEach(function (stage) {
    var box = $(".stage-in", stage), devs = $(".devices", stage), bar = $(".bar", stage);
    var mac = $(".mac", devs), ph = $(".ph", devs);
    var det = $(".pdet", stage), logo = $(".who img", stage), nm = $(".who b", stage), tag = $(".tagl", stage), go = $(".go", stage);
    var links = $$(".dock a", stage), cur = (P[location.hash.slice(1)] && location.hash.slice(1)) || stage.dataset.start || "easybeach", timer = 0, held = false;
    var clickMode = stage.dataset.stage === "click";

    ORDER.forEach(function (k) { // adianta as imagens
      var a = new Image(); a.src = "/img/dev/" + k + "-phone.webp";
      if (P[k].mac && innerWidth > 720) { var b = new Image(); b.src = "/img/dev/" + k + "-mac.webp"; }
    });

    function paint(k) {
      var p = P[k];
      box.style.setProperty("--tint", p.tint);
      logo.src = "/img/logos/" + p.logo; nm.textContent = p.name; tag.textContent = p.tag;
      if (go) go.href = "/projetos/#" + k;
      var t = det && doc.querySelector('template[data-proj="' + k + '"]');
      if (t) det.innerHTML = t.innerHTML;
      if (clickMode && history.replaceState) history.replaceState(null, "", "#" + k);
      devs.classList.toggle("solo", !p.mac);
      mac.hidden = !p.mac;
      if (p.mac) { mac.src = "/img/dev/" + k + "-mac.webp"; mac.alt = p.name + " no MacBook Pro"; }
      ph.src = "/img/dev/" + k + "-phone.webp"; ph.classList.toggle("duo", p.duo);
      ph.alt = p.name + (p.duo ? " no iPhone Duo" : " no iPhone 18 Pro");
      links.forEach(function (a) { a.setAttribute("aria-current", a.dataset.slug === k ? "true" : "false"); });
    }
    function show(k) {
      if (!P[k] || k === cur) return;
      cur = k;
      if (calm) { paint(k); return; }
      box.classList.add("swapping");
      setTimeout(function () { paint(k); requestAnimationFrame(function () { box.classList.remove("swapping"); }); }, 260);
    }
    function next() { show(ORDER[(ORDER.indexOf(cur) + 1) % ORDER.length]); }
    function run() {
      clearTimeout(timer);
      if (bar) { bar.classList.remove("run"); void bar.offsetWidth; }
      if (calm || held || clickMode) return; // na /projetos/ o texto fica embaixo: não troca sozinho
      if (bar) bar.classList.add("run");
      timer = setTimeout(function () { next(); run(); }, 6000);
    }
    links.forEach(function (a) {
      a.addEventListener("mouseenter", function () { show(a.dataset.slug); run(); });
      a.addEventListener("focus", function () { show(a.dataset.slug); run(); });
      if (clickMode) a.addEventListener("click", function (e) { e.preventDefault(); show(a.dataset.slug); run(); });
    });
    stage.addEventListener("mouseenter", function () { held = true; run(); });
    stage.addEventListener("mouseleave", function () { held = false; run(); devs.style.setProperty("--rx", 0); devs.style.setProperty("--ry", 0); });
    if (fine && !calm) stage.addEventListener("mousemove", function (e) {
      var r = box.getBoundingClientRect();
      devs.style.setProperty("--rx", (((e.clientX - r.left) / r.width - 0.5) * 7).toFixed(2));
      devs.style.setProperty("--ry", ((0.5 - (e.clientY - r.top) / r.height) * 5).toFixed(2));
    });
    // desliza no celular para trocar
    var x0 = null;
    stage.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener("touchend", function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) < 50) return;
      var i = ORDER.indexOf(cur) + (dx < 0 ? 1 : -1);
      show(ORDER[(i + ORDER.length) % ORDER.length]); run();
    }, { passive: true });

    // toque nos aparelhos passa para o próximo; setas do teclado também
    devs.style.cursor = "pointer";
    devs.addEventListener("click", function () { next(); run(); });
    var seen = false;
    document.addEventListener("keydown", function (e) {
      if (!seen || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      var i = ORDER.indexOf(cur) + (e.key === "ArrowRight" ? 1 : -1);
      show(ORDER[(i + ORDER.length) % ORDER.length]); run();
    });
    var io = new IntersectionObserver(function (es) { seen = es[0].isIntersecting; held = !seen; run(); }, { threshold: 0.25 });
    io.observe(stage);
    addEventListener("hashchange", function () { var k = location.hash.slice(1); if (P[k]) { show(k); run(); } });
    paint(cur);
  });

  /* aparecer com a rolagem */
  var reveals = $$(".reveal");
  if ("IntersectionObserver" in window && !calm) {
    var ro = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); ro.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    reveals.forEach(function (el) { ro.observe(el); });
  } else reveals.forEach(function (el) { el.classList.add("in"); });

  /* aparelhos sobem conforme a seção entra na tela */
  var movers = $$(".prod .devices");
  if (movers.length && !calm) {
    var raf = 0;
    var move = function () {
      raf = 0;
      var vh = innerHeight;
      movers.forEach(function (el) {
        var r = el.getBoundingClientRect();
        var p = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.75)));
        el.style.setProperty("--p", p.toFixed(3));
      });
    };
    addEventListener("scroll", function () { if (!raf) raf = requestAnimationFrame(move); }, { passive: true });
    addEventListener("resize", move); move();
  }
})();

// cursor de emoji: nas áreas da página o próprio cursor vira um emoji.
// Imagens dos emojis da Apple em /img/emoji/ (32 px), iguais em todos os sistemas. Escolha do Carlos em 21/12,
// sabendo que a Apple não libera esse uso (risco de pedido de remoção).
(function(){
  if(!matchMedia("(hover: hover) and (pointer: fine)").matches)return;
  var MAPA=[
    [".hero h1, .hero .hl","👋","aceno"],
    [".dock",'👆',"dedo"],
    [".stage","👀","olhos"],
    [".latest, .posts","✨","brilho"],
    ["#projetos .tile","🚀","foguete"],
    ["#agora","⚡","raio"],
    ["#sobre","💻","laptop"],
    [".socials","👍","joinha"],
    ["footer#contato, .mail","💬","balao"]
  ];
  var regras=MAPA.slice().reverse().map(function(m){
    var url="/img/emoji/"+m[2]+".png";
    var alvo=m[0].split(",").map(function(x){x=x.trim();return x+", "+x+" *"}).join(", ");
    return alvo+'{cursor:url("'+url+'") 16 16,pointer!important}';
  });
  var st=document.createElement("style");st.textContent=regras.join("\n");document.head.appendChild(st);
})();

// parallax: ao rolar, cada camada anda numa velocidade (o que está "mais perto" anda mais).
// "topo": conta a rolagem desde o início; "meio": conta a distância até o meio da tela (medida pelo pai, que não se mexe).
(function(){
  if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  var CAMADAS=[
    [".hero .eyebrow",-.16,"topo"],[".hero .hl",-.11,"topo"],[".hero .sub",-.07,"topo"],[".hero .ctas",-.04,"topo"],
    [".stage .devices .ph",-.08,"meio"],
    [".prod .devices .ph",-.06,"meio"]
  ];
  var itens=[];
  CAMADAS.forEach(function(c){document.querySelectorAll(c[0]).forEach(function(el){el.classList.add("par");itens.push(c.concat([el]))})});
  if(!itens.length)return;
  var raf=0;
  function mover(){
    raf=0;var vh=innerHeight,y=scrollY;
    itens.forEach(function(it){
      var d;
      if(it[2]==="topo"){if(y>vh*1.5)return;d=y}
      else{var r=it[3].parentElement.getBoundingClientRect();if(r.bottom<-100||r.top>vh+100)return;d=r.top+r.height/2-vh/2}
      it[3].style.setProperty("--par",Math.max(-140,Math.min(140,d*it[1])).toFixed(1)+"px");
    });
  }
  addEventListener("scroll",function(){if(!raf)raf=requestAnimationFrame(mover)},{passive:true});
  addEventListener("resize",mover);mover();
})();

// depois que um bloco termina de aparecer, o hover dele não espera o atraso da entrada
document.querySelectorAll(".reveal").forEach(function(el){
  el.addEventListener("transitionend",function f(e){if(e.target===el&&e.propertyName==="opacity"&&el.classList.contains("in")){el.classList.add("pronto");el.removeEventListener("transitionend",f)}});
});
