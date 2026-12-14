// Editor de carrosséis — mobile first. O texto é desenhado com o MESMO modelo do renderizador
// (/modelo.mjs), então o que aparece aqui é o que sai no vídeo final.
import { W, H, ESTILOS, aplicarPreset, htmlSlide, pxDo, estiloPadrao } from "/modelo.mjs";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $("#app");
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ZAP = (await (await fetch("/estilo/whatsapp-simpleicons.svg")).text()).replace(/<title>.*?<\/title>/, "");

async function api(url, opts = {}) {
  const r = await fetch(url, { ...opts, headers: { "content-type": "application/json", ...(opts.headers || {}) } });
  if (r.status === 401) { location.reload(); throw new Error("login"); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || r.statusText);
  return j;
}
let toastT;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2200); }

// ---------------- roteamento ----------------
function rota() {
  const [, tipo, pasta, aba] = location.hash.split("/");
  if (tipo === "c" && pasta) abrirCarrossel(decodeURIComponent(pasta), aba || "slides");
  else telaLista();
}

// ---------------- lista ----------------
async function telaLista() {
  pararPolls();
  app.innerHTML = `<header class="topo-app"><h1>Carrosséis 🎩</h1></header>
  <main class="conteudo">
    <form class="novo" id="fNovo"><input type="text" name="titulo" placeholder="Novo carrossel (ex.: Pizzaria Heróis)" required><button class="prim">Criar</button></form>
    <div class="cards" id="lista"><p class="vazio">Carregando…</p></div>
  </main>`;
  $("#fNovo").onsubmit = async (e) => {
    e.preventDefault();
    const { pasta } = await api("/api/carrosseis", { method: "POST", body: JSON.stringify({ titulo: e.target.titulo.value.trim() }) });
    location.hash = `#/c/${encodeURIComponent(pasta)}/brutos`;
  };
  const lista = await api("/api/carrosseis");
  $("#lista").innerHTML = lista.length ? lista.map((c) => `<a class="card" href="#/c/${encodeURIComponent(c.pasta)}/${c.slides ? "slides" : "brutos"}" style="color:inherit;text-decoration:none">
      <b>${esc(c.titulo)}</b><small>${c.slides} slides · ${c.brutos} arquivos · ${new Date(c.atualizado).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</small>
      <span><span class="etiqueta">${esc(c.status)}</span></span></a>`).join("")
    : `<p class="vazio">Nenhum carrossel ainda. Crie um acima e mande os vídeos e fotos.</p>`;
}

// ---------------- carrossel ----------------
const E = { pasta: null, cfg: null, brutos: [], saida: [], legenda: "", job: null, aba: "slides", slide: 0, sel: null, t: 0, seq: null, cfgT: 0, alterado: false };
let polls = [];
const pararPolls = () => { polls.forEach(clearInterval); polls = []; };

async function abrirCarrossel(pasta, aba) {
  pararPolls();
  const mesmo = E.pasta === pasta && E.cfg;
  E.aba = aba;
  if (!mesmo) {
    Object.assign(E, { pasta, slide: 0, sel: null, alterado: false });
    await carregar();
    marcarBase();
  }
  desenharTela();
}
async function carregar() {
  const d = await api(`/api/c/${encodeURIComponent(E.pasta)}`);
  E.cfg = d.cfg; E.brutos = d.brutos; E.saida = d.saida; E.legenda = d.legenda; E.job = d.job; E.cfgT = d.cfgT;
  E.cfg.slides = (E.cfg.slides || []).map((s) => (s.tipo === "cupom" ? aplicarPreset(s, E.cfg) : s));
  E.slide = Math.min(E.slide, Math.max(0, E.cfg.slides.length - 1));
}
const slideAtual = () => E.cfg.slides[E.slide];
const infoMidia = (nome) => E.brutos.find((b) => b.nome === nome);
const urlM = (tipo, nome) => `/m/${encodeURIComponent(E.pasta)}/${tipo}/${encodeURIComponent(nome)}`;
const nomeMidia = (s) => (s?.midia || "").replace(/^brutos\//, "");
// vários takes num slide: s.trechos = [{midia, inicio, duracao, foco?, zoom?}]. "alvo" = o take sendo editado (ou o próprio slide)
const alvo = (s = slideAtual()) => (s.trechos?.length ? s.trechos[Math.min(E.t, s.trechos.length - 1)] : s);
const visivel = (s = slideAtual()) => (E.seq != null && s.trechos?.length ? s.trechos[E.seq % s.trechos.length] : alvo(s));
const sincMidia = (s) => { if (s.trechos?.length) s.midia = s.trechos[0].midia; };

// salvar com atraso (autosave)
// desfazer / refazer: ⌘Z (Mac) ou Ctrl+Z; ⇧⌘Z ou Ctrl+Y refaz. Mudanças seguidas (<0,7s) contam como uma só.
const HIST = { antes: [], depois: [], base: null, aberto: false, t: 0 };
function marcarBase() { Object.assign(HIST, { antes: [], depois: [], base: JSON.stringify(E.cfg), aberto: false }); }
function registrar() {
  if (!HIST.base) return;
  if (!HIST.aberto) { HIST.antes.push(HIST.base); if (HIST.antes.length > 150) HIST.antes.shift(); HIST.depois = []; HIST.aberto = true; }
  clearTimeout(HIST.t); HIST.t = setTimeout(fecharGrupo, 700);
}
function fecharGrupo() { clearTimeout(HIST.t); if (HIST.aberto) { HIST.aberto = false; HIST.base = JSON.stringify(E.cfg); } }
function desfazer(refazer = false) {
  if (!E.cfg) return;
  fecharGrupo();
  const de = refazer ? HIST.depois : HIST.antes, para = refazer ? HIST.antes : HIST.depois;
  if (!de.length) return toast(refazer ? "Nada pra refazer" : "Nada pra desfazer");
  para.push(JSON.stringify(E.cfg));
  E.cfg = JSON.parse(de.pop()); HIST.base = JSON.stringify(E.cfg);
  E.slide = Math.min(E.slide, Math.max(0, E.cfg.slides.length - 1)); E.sel = null;
  salvar(true);
  if (E.aba === "slides") { if (!$("#palco") || !E.cfg.slides.length) telaEditor(); else { fundoNome = null; const sl = E.slide; trocarSlide(); E.slide = sl; } }
  toast(refazer ? "↷ Refeito" : "↶ Desfeito");
}
document.addEventListener("keydown", (e) => {
  if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k !== "z" && k !== "y") return;
  const alvoTexto = e.target.closest?.("input,textarea"); // dentro do campo de texto vale o desfazer do próprio campo
  if (alvoTexto && alvoTexto.type !== "range" && alvoTexto.type !== "color") return;
  if (!E.cfg || !location.hash.startsWith("#/c/")) return;
  e.preventDefault();
  desfazer(k === "y" || e.shiftKey);
});

