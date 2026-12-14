// Modelo visual dos slides — usado pelo renderizador (Node) E pelo editor (navegador).
// Mudou aqui, muda nos dois: o que o editor mostra é exatamente o que sai no vídeo.
// Não use APIs do Node neste arquivo.

export const W = 1080, H = 1440; // 3:4, formato atual do carrossel do Instagram

// Tamanhos de fonte em px (quadro de 1080 de largura)
export const TAM = { gg: 120, g: 88, m: 64, p: 48, pp: 40 };

// Estilos de caixa de texto. Padrão do perfil: preto no branco, branco no preto,
// ou cor pastel de fundo com texto no tom escuro da mesma cor.
export const ESTILOS = {
  branco:  { nome: "Branco",  fundo: "#ffffff", cor: "#0b0b0b" },
  preto:   { nome: "Preto",   fundo: "#0b0b0b", cor: "#ffffff" },
  verde:   { nome: "Verde",   fundo: "#d3f5c4", cor: "#1d5c12" },
  rosa:    { nome: "Rosa",    fundo: "#ffd9e7", cor: "#8c1748" },
  azul:    { nome: "Azul",    fundo: "#d3e8ff", cor: "#0e3b72" },
  amarelo: { nome: "Amarelo", fundo: "#fff0b3", cor: "#6a4b00" },
  lilas:   { nome: "Lilás",   fundo: "#e7dbff", cor: "#4a2a8a" },
  laranja: { nome: "Laranja", fundo: "#ffe0c4", cor: "#8a3a00" },
  texto:   { nome: "Sem caixa", fundo: "transparent", cor: "#ffffff" },
};

export const CUPOM_PADRAO = "CHAPEUDEVIAGEM";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function estiloPadrao(i, grupo) {
  if (grupo === "base") return "branco";
  return i === 0 ? "branco" : "preto";
}

export function tamAuto(b, i, grupo) {
  const n = [...String(b.texto || "")].length;
  const estilo = b.estilo || estiloPadrao(i, grupo);
  if (grupo === "base") return n <= 30 ? "m" : n <= 60 ? "p" : "pp";
  if (i === 0 && estilo !== "preto") return n <= 18 ? "g" : n <= 34 ? "m" : n <= 70 ? "p" : "pp";
  return n <= 22 ? "m" : n <= 60 ? "p" : "pp";
}

export function pxDo(b, i, grupo) {
  const t = b.tamanho || tamAuto(b, i, grupo);
  return typeof t === "number" ? t : TAM[t] || TAM.m;
}

// Transforma slides "tipo: cupom" em blocos comuns (editáveis)
export function aplicarPreset(s, cfg = {}) {
  s = structuredClone(s);
  const cupom = cfg.cupom || CUPOM_PADRAO;
  if (s.tipo === "cupom" && !s.topo) {
    s.topo = [
      { texto: "Use o cupom:", estilo: "preto", tamanho: 64, alinhar: "esquerda" },
      { texto: cupom, estilo: "branco", tamanho: cupom.length > 14 ? 100 : 110 },
      { texto: "no site oficial!🥳", estilo: "preto", tamanho: 46, alinhar: "direita" },
    ];
    if (!s.base) s.base = [{ texto: "Receba dicas e\nofertas diariamente !", estilo: "preto", tamanho: 64 }];
    if (s.seta === undefined) s.seta = true;
    s.tipo = "normal";
  }
  if (s.tipo === "cta") {
    s.comente ??= "COMENTE:";
    s.palavra ??= "QUERO";
    s.chamada ??= "E entre no grupo do whatsapp!";
    s.whatsapp ??= true;
  }
  return s;
}