let salvarT;
function salvar(semHistorico) {
  if (!semHistorico) registrar();
  E.alterado = true;
  const st = $("#stSalvo"); if (st) st.textContent = "salvando…";
  clearTimeout(salvarT);
  salvarT = setTimeout(async () => {
    try { await api(`/api/c/${encodeURIComponent(E.pasta)}`, { method: "PUT", body: JSON.stringify(E.cfg) }); E.cfgT = Date.now(); if ($("#stSalvo")) $("#stSalvo").textContent = "salvo ✓"; }
    catch (e) { if ($("#stSalvo")) $("#stSalvo").textContent = "erro ao salvar"; toast("Não salvou: " + e.message); }
  }, 600);
}

function desenharTela() {
  app.innerHTML = `<header class="topo-app"><button class="voltar" onclick="location.hash='#/'" aria-label="Voltar">‹</button>
    <h1>${esc(E.cfg.titulo || E.pasta)}</h1><span class="status" id="stSalvo"></span></header>
    <div id="corpo"></div>
    <nav class="abas">${[["brutos", "📥", "Arquivos"], ["slides", "🎨", "Editar"], ["exportar", "📤", "Exportar"]].map(([a, ic, t]) =>
      `<button class="${E.aba === a ? "ativa" : ""}" onclick="location.hash='#/c/${encodeURIComponent(E.pasta)}/${a}'"><span class="ic">${ic}</span>${t}</button>`).join("")}</nav>`;
  ({ brutos: telaBrutos, slides: telaEditor, exportar: telaExportar }[E.aba] || telaEditor)();
}

// ---------------- aba: arquivos (upload) ----------------
function telaBrutos() {
  const corpo = $("#corpo");
  corpo.innerHTML = `<main class="conteudo">
    <label class="upload"><b>＋ Mandar vídeos e fotos</b>Toque para escolher da galeria (pode vários de uma vez)
      <input type="file" id="arquivos" multiple accept="video/*,image/*"></label>
    <div class="enviando" id="enviando"></div>
    <p class="dica" style="margin-bottom:10px">Depois de mandar, peça pro Claude montar o carrossel (ou monte você mesmo: toque em ＋ num arquivo para virar slide).</p>
    <div class="grade" id="gradeBrutos"></div></main>`;
  $("#arquivos").onchange = (e) => enviar([...e.target.files]);
  desenharGradeBrutos();
  polls.push(setInterval(async () => {
    if (!E.brutos.some((b) => !b.pronto)) return;
    const d = await api(`/api/c/${encodeURIComponent(E.pasta)}`); E.brutos = d.brutos; desenharGradeBrutos();
  }, 3000));
}
function desenharGradeBrutos() {
  const g = $("#gradeBrutos"); if (!g) return;
  g.innerHTML = E.brutos.length ? E.brutos.map((b) => `<div class="midia">
      ${b.pronto ? `<img src="${urlM("thumb", b.nome)}" alt="" loading="lazy">` : `<div style="display:grid;place-items:center;height:100%;font-size:12px;color:#999">processando…</div>`}
      <div class="info">${b.tipo === "video" ? `🎬 ${b.dur ? b.dur.toFixed(1) + "s" : ""}` : "📷"} ${esc(b.nome)}</div>
      <button class="x" data-apagar="${esc(b.nome)}" aria-label="Apagar">✕</button>
      <button class="x" style="right:auto;left:4px" data-novo="${esc(b.nome)}" aria-label="Novo slide com este arquivo">＋</button></div>`).join("")
    : `<p class="vazio" style="grid-column:1/-1">Nenhum arquivo ainda.</p>`;
  g.onclick = async (e) => {
    const ap = e.target.closest("[data-apagar]"), nv = e.target.closest("[data-novo]");
    if (ap && confirm(`Tirar ${ap.dataset.apagar}? (vai pra lixeira)`)) {
      await api(`/api/c/${encodeURIComponent(E.pasta)}/brutos/${encodeURIComponent(ap.dataset.apagar)}`, { method: "DELETE" });
      E.brutos = E.brutos.filter((b) => b.nome !== ap.dataset.apagar); desenharGradeBrutos();
    }
    if (nv) {
      const b = infoMidia(nv.dataset.novo);
      E.cfg.slides.push({ midia: "brutos/" + b.nome, inicio: 0, duracao: b.tipo === "video" ? Math.min(5, b.dur || 5) : undefined, topo: [{ texto: "Escreva aqui" }], base: [] });
      E.slide = E.cfg.slides.length - 1; E.sel = { g: "topo", i: 0 }; salvar();
      location.hash = `#/c/${encodeURIComponent(E.pasta)}/slides`;
    }
  };
}
async function enviar(arquivos) {
  const box = $("#enviando");
  for (const f of arquivos) {
    const linha = document.createElement("div");
    linha.innerHTML = `<small>${esc(f.name)} — ${(f.size / 1e6).toFixed(1)} MB</small><div class="barra"><i></i></div>`;
    box.append(linha);
    try {
      await new Promise((ok, erro) => {
        const x = new XMLHttpRequest();
        x.open("PUT", `/api/c/${encodeURIComponent(E.pasta)}/upload?nome=${encodeURIComponent(f.name)}`);
        x.upload.onprogress = (ev) => { if (ev.lengthComputable) $("i", linha).style.width = (100 * ev.loaded / ev.total) + "%"; };
        x.onload = () => (x.status < 300 ? ok() : erro(new Error(x.responseText)));
        x.onerror = () => erro(new Error("conexão caiu"));
        x.send(f);
      });
      linha.remove();
    } catch (e) { $("small", linha).textContent += " ✗ " + e.message; }
    const d = await api(`/api/c/${encodeURIComponent(E.pasta)}`); E.brutos = d.brutos; desenharGradeBrutos();
  }
  if (arquivos.length) toast("Arquivos enviados ✓");
}

// ---------------- aba: editor ----------------
let k = 0.3; // escala do palco
// mesmo color-scheme do app: sem isso o iframe ganha fundo branco opaco
const CSS_IFR = ":root{color-scheme:dark}";
let iframePronto = false;
function telaEditor() {
  iframePronto = false;
  const corpo = $("#corpo");
  if (!E.cfg.slides.length) {
    corpo.innerHTML = `<main class="conteudo"><p class="vazio">Ainda não tem slides.<br><br>Mande os arquivos na aba <b>Arquivos</b> e peça pro Claude montar,<br>ou toque em ＋ num arquivo para criar um slide.</p></main>`;
    return;
  }
  corpo.innerHTML = `<div class="tira" id="tira"></div>
  <div class="editor-grid"><div>
    <div class="palco-wrap" id="palcoWrap"><div class="palco" id="palco">
      <div class="fundo" id="fundo"></div><iframe id="camada" title="camada de texto"></iframe>
      <div class="zona"><i style="right:2.5%;top:2%;width:11%;height:5%"></i><i style="left:2%;bottom:2.5%;width:9%;height:6.5%"></i><i style="right:2%;bottom:2.5%;width:9%;height:6.5%"></i></div>
      <div class="toque" id="toque"></div></div></div>
    <div class="ferr-palco">
      <button class="mini" id="btPlay">⏯ Pausar</button>
      <button class="mini" id="btZona" aria-pressed="false">Zona do Instagram</button>
      <button class="mini" data-acao="desfazer" title="Desfazer (⌘Z)" aria-label="Desfazer">↶ Desfazer</button>
      <button class="mini" data-acao="refazer" title="Refazer (⇧⌘Z)" aria-label="Refazer">↷ Refazer</button>
      <button class="prim" data-acao="addLivre">＋ Adicionar texto</button>
    </div></div>
    <div class="painel" id="painel"></div></div>`;
  $("#btZona").onclick = (e) => { const on = $("#palco").classList.toggle("ver-zona"); e.target.setAttribute("aria-pressed", on); };
  $("#btPlay").onclick = () => { const v = $("#fundo video"); if (!v) return; if (v.paused) { v.play(); $("#btPlay").textContent = "⏯ Pausar"; } else { v.pause(); $("#btPlay").textContent = "⏯ Tocar"; } };
  corpo.onclick = acoes;
  $("#camada").addEventListener("load", () => { iframePronto = true; desenharTexto(); });
  $("#camada").srcdoc = htmlSlide(slideAtual(), { fonte: "/estilo/fontes", zap: ZAP, css: CSS_IFR }, E.cfg);
  ligarToque();
  window.onresize = dimensionar;
  desenharTira(); montarFundo(); dimensionar(); desenharPainel();
}

function desenharTira() {
  const t = $("#tira"); if (!t) return;
  t.innerHTML = E.cfg.slides.map((s, i) => {
    const b = infoMidia(nomeMidia(s));
    return `<button class="${i === E.slide ? "ativa" : ""}" data-acao="irSlide" data-i="${i}">${b?.pronto ? `<img src="${urlM("thumb", b.nome)}" alt="">` : ""}<span>${i + 1}${s.tipo === "cta" ? " 💬" : ""}</span></button>`;
  }).join("") + `<button class="mais" data-acao="addSlide" aria-label="Novo slide">＋</button>`;
  t.querySelector(".ativa")?.scrollIntoView({ inline: "center", block: "nearest" });
}

function dimensionar() {
  const wrap = $("#palcoWrap"); if (!wrap) return;
  const maxW = Math.min(wrap.clientWidth - 24, 620);
  const maxH = window.innerWidth >= 900 ? window.innerHeight - 330 : window.innerHeight * 0.58;
  const w = Math.max(200, Math.min(maxW, maxH * 0.75));
  k = w / W;
  const p = $("#palco"); p.style.width = w + "px"; p.style.height = (w * H / W) + "px";
  $("#camada").style.transform = `scale(${k})`;
  posicionarFundo();
}