const SETA = `<svg viewBox="0 0 120 60" width="150" height="75"><path d="M6 30 H96 M72 8 L104 30 L72 52" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function blocoHTML(b, i, grupo) {
  const est = ESTILOS[b.estilo || estiloPadrao(i, grupo)] || ESTILOS.branco;
  const fundo = b.fundo || est.fundo, cor = b.cor || est.cor;
  const semCaixa = fundo === "transparent";
  const px = pxDo(b, i, grupo);
  const al = b.alinhar || "centro";
  const dx = b.deslocar ? `transform:translateX(${b.deslocar}px);` : "";
  const livre = typeof b.y === "number"; // caixa solta: arrastada para qualquer lugar (y = topo em px)
  const st = `font-size:${px}px;background:${fundo};color:${cor};${semCaixa ? "text-shadow:0 3px 14px rgba(0,0,0,.55),0 1px 3px rgba(0,0,0,.6);" : ""}${b.peso ? `font-weight:${b.peso};` : ""}`;
  return `<div class="linha al-${al}${livre ? " livre" : ""}" style="${dx}${livre ? `top:${b.y}px;` : ""}"><span class="caixa" data-g="${grupo}" data-i="${i}"><span class="bx" style="${st}">${esc(b.texto).replace(/\n/g, "<br>")}</span></span></div>`;
}

const normal = (b) => (typeof b === "string" ? { texto: b } : b);
// caixas presas ao grupo (empilhadas) — as soltas (com y) saem em soltasHTML, mantendo o índice
const grupoHTML = (blocos = [], g) => (blocos || []).map((b, i) => (typeof normal(b).y === "number" ? "" : blocoHTML(normal(b), i, g))).join("");
const soltasHTML = (blocos = [], g) => (blocos || []).map((b, i) => (typeof normal(b).y === "number" ? blocoHTML(normal(b), i, g) : "")).join("");

// Gera o HTML (1080x1440, fundo transparente) só com a CAMADA DE TEXTO do slide.
// opts.fonte: URL da pasta estilo/fontes ; opts.zap: SVG do WhatsApp ; opts.seta: SVG da seta
export function htmlSlide(slide, opts = {}, cfg = {}) {
  const s = aplicarPreset(slide, cfg);
  const fonte = opts.fonte || "/estilo/fontes";
  let corpo;
  if (s.tipo === "cta") {
    const p = String(s.palavra || "");
    const terminaO = s.whatsapp && /O$/i.test(p);
    corpo = `<div class="cta">
      <div class="linha al-esquerda" style="padding-left:40px"><span class="bx" data-g="cta" data-campo="comente" style="font-size:64px;background:#fff;color:#0b0b0b">${esc(s.comente)}</span></div>
      <div class="palavra" data-g="cta" data-campo="palavra">${esc(terminaO ? p.slice(0, -1) : p)}${s.whatsapp ? `<span class="zap">${opts.zap || ""}</span>` : ""}</div>
      <div class="chamada" data-g="cta" data-campo="chamada">${esc(s.chamada)}</div></div>`;
  } else {
    const temBase = (s.base || []).some((b) => typeof normal(b).y !== "number");
    corpo = `<div class="topo" data-grupo="topo">${grupoHTML(s.topo, "topo")}</div>
      <div class="base" data-grupo="base">${grupoHTML(s.base, "base")}${s.seta && temBase ? `<div class="seta">${SETA}</div>` : ""}</div>
      ${s.seta && !temBase ? `<div class="seta solta">${SETA}</div>` : ""}
      ${soltasHTML(s.topo, "topo")}${soltasHTML(s.base, "base")}`;
  }
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:TT;src:url(${fonte}/TikTokSans-latin.woff2) format("woff2");font-weight:300 900;font-stretch:75% 150%;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;}
@font-face{font-family:TT;src:url(${fonte}/TikTokSans-latin-ext.woff2) format("woff2");font-weight:300 900;font-stretch:75% 150%;unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF;}
html,body{margin:0;width:${W}px;height:${H}px;background:transparent;overflow:hidden}
body{font-family:TT,"Apple Color Emoji","Noto Color Emoji",sans-serif;position:relative;font-stretch:95%;font-variation-settings:"opsz" 36}
.topo{position:absolute;left:0;right:0;top:${s.topoY ?? 92}px;display:flex;flex-direction:column}
.base{position:absolute;left:0;right:0;bottom:${s.baseY ?? (s.seta ? 26 : 34)}px;display:flex;flex-direction:column}
.linha{display:flex;padding:0 56px;margin-top:-10px;position:relative}
.linha:first-child{margin-top:0}
.linha:nth-child(2){z-index:2}
.linha.livre{position:absolute;left:0;right:0;margin:0;z-index:3}
.al-centro{justify-content:center;text-align:center}.al-esquerda{justify-content:flex-start;text-align:left}.al-direita{justify-content:flex-end;text-align:right}
.caixa{display:inline-block;max-width:100%;line-height:0}
.bx{display:inline;font-weight:800;line-height:1.24;padding:.07em .32em .09em;border-radius:.2em;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.caixa .bx{line-height:1.24}
.cta .bx{display:inline-block}
.seta{display:flex;justify-content:flex-end;padding-right:190px;margin-top:22px;filter:drop-shadow(0 2px 6px rgba(0,0,0,.45))}
.seta.solta{position:absolute;right:0;bottom:70px}
.cta{position:absolute;left:0;right:0;top:${s.topoY ?? 90}px}
.palavra{font-weight:900;font-size:${s.tamanhoPalavra || 250}px;line-height:.95;color:#fff;letter-spacing:-0.02em;padding-left:110px;margin-top:6px;text-shadow:0 6px 24px rgba(0,0,0,.45);display:flex;align-items:center}
.zap{display:inline-flex;width:.8em;height:.8em;border-radius:50%;background:#2fc64a;align-items:center;justify-content:center;margin-left:.02em;box-shadow:0 6px 24px rgba(0,0,0,.35),inset 0 -6px 14px rgba(0,0,0,.12)}
.zap svg{width:62%;height:62%;fill:#fff}
.chamada{font-weight:800;font-size:${s.tamanhoChamada || 46}px;color:#fff;text-align:right;padding-right:120px;margin-top:-34px;position:relative;text-shadow:0 3px 14px rgba(0,0,0,.6),0 1px 3px rgba(0,0,0,.6)}
${opts.css || ""}
</style></head><body>${corpo}</body></html>`;
}

// Filtro ffmpeg de enquadramento: preenche 1080x1440 cortando o excesso, com foco e zoom
export function filtroQuadro(s) {
  const [fx, fy] = s.foco || [0.5, 0.5];
  const z = s.zoom || 1;
  return `scale=${Math.round(W * z)}:${Math.round(H * z)}:force_original_aspect_ratio=increase,crop=${W}:${H}:(iw-${W})*${fx}:(ih-${H})*${fy},setsar=1`;
}