// fundo (vídeo/foto) com o MESMO enquadramento do ffmpeg: cobre 1080x1440*zoom e corta pelo foco
let fundoNome = null, seqT;
function proximoSeq() { const s = slideAtual(); if (E.seq == null || !s.trechos?.length) return; E.seq = (E.seq + 1) % s.trechos.length; montarFundo(); }
function montarFundo() {
  const s = slideAtual(), a = visivel(s), nome = nomeMidia(a), f = $("#fundo");
  if (!f) return;
  clearTimeout(seqT);
  if (E.seq != null && infoMidia(nome) && infoMidia(nome).tipo !== "video") seqT = setTimeout(proximoSeq, Number(a.duracao || 1.5) * 1000);
  if (fundoNome === nome && f.firstChild) { posicionarFundo(); reiniciarVideo(); return; }
  fundoNome = nome;
  const b = infoMidia(nome);
  if (!b) { f.innerHTML = `<div style="color:#888;padding:20px;font-size:13px">mídia não encontrada: ${esc(nome)}</div>`; return; }
  if (!b.pronto) { f.innerHTML = `<div style="color:#888;padding:20px;font-size:13px">preparando prévia…</div>`; setTimeout(async () => { await carregar(); fundoNome = null; montarFundo(); }, 3000); return; }
  if (b.tipo === "video") {
    f.innerHTML = `<video muted playsinline autoplay preload="auto" src="${urlM("proxy", nome)}"></video>`;
    const v = $("video", f);
    v.addEventListener("loadedmetadata", () => { reiniciarVideo(); posicionarFundo(); });
    v.addEventListener("timeupdate", () => {
      const a2 = visivel(), ini = Number(a2.inicio || 0), fim = ini + Number(a2.duracao || (v.duration - ini));
      if (v.currentTime >= fim - 0.05) { if (E.seq != null) proximoSeq(); else v.currentTime = ini; }
      else if (v.currentTime < ini - 0.3) v.currentTime = ini;
    });
    v.addEventListener("ended", () => { if (E.seq != null) return proximoSeq(); v.currentTime = Number(visivel().inicio || 0); v.play(); });
  } else {
    f.innerHTML = `<img src="${urlM("proxy", nome)}" alt="">`;
    $("img", f).onload = posicionarFundo;
  }
  posicionarFundo();
}
function reiniciarVideo() { const v = $("#fundo video"); if (v && v.readyState >= 1) { v.currentTime = Number(visivel().inicio || 0); v.play().catch(() => {}); } }
function posicionarFundo() {
  const el = $("#fundo")?.firstElementChild; if (!el || !/VIDEO|IMG/.test(el.tagName)) return;
  const s = visivel(), b = infoMidia(nomeMidia(s)) || {};
  const w = b.w || el.videoWidth || el.naturalWidth, h = b.h || el.videoHeight || el.naturalHeight;
  if (!w || !h) return;
  const z = s.zoom || 1, [fx, fy] = s.foco || [0.5, 0.5];
  const f = Math.max((W * z) / w, (H * z) / h), sw = w * f, sh = h * f;
  Object.assign(el.style, { width: sw * k + "px", height: sh * k + "px", left: -(sw - W) * fx * k + "px", top: -(sh - H) * fy * k + "px" });
}

// camada de texto
let rafTexto;
function desenharTexto() {
  cancelAnimationFrame(rafTexto);
  rafTexto = requestAnimationFrame(() => {
    const ifr = $("#camada"); if (!ifr || !iframePronto) return;
    const doc = ifr.contentDocument; if (!doc?.body) return;
    const sel = E.sel ? (E.sel.g === "cta" ? `[data-campo="${E.sel.campo}"]` : `[data-g="${E.sel.g}"][data-i="${E.sel.i}"]`) : null;
    const css = CSS_IFR + (sel ? `${sel}{outline:6px dashed #2d8cff;outline-offset:10px;border-radius:14px}` : "");
    const novo = new DOMParser().parseFromString(htmlSlide(slideAtual(), { fonte: "/estilo/fontes", zap: ZAP, css }, E.cfg), "text/html");
    const st = doc.querySelector("style"), nst = novo.querySelector("style");
    if (st && st.textContent !== nst.textContent) st.textContent = nst.textContent;
    doc.body.innerHTML = novo.body.innerHTML;
  });
}

// tocar / arrastar textos no palco
function ligarToque() {
  const t = $("#toque");
  let arr = null;
  const ponto = (e) => { const r = t.getBoundingClientRect(); return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; };
  t.addEventListener("pointerdown", (e) => {
    const [x, y] = ponto(e);
    const doc = $("#camada").contentDocument;
    const el = doc?.elementFromPoint(x, y)?.closest("[data-g]");
    const s = slideAtual();
    if (!el) { E.sel = null; desenharTexto(); desenharPainel(); return; }
    const novoSel = el.dataset.g === "cta" ? { g: "cta", campo: el.dataset.campo } : { g: el.dataset.g, i: Number(el.dataset.i) };
    const jaEra = E.sel && JSON.stringify(E.sel) === JSON.stringify(novoSel);
    E.sel = novoSel;
    const bloco = novoSel.g === "cta" ? null : s[novoSel.g][novoSel.i];
    const linha = el.closest(".linha"), rc = el.getBoundingClientRect();
    // limites para a caixa não sair do slide pelos lados
    const dx0 = bloco?.deslocar || 0, lim = { min: 12 - (rc.left - dx0), max: W - 12 - (rc.right - dx0) };
    arr = { x, y, movido: false, jaEra, lim, yIni: bloco && (typeof bloco.y === "number" ? bloco.y : Math.round(linha?.getBoundingClientRect().top ?? 600)), topoY: s.topoY ?? (s.tipo === "cta" ? 90 : 92), baseY: s.baseY ?? (s.seta ? 26 : 34), dx: bloco?.deslocar || 0 };
    t.setPointerCapture(e.pointerId);
    desenharTexto();
  });
  t.addEventListener("pointermove", (e) => {
    if (!arr) return;
    const [x, y] = ponto(e), dx = x - arr.x, dy = y - arr.y;
    if (!arr.movido && Math.hypot(dx, dy) < 14) return;
    arr.movido = true;
    const s = slideAtual();
    if (E.sel.g === "cta") s.topoY = Math.round(Math.max(0, Math.min(H - 100, arr.topoY + dy)));
    else { // cada caixa anda sozinha, para qualquer lugar
      const b = s[E.sel.g][E.sel.i];
      b.y = Math.round(Math.max(0, Math.min(H - 60, arr.yIni + dy)));
      let d = Math.round(Math.max(Math.min(arr.lim.min, 0), Math.min(Math.max(arr.lim.max, 0), arr.dx + dx)));
      if (Math.abs(d) < 18) d = 0; // ímã no centro
      if (d) b.deslocar = d; else delete b.deslocar;
    }
    desenharTexto();
  });
  const fim = () => {
    if (!arr) return;
    if (arr.movido) salvar();
    const focar = !arr.movido && arr.jaEra;
    arr = null;
    desenharPainel();
    if (focar) { const tx = $("#txTexto"); tx?.focus(); tx?.scrollIntoView({ block: "center", behavior: "smooth" }); }
  };
  t.addEventListener("pointerup", fim); t.addEventListener("pointercancel", fim);
}

// painel de propriedades
function desenharPainel() {
  const p = $("#painel"); if (!p) return;
  const s = slideAtual(), n = E.cfg.slides.length;
  let html = "";
  if (E.sel && E.sel.g !== "cta" && s[E.sel.g]?.[E.sel.i]) html += painelBloco(s, E.sel.g, E.sel.i);
  else if (E.sel?.g === "cta" && s.tipo === "cta") html += painelCTA(s);
  else { E.sel = null; html += `<section class="secao"><button class="prim" data-acao="addLivre" style="width:100%">＋ Adicionar texto</button>
    <p class="dica" style="text-align:center;margin:8px 0 0">Toque num texto do slide para editar · arraste para mover · ⌘Z desfaz</p></section>`; }
  const tr = s.trechos || [], a = alvo(s);
  const b = infoMidia(nomeMidia(a)) || {};
  const video = b.tipo === "video";
  const total = tr.reduce((t, x) => t + Number(x.duracao || 1.5), 0);
  html += `<section class="secao"><h3>Slide ${E.slide + 1} de ${n}
      <span class="linha-bt"><button class="mini" data-acao="moverSlide" data-d="-1" ${E.slide ? "" : "disabled"} aria-label="Mover para a esquerda">◀</button><button class="mini" data-acao="moverSlide" data-d="1" ${E.slide < n - 1 ? "" : "disabled"} aria-label="Mover para a direita">▶</button></span></h3>
    <div class="linha-bt">
      <button class="mini" data-acao="tipo" data-v="normal" aria-pressed="${s.tipo !== "cta"}">Normal</button>
      <button class="mini" data-acao="tipo" data-v="cta" aria-pressed="${s.tipo === "cta"}">Chamada final</button>
      <button class="mini" data-acao="cupom">Virar slide de cupom</button></div>
    ${s.tipo !== "cta" ? `<button class="mini" data-acao="seta" aria-pressed="${!!s.seta}">➜ Seta "arrasta pro lado" ${s.seta ? "ligada" : "desligada"}</button>` : ""}
    <div class="linha-bt"><button class="mini" data-acao="dupSlide">Duplicar slide</button><button class="mini perigo" data-acao="apagarSlide">Apagar slide</button></div>
  </section>
  <section class="secao"><h3>${tr.length ? `Takes deste slide <small style="font-weight:500;opacity:.7">${tr.length} takes · ${total.toFixed(1)}s</small>` : "Vídeo / foto do slide"}</h3>
    <div class="linha-bt">${tr.map((x, k) => `<button class="mini" data-acao="take" data-i="${k}" aria-pressed="${k === E.t}">Take ${k + 1} · ${Number(x.duracao || 1.5).toFixed(1)}s</button>`).join("")}
      <button class="mini" data-acao="addTake">＋ Juntar ${tr.length ? "mais um" : "outro"} take</button></div>
    ${tr.length ? `<div class="linha-bt">
      <button class="mini" data-acao="verSeq" aria-pressed="${E.seq != null}">${E.seq != null ? "■ Parar" : "▶ Ver os takes em sequência"}</button>
      <button class="mini" data-acao="moverTake" data-d="-1" ${E.t ? "" : "disabled"} aria-label="Take para antes">◀</button>
      <button class="mini" data-acao="moverTake" data-d="1" ${E.t < tr.length - 1 ? "" : "disabled"} aria-label="Take para depois">▶</button>
      <button class="mini perigo" data-acao="apagarTake">Tirar take ${E.t + 1}</button></div>
    <p class="dica">Editando o <b>take ${E.t + 1}</b>: escolha o arquivo e o trecho abaixo. No slide final eles entram emendados, nessa ordem.</p>`
    : `<p class="dica">Dá pra emendar vários takes curtos num slide só (ex.: 3 cortes de 1–2s da carne).</p>`}
    <div class="grade" style="grid-template-columns:repeat(auto-fill,minmax(64px,1fr))">${E.brutos.map((m) => `<button class="midia ${m.nome === nomeMidia(a) ? "sel" : ""}" data-acao="midia" data-nome="${esc(m.nome)}">${m.pronto ? `<img src="${urlM("thumb", m.nome)}" alt="${esc(m.nome)}">` : ""}<span class="info">${m.tipo === "video" ? "🎬" : "📷"}</span></button>`).join("")}</div>
    ${video ? `
    <label class="campo"><span>Começa em <b id="vIni">${Number(a.inicio || 0).toFixed(1)}s</b></span><input type="range" data-prop="inicio" min="0" max="${Math.max(0, (b.dur || 1) - 0.3).toFixed(1)}" step="0.1" value="${a.inicio || 0}"></label>` : ""}
    ${video || tr.length ? `
    <label class="campo"><span>Duração <b id="vDur">${Number(a.duracao || 0).toFixed(1)}s</b></span><input type="range" data-prop="duracao" min="${tr.length ? 0.3 : 0.5}" max="${Math.min(tr.length ? 15 : 60, b.dur || 60).toFixed(1)}" step="0.1" value="${a.duracao || Math.min(5, b.dur || 5)}"></label>` : ""}
    ${video ? `
    <button class="mini" data-acao="audio" aria-pressed="${!!(s.audio ?? E.cfg.audio)}">🔊 Som original ${(s.audio ?? E.cfg.audio) ? "ligado" : "desligado"}</button>` : ""}
    <div class="dupla">
      <label class="campo"><span>Enquadrar ↔</span><input type="range" data-prop="fx" min="0" max="1" step="0.01" value="${(a.foco || s.foco || [0.5, 0.5])[0]}"></label>
      <label class="campo"><span>Enquadrar ↕</span><input type="range" data-prop="fy" min="0" max="1" step="0.01" value="${(a.foco || s.foco || [0.5, 0.5])[1]}"></label></div>
    <label class="campo"><span>Zoom <b id="vZoom">${(a.zoom || s.zoom || 1).toFixed(2)}x</b></span><input type="range" data-prop="zoom" min="1" max="2.5" step="0.01" value="${a.zoom || s.zoom || 1}"></label>
  </section>
  <section class="secao"><h3>Recado pro Claude neste slide</h3>
    <textarea data-prop="nota" placeholder="Ex.: troca esse take por um mais animado; texto mais curto…">${esc(s.nota || "")}</textarea></section>`;
  p.innerHTML = html;
  p.oninput = entradas;
}

function painelBloco(s, g, i) {
  const b = s[g][i], est = b.estilo || estiloPadrao(i, g), px = pxDo(b, i, g), al = b.alinhar || "centro";
  return `<section class="secao"><h3>Texto · ${g === "topo" ? "em cima" : "embaixo"} ${i + 1}<button class="mini" data-acao="fecharSel">✓ Pronto</button></h3>
    <textarea id="txTexto" data-prop="texto" rows="3">${esc(b.texto)}</textarea>
    <div class="cores">${Object.entries(ESTILOS).map(([id, e]) => `<button class="cor" data-acao="estilo" data-v="${id}" aria-pressed="${est === id && !b.fundo && !b.cor}" title="${e.nome}"
      style="background:${id === "texto" ? "repeating-conic-gradient(#555 0 25%,#333 0 50%) 0 0/14px 14px" : e.fundo};color:${e.cor};${id === "texto" ? "text-shadow:0 1px 3px #000" : ""}">Aa</button>`).join("")}</div>
    <div class="dupla">
      <label class="cor-livre"><input type="color" data-prop="fundo" value="${b.fundo && b.fundo !== "transparent" ? b.fundo : (ESTILOS[est].fundo === "transparent" ? "#000000" : ESTILOS[est].fundo)}"> Fundo livre</label>
      <label class="cor-livre"><input type="color" data-prop="cor" value="${b.cor || ESTILOS[est].cor}"> Texto livre</label></div>
    <label class="campo"><span>Tamanho <b id="vTam">${px}px</b></span><input type="range" data-prop="tamanho" min="24" max="170" step="1" value="${px}"></label>
    <div class="linha-bt">${[["esquerda", "⇤ Esq."], ["centro", "↔ Centro"], ["direita", "Dir. ⇥"]].map(([v, t]) => `<button class="mini" data-acao="alinhar" data-v="${v}" aria-pressed="${al === v}">${t}</button>`).join("")}</div>
    <div class="linha-bt">
      <button class="mini" data-acao="ordem" data-d="-1" ${i ? "" : "disabled"}>↑ Subir</button>
      <button class="mini" data-acao="ordem" data-d="1" ${i < s[g].length - 1 ? "" : "disabled"}>↓ Descer</button>
      <button class="mini" data-acao="trocarGrupo">${g === "topo" ? "Levar pra baixo" : "Levar pra cima"}</button>
      <button class="mini" data-acao="dupBloco">Duplicar</button>
      <button class="mini perigo" data-acao="apagarBloco">Apagar</button></div>
    ${typeof b.y === "number" ? `<button class="mini" data-acao="encaixar">↺ Voltar pro lugar automático</button>` : ""}
    <p class="dica">Arraste a caixa para qualquer lugar do slide. Solta perto do meio, ela centraliza sozinha.</p></section>`;
}
function painelCTA(s) {
  return `<section class="secao"><h3>Chamada final<button class="mini" data-acao="fecharSel">✓ Pronto</button></h3>
    <label class="campo"><span>Caixinha de cima</span><input type="text" data-prop="cta.comente" value="${esc(s.comente)}"></label>
    <label class="campo"><span>Palavra grande</span><input type="text" data-prop="cta.palavra" value="${esc(s.palavra)}"></label>
    <label class="campo"><span>Frase de baixo</span><input type="text" data-prop="cta.chamada" value="${esc(s.chamada)}"></label>
    <label class="campo"><span>Tamanho da palavra <b id="vTamP">${s.tamanhoPalavra || 250}px</b></span><input type="range" data-prop="cta.tamanhoPalavra" min="120" max="320" value="${s.tamanhoPalavra || 250}"></label>
    <button class="mini" data-acao="zap" aria-pressed="${!!s.whatsapp}">Logo do WhatsApp ${s.whatsapp ? "ligado" : "desligado"}</button></section>`;
}

function entradas(e) {
  const el = e.target, prop = el.dataset.prop; if (!prop) return;
  const s = slideAtual(), v = el.type === "range" ? Number(el.value) : el.value;
  if (prop.startsWith("cta.")) { s[prop.slice(4)] = v; if (prop === "cta.tamanhoPalavra") $("#vTamP").textContent = v + "px"; }
  else if (["texto", "tamanho", "fundo", "cor"].includes(prop) && E.sel) {
    const b = s[E.sel.g][E.sel.i];
    b[prop] = v;
    if (prop === "tamanho") $("#vTam").textContent = v + "px";
    if (prop === "fundo" || prop === "cor") $$(".cor").forEach((c) => c.setAttribute("aria-pressed", "false"));
  } else if (["inicio", "duracao", "fx", "fy", "zoom"].includes(prop)) {
    const a = alvo(s);
    if (E.seq != null) { E.seq = null; montarFundo(); const bs = $('[data-acao="verSeq"]'); if (bs) { bs.textContent = "▶ Ver os takes em sequência"; bs.setAttribute("aria-pressed", "false"); } }
    if (prop === "inicio" || prop === "duracao") {
      a[prop] = v; $(prop === "inicio" ? "#vIni" : "#vDur").textContent = v.toFixed(1) + "s";
      const vid = $("#fundo video"); if (vid) { vid.currentTime = prop === "inicio" ? v : Math.max(Number(a.inicio || 0), Number(a.inicio || 0) + v - 1); }
      if (s.trechos && prop === "duracao") { const bt = $(`[data-acao="take"][data-i="${E.t}"]`); if (bt) bt.textContent = `Take ${E.t + 1} · ${v.toFixed(1)}s`; }
    } else if (prop === "zoom") { a.zoom = v; $("#vZoom").textContent = v.toFixed(2) + "x"; posicionarFundo(); }
    else { a.foco = [...(a.foco || s.foco || [0.5, 0.5])]; a.foco[prop === "fx" ? 0 : 1] = v; posicionarFundo(); }
  }
  else if (prop === "nota") { if (v) s.nota = v; else delete s.nota; }
  desenharTexto(); salvar();
}

function acoes(e) {
  const bt = e.target.closest("[data-acao]"); if (!bt) return;
  const a = bt.dataset.acao, s = slideAtual();
  const bloco = E.sel && E.sel.g !== "cta" ? s[E.sel.g]?.[E.sel.i] : null;
  switch (a) {
    case "irSlide": E.slide = Number(bt.dataset.i); E.sel = null; trocarSlide(); return;
    case "addSlide": {
      const base = s || {};
      E.cfg.slides.splice(E.slide + 1, 0, { midia: base.midia || (E.brutos[0] ? "brutos/" + E.brutos[0].nome : ""), inicio: 0, duracao: base.duracao, topo: [{ texto: "Escreva aqui" }], base: [] });
      E.slide++; E.sel = { g: "topo", i: 0 }; salvar(); trocarSlide(); return;
    }
    case "dupSlide": E.cfg.slides.splice(E.slide + 1, 0, structuredClone(s)); E.slide++; salvar(); trocarSlide(); return;
    case "apagarSlide": if (!confirm("Apagar este slide?")) return; E.cfg.slides.splice(E.slide, 1); E.slide = Math.max(0, E.slide - 1); E.sel = null; salvar();
      if (!E.cfg.slides.length) return telaEditor(); trocarSlide(); return;
    case "moverSlide": { const d = Number(bt.dataset.d), j = E.slide + d; [E.cfg.slides[E.slide], E.cfg.slides[j]] = [E.cfg.slides[j], E.cfg.slides[E.slide]]; E.slide = j; salvar(); desenharTira(); desenharPainel(); return; }
    case "tipo":
      if (bt.dataset.v === "cta") { Object.assign(s, aplicarPreset({ ...s, tipo: "cta" }, E.cfg)); E.sel = { g: "cta", campo: "palavra" }; }
      else { s.tipo = "normal"; s.topo ||= [{ texto: "Escreva aqui" }]; s.base ||= []; E.sel = null; }
      break;
    case "cupom": if (s.topo?.length && !confirm("Trocar os textos deste slide pelo modelo do cupom?")) return;
      Object.assign(s, aplicarPreset({ midia: s.midia, inicio: s.inicio, duracao: s.duracao, foco: s.foco, zoom: s.zoom, trechos: s.trechos, tipo: "cupom" }, E.cfg)); delete s.topoY; delete s.baseY; E.sel = null; break;
    case "seta": s.seta = !s.seta; break;
    case "audio": s.audio = !(s.audio ?? E.cfg.audio); break;
    case "zap": s.whatsapp = !s.whatsapp; break;
    case "midia": {
      const m = infoMidia(bt.dataset.nome), a = alvo(s); a.midia = "brutos/" + m.nome; a.inicio = 0;
      if (s.trechos) a.duracao = Math.min(a.duracao || 1.5, m.tipo === "video" ? m.dur || 1.5 : 15);
      else if (m.tipo === "video") s.duracao = Math.min(s.duracao || 5, m.dur || 5); else delete s.duracao;
      sincMidia(s); E.seq = null; salvar(); montarFundo(); desenharTira(); desenharPainel(); return;
    }
    case "take": E.t = Number(bt.dataset.i); E.seq = null; montarFundo(); desenharPainel(); return;
    case "addTake": {
      if (!s.trechos?.length) {
        s.trechos = [{ midia: s.midia, inicio: s.inicio || 0, duracao: s.duracao || 2, ...(s.foco ? { foco: s.foco } : {}), ...(s.zoom ? { zoom: s.zoom } : {}) }];
        for (const k of ["inicio", "duracao", "foco", "zoom"]) delete s[k];
      }
      const ult = s.trechos[s.trechos.length - 1], m = infoMidia(nomeMidia(ult));
      let ini = Math.round((Number(ult.inicio || 0) + Number(ult.duracao || 1.5)) * 10) / 10;
      if (!m || m.tipo !== "video" || ini + 1.5 > (m.dur || 0)) ini = 0;
      s.trechos.push({ midia: ult.midia, inicio: ini, duracao: 1.5 });
      E.t = s.trechos.length - 1; E.seq = null; salvar(); montarFundo(); desenharPainel(); return;
    }
    case "moverTake": { const j = E.t + Number(bt.dataset.d); [s.trechos[E.t], s.trechos[j]] = [s.trechos[j], s.trechos[E.t]]; E.t = j; sincMidia(s); salvar(); desenharTira(); desenharPainel(); return; }
    case "apagarTake": {
      s.trechos.splice(E.t, 1); E.t = Math.max(0, E.t - 1); E.seq = null;
      if (s.trechos.length === 1) { Object.assign(s, s.trechos[0]); delete s.trechos; }
      sincMidia(s); salvar(); montarFundo(); desenharTira(); desenharPainel(); return;
    }
    case "verSeq": E.seq = E.seq == null ? 0 : null; if (E.seq == null) E.t = Math.min(E.t, (s.trechos?.length || 1) - 1); montarFundo(); desenharPainel(); return;
    case "addTexto": {
      const g = bt.dataset.g; s.tipo = s.tipo === "cta" ? "normal" : s.tipo; s[g] ||= [];
      s[g].push({ texto: g === "base" ? "Veja o próximo 👉" : "Escreva aqui", estilo: s[g].length ? "preto" : "branco" });
      E.sel = { g, i: s[g].length - 1 }; break;
    }
    case "desfazer": desfazer(); return;
    case "refazer": desfazer(true); return;
    case "addLivre": {
      if (s.tipo === "cta") s.tipo = "normal";
      s.topo ||= [];
      s.topo.push({ texto: "Escreva aqui", estilo: "branco", y: 620 });
      E.sel = { g: "topo", i: s.topo.length - 1 };
      salvar(); desenharTexto(); desenharPainel();
      const tx = $("#txTexto"); if (tx) { tx.focus(); tx.select(); tx.scrollIntoView({ block: "center", behavior: "smooth" }); }
      return;
    }
    case "encaixar": if (bloco) { delete bloco.y; delete bloco.deslocar; } break;
    case "fecharSel": E.sel = null; break;
    case "estilo": if (bloco) { bloco.estilo = bt.dataset.v; delete bloco.fundo; delete bloco.cor; } break;
    case "alinhar": if (bloco) { bloco.alinhar = bt.dataset.v; delete bloco.deslocar; } break;
    case "ordem": if (bloco) { const arr = s[E.sel.g], j = E.sel.i + Number(bt.dataset.d); [arr[E.sel.i], arr[j]] = [arr[j], arr[E.sel.i]]; E.sel.i = j; } break;
    case "trocarGrupo": if (bloco) { const de = E.sel.g, para = de === "topo" ? "base" : "topo"; s[de].splice(E.sel.i, 1); s[para] ||= []; s[para].push(bloco); E.sel = { g: para, i: s[para].length - 1 }; } break;
    case "dupBloco": if (bloco) { s[E.sel.g].splice(E.sel.i + 1, 0, structuredClone(bloco)); E.sel.i++; } break;
    case "apagarBloco": if (bloco) { s[E.sel.g].splice(E.sel.i, 1); E.sel = null; } break;
    default: return;
  }
  salvar(); desenharTexto(); desenharPainel();
}
function trocarSlide() { E.t = 0; E.seq = null; desenharTira(); montarFundo(); desenharTexto(); desenharPainel(); window.scrollTo({ top: 0 }); }

// ---------------- aba: exportar ----------------
function telaExportar() {
  const corpo = $("#corpo");
  const ultimo = Math.max(0, ...E.saida.map((s) => s.t));
  const desatualizado = E.saida.length && E.cfgT > ultimo + 1000;
  corpo.innerHTML = `<main class="conteudo" style="display:grid;gap:14px">
    <section class="secao"><h3>Gerar os arquivos finais</h3>
      <p class="dica">Gera um vídeo (ou foto) por slide, 1080×1440, pronto para postar. Os textos ficam também em camadas separadas no Mac (saida/camadas).</p>
      ${desatualizado ? `<p class="dica" style="color:#ffd166">Você editou depois do último render. Gere de novo para atualizar.</p>` : ""}
      <button class="prim" id="btRender" ${E.cfg.slides.length ? "" : "disabled"}>🎬 Gerar slides finais</button>
      <div class="log" id="log" hidden></div></section>
    <section class="secao"><h3>Slides prontos <span>${E.saida.length ? `<button class="mini" id="btShare">Compartilhar todos</button>` : ""}</span></h3>
      <div class="saidas">${E.saida.length ? E.saida.map((s) => {
        const u = `/m/${encodeURIComponent(E.pasta)}/saida/${s.nome}?t=${Math.round(s.t)}`;
        return `<div class="saida">${s.nome.endsWith(".mp4") ? `<video src="${u}" muted playsinline loop controls preload="metadata"></video>` : `<img src="${u}" alt="">`}
          <a href="${u}&baixar=1" download>⬇ ${s.nome}</a></div>`;
      }).join("") : `<p class="dica">Nada gerado ainda.</p>`}</div></section>
    <section class="secao"><h3>Legenda do post <button class="mini" id="btCopiar">Copiar</button></h3>
      <textarea id="legenda" rows="8" placeholder="O Claude escreve a legenda aqui junto com o carrossel.">${esc(E.legenda)}</textarea></section>
    <section class="secao"><h3>Status</h3><div class="linha-bt">${["rascunho", "pronto pra revisar", "aprovado", "postado"].map((st) =>
      `<button class="mini" data-st="${st}" aria-pressed="${(E.cfg.status || "rascunho") === st}">${st}</button>`).join("")}</div></section>
  </main>`;
  $("#btRender").onclick = async () => {
    try { await api(`/api/c/${encodeURIComponent(E.pasta)}/render`, { method: "POST", body: JSON.stringify({ modo: "final" }) }); acompanharRender(); }
    catch (e) { toast(e.message); }
  };
  $("#btShare")?.addEventListener("click", compartilhar);
  let legT;
  $("#legenda").oninput = (e) => { E.legenda = e.target.value; clearTimeout(legT); legT = setTimeout(() => fetch(`/api/c/${encodeURIComponent(E.pasta)}/legenda`, { method: "PUT", body: E.legenda }), 600); };
  $("#btCopiar").onclick = async () => { try { await navigator.clipboard.writeText($("#legenda").value); toast("Legenda copiada ✓"); } catch { $("#legenda").select(); toast("Selecione e copie"); } };
  corpo.querySelectorAll("[data-st]").forEach((b) => (b.onclick = () => { E.cfg.status = b.dataset.st; salvar(); corpo.querySelectorAll("[data-st]").forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
  if (E.job?.rodando) acompanharRender();
}
function acompanharRender() {
  const log = $("#log"), bt = $("#btRender");
  if (log) log.hidden = false; if (bt) { bt.disabled = true; bt.textContent = "Gerando… (pode levar uns minutos)"; }
  pararPolls();
  polls.push(setInterval(async () => {
    const j = await api(`/api/c/${encodeURIComponent(E.pasta)}/render`).catch(() => null);
    if (!j) return;
    if ($("#log")) { $("#log").textContent = j.log || "começando…"; $("#log").scrollTop = 1e9; }
    if (!j.rodando) {
      pararPolls();
      toast(j.ok ? "Slides prontos ✓" : "Deu erro no render — veja o log");
      const logTxt = j.log; await carregar(); telaExportar();
      if (!j.ok && $("#log")) { $("#log").hidden = false; $("#log").textContent = logTxt; }
    }
  }, 1500));
}
async function compartilhar() {
  try {
    toast("Preparando arquivos…");
    const files = await Promise.all(E.saida.map(async (s) => {
      const b = await (await fetch(`/m/${encodeURIComponent(E.pasta)}/saida/${s.nome}`)).blob();
      return new File([b], `${E.pasta}-${s.nome}`, { type: s.nome.endsWith(".mp4") ? "video/mp4" : "image/jpeg" });
    }));
    if (navigator.canShare?.({ files })) await navigator.share({ files });
    else toast("Seu navegador não compartilha vários arquivos — use os botões ⬇");
  } catch (e) { if (e.name !== "AbortError") toast("Não deu: " + e.message); }
}

window.addEventListener("hashchange", rota);
rota();
