#!/usr/bin/env node
// Servidor do editor de carrosséis (roda no Mac; acessa pelo celular via ngrok).
//   node app/server.mjs            -> http://localhost:4310
// Senha: variável SENHA ou arquivo app/.senha (criado na 1ª vez, com senha aleatória).

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, execFile } from "node:child_process";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CARROSSEIS = path.join(RAIZ, "carrosseis");
const PUBLICO = path.join(RAIZ, "app/public");
const PORTA = Number(process.env.PORTA || 4310);
fs.mkdirSync(CARROSSEIS, { recursive: true });

// ---------- senha / sessão ----------
const arqSenha = path.join(RAIZ, "app/.senha");
if (!process.env.SENHA && !fs.existsSync(arqSenha)) {
  const nova = crypto.randomBytes(4).toString("hex");
  fs.writeFileSync(arqSenha, nova + "\n", { mode: 0o600 });
}
const SENHA = (process.env.SENHA || fs.readFileSync(arqSenha, "utf8")).trim();
const SEGREDO = crypto.createHash("sha256").update("carrosseis:" + SENHA).digest();
const tokenOk = (t) => {
  if (!t) return false;
  const esperado = crypto.createHmac("sha256", SEGREDO).update("ok").digest("hex");
  return t.length === esperado.length && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(esperado));
};
const cookies = (req) => Object.fromEntries((req.headers.cookie || "").split(/;\s*/).filter(Boolean).map((c) => c.split("=").map(decodeURIComponent)));

// ---------- util ----------
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2",
  ".mp4": "video/mp4", ".mov": "video/quicktime", ".m4v": "video/mp4", ".webm": "video/webm", ".webmanifest": "application/manifest+json" };
const VID = /\.(mp4|mov|m4v|webm|mkv)$/i, IMG = /\.(jpe?g|png|heic|heif|webp)$/i;
const nomeSeguro = (n) => /^[\w][\w.\- ()]*$/u.test(n) && !n.includes("..");
const limparNome = (n) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.\-]+/g, "_").replace(/^[._]+/, "").slice(0, 120) || "arquivo";
const json = (res, obj, st = 200) => { res.writeHead(st, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(obj)); };
const lerCorpo = (req, max = 5e6) => new Promise((ok, erro) => {
  let d = ""; req.on("data", (c) => { d += c; if (d.length > max) { erro(new Error("grande demais")); req.destroy(); } });
  req.on("end", () => ok(d)); req.on("error", erro);
});
const pastaDe = (p) => { if (!nomeSeguro(p)) return null; const d = path.join(CARROSSEIS, p); return fs.existsSync(d) ? d : null; };
const sh = (cmd, args) => new Promise((ok, erro) => execFile(cmd, args, { maxBuffer: 1 << 26 }, (e, out, err) => (e ? erro(new Error(err || e.message)) : ok(out))));

function servirArquivo(req, res, arq, extra = {}) {
  if (!fs.existsSync(arq) || !fs.statSync(arq).isFile()) { res.writeHead(404); return res.end("não achei"); }
  const tam = fs.statSync(arq).size;
  const tipo = TIPOS[path.extname(arq).toLowerCase()] || "application/octet-stream";
  const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
  const base = { "content-type": tipo, "accept-ranges": "bytes", "cache-control": "no-cache", ...extra };
  if (range) {
    const ini = range[1] ? Number(range[1]) : tam - Number(range[2]);
    const fim = range[1] && range[2] ? Math.min(Number(range[2]), tam - 1) : tam - 1;
    res.writeHead(206, { ...base, "content-range": `bytes ${ini}-${fim}/${tam}`, "content-length": fim - ini + 1 });
    return fs.createReadStream(arq, { start: ini, end: fim }).pipe(res);
  }
  res.writeHead(200, { ...base, "content-length": tam });
  fs.createReadStream(arq).pipe(res);
}

// ---------- proxies leves (pra prévia no celular: H.264 720p / JPG) ----------
const filaProxy = [];
let fazendoProxy = false;
const proxyDir = (pasta) => path.join(pasta, "brutos/.proxy");
async function infoMidia(pasta, nome) {
  const arq = path.join(pasta, "brutos", nome);
  const meta = path.join(proxyDir(pasta), nome + ".json");
  if (fs.existsSync(meta) && fs.statSync(meta).mtimeMs >= fs.statSync(arq).mtimeMs) return JSON.parse(fs.readFileSync(meta, "utf8"));
  return null;
}
async function gerarProxy(pasta, nome) {
  const arq = path.join(pasta, "brutos", nome);
  const dir = proxyDir(pasta); fs.mkdirSync(dir, { recursive: true });
  const info = { nome, tipo: VID.test(nome) ? "video" : "foto" };
  if (info.tipo === "video") {
    const out = path.join(dir, nome + ".mp4");
    await sh("ffmpeg", ["-y", "-v", "error", "-hwaccel", "videotoolbox", "-i", arq, "-vf", "scale='if(gt(iw,ih),-2,720)':'if(gt(iw,ih),720,-2)',fps=30", "-c:v", "libx264", "-preset", "veryfast", "-crf", "27",
      "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", out]);
    const j = JSON.parse(await sh("ffprobe", ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", out]));
    const v = j.streams.find((s) => s.codec_type === "video");
    Object.assign(info, { w: v.width, h: v.height, dur: Number(j.format.duration), audio: j.streams.some((s) => s.codec_type === "audio") });
    await sh("ffmpeg", ["-y", "-v", "error", "-ss", String(Math.min(1, info.dur / 2)), "-i", out, "-frames:v", "1", "-vf", "scale=240:-2", path.join(dir, nome + ".thumb.jpg")]);
  } else {
    let src = arq;
    if (/\.hei[cf]$/i.test(nome)) { src = path.join(dir, nome + ".full.jpg"); await sh("sips", ["-s", "format", "jpeg", arq, "--out", src]); }
    await sh("ffmpeg", ["-y", "-v", "error", "-i", src, "-vf", "scale='if(gt(iw,ih),-2,1440)':'if(gt(iw,ih),1440,-2)'", "-q:v", "3", path.join(dir, nome + ".jpg")]);
    await sh("ffmpeg", ["-y", "-v", "error", "-i", src, "-vf", "scale=240:-2", path.join(dir, nome + ".thumb.jpg")]);
    const j = JSON.parse(await sh("ffprobe", ["-v", "error", "-print_format", "json", "-show_streams", path.join(dir, nome + ".jpg")]));
    Object.assign(info, { w: j.streams[0].width, h: j.streams[0].height });
  }
  fs.writeFileSync(path.join(dir, nome + ".json"), JSON.stringify(info));
  return info;
}
function enfileirarProxy(pasta, nome) { filaProxy.push([pasta, nome]); rodarFila(); }
async function rodarFila() { // 3 prévias ao mesmo tempo
  if (fazendoProxy) return; fazendoProxy = true;
  await Promise.all([0, 1, 2].map(async () => {
    while (filaProxy.length) {
      const [p, n] = filaProxy.shift();
      try { await gerarProxy(p, n); console.log(`proxy ${n} ✓`); } catch (e) { console.error(`proxy ${n} falhou:`, e.message.slice(0, 300)); }
    }
  }));
  fazendoProxy = false;
}
function listarBrutos(pasta) {
  const dir = path.join(pasta, "brutos");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((n) => !n.startsWith(".") && !n.startsWith("_") && (VID.test(n) || IMG.test(n))).sort().map((nome) => {
    const meta = path.join(proxyDir(pasta), nome + ".json");
    const info = fs.existsSync(meta) ? JSON.parse(fs.readFileSync(meta, "utf8")) : null;
    if (!info && !filaProxy.some(([p, n]) => p === pasta && n === nome)) enfileirarProxy(pasta, nome);
    return info ? { ...info, pronto: true } : { nome, tipo: VID.test(nome) ? "video" : "foto", pronto: false };
  });
}

// ---------- render ----------
let job = null; // { pasta, modo, log, rodando, ok, inicio, fim }
function renderizar(pastaNome, modo, so) {
  if (job?.rodando) return false;
  const args = [path.join(RAIZ, "ferramentas/render.mjs"), path.join(CARROSSEIS, pastaNome)];
  if (modo === "previa") args.push("--previa");
  (so || []).forEach((n) => args.push("--so", String(n)));
  job = { pasta: pastaNome, modo, log: "", rodando: true, ok: null, inicio: Date.now() };
  const p = spawn(process.execPath, args, { cwd: RAIZ });
  const add = (d) => { job.log = (job.log + d.toString()).slice(-8000); };
  p.stdout.on("data", add); p.stderr.on("data", add);
  p.on("close", (code) => { job.rodando = false; job.ok = code === 0; job.fim = Date.now(); });
  return true;
}

function resumo(p) {
  const dir = path.join(CARROSSEIS, p);
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(path.join(dir, "carrossel.json"), "utf8")); } catch {}
  const st = fs.statSync(fs.existsSync(path.join(dir, "carrossel.json")) ? path.join(dir, "carrossel.json") : dir);
  const nBrutos = fs.existsSync(path.join(dir, "brutos")) ? fs.readdirSync(path.join(dir, "brutos")).filter((n) => VID.test(n) || IMG.test(n)).length : 0;
  return { pasta: p, titulo: cfg.titulo || p, slides: (cfg.slides || []).length, brutos: nBrutos, status: cfg.status || "rascunho", atualizado: st.mtimeMs };
}

// ---------- rotas ----------
const LOGIN = (erro) => `<!doctype html><html lang="pt-br"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Carrosséis</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#111;color:#fff;font:16px system-ui}
form{display:grid;gap:12px;width:min(320px,86vw)}input,button{font:inherit;padding:14px;border-radius:12px;border:0}button{background:#fff;color:#111;font-weight:700}
p{color:#f88;margin:0}</style></head><body><form method="post" action="/login"><h2 style="margin:0">Carrosséis 🎩</h2>
<input type="password" name="senha" placeholder="Senha" autofocus autocomplete="current-password">${erro ? "<p>Senha errada</p>" : ""}<button>Entrar</button></form></body></html>`;

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://x");
    const rota = decodeURIComponent(url.pathname);

    if (rota === "/login" && req.method === "POST") {
      const senha = new URLSearchParams(await lerCorpo(req)).get("senha") || "";
      if (senha.trim() !== SENHA) { res.writeHead(401, { "content-type": "text/html; charset=utf-8" }); return res.end(LOGIN(true)); }
      const https = req.headers["x-forwarded-proto"] === "https";
      res.writeHead(303, { location: "/", "set-cookie": `sessao=${crypto.createHmac("sha256", SEGREDO).update("ok").digest("hex")}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${https ? "; Secure" : ""}` });
      return res.end();
    }
    if (rota === "/manifest.webmanifest" || rota === "/icone.svg") return servirArquivo(req, res, path.join(PUBLICO, rota));
    if (!tokenOk(cookies(req).sessao)) {
      if (rota.startsWith("/api/") || rota.startsWith("/m/")) return json(res, { erro: "faça login" }, 401);
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return res.end(LOGIN(false));
    }

    // estáticos
    if (rota === "/" || rota === "/index.html") return servirArquivo(req, res, path.join(PUBLICO, "index.html"));
    if (rota.startsWith("/app/")) { const a = path.join(PUBLICO, rota.slice(5)); if (a.startsWith(PUBLICO)) return servirArquivo(req, res, a); }
    if (rota === "/modelo.mjs") return servirArquivo(req, res, path.join(RAIZ, "ferramentas/modelo.mjs"));
    if (rota.startsWith("/estilo/")) { const a = path.join(RAIZ, rota); if (a.startsWith(path.join(RAIZ, "estilo"))) return servirArquivo(req, res, a); }

    // mídia: /m/<pasta>/<brutos|proxy|thumb|saida>/<arquivo>
    if (rota.startsWith("/m/")) {
      const [, , p, tipo, ...resto] = rota.split("/");
      const pasta = pastaDe(p); const nome = resto.join("/");
      if (!pasta || !nome || nome.includes("..")) return json(res, { erro: "caminho inválido" }, 400);
      if (tipo === "brutos") return servirArquivo(req, res, path.join(pasta, "brutos", nome));
      if (tipo === "proxy") {
        const info = await infoMidia(pasta, nome);
        return servirArquivo(req, res, path.join(proxyDir(pasta), nome + (info?.tipo === "video" || VID.test(nome) ? ".mp4" : ".jpg")));
      }
      if (tipo === "thumb") return servirArquivo(req, res, path.join(proxyDir(pasta), nome + ".thumb.jpg"));
      if (tipo === "saida") {
        const extra = url.searchParams.has("baixar") ? { "content-disposition": `attachment; filename="${p}-${path.basename(nome)}"` } : {};
        return servirArquivo(req, res, path.join(pasta, "saida", nome), extra);
      }
    }

    // API
    if (rota === "/api/carrosseis" && req.method === "GET") {
      const lista = fs.readdirSync(CARROSSEIS).filter((p) => nomeSeguro(p) && fs.statSync(path.join(CARROSSEIS, p)).isDirectory()).map(resumo);
      return json(res, lista.sort((a, b) => b.atualizado - a.atualizado));
    }
    if (rota === "/api/carrosseis" && req.method === "POST") {
      const { titulo } = JSON.parse(await lerCorpo(req) || "{}");
      const hoje = new Date().toISOString().slice(0, 10);
      const slug = limparNome(String(titulo || "novo").toLowerCase()).replace(/_/g, "-").replace(/\./g, "").slice(0, 50);
      let p = `${hoje}-${slug}`, k = 2;
      while (fs.existsSync(path.join(CARROSSEIS, p))) p = `${hoje}-${slug}-${k++}`;
      fs.mkdirSync(path.join(CARROSSEIS, p, "brutos"), { recursive: true });
      fs.writeFileSync(path.join(CARROSSEIS, p, "carrossel.json"), JSON.stringify({ titulo: titulo || p, status: "aguardando brutos", cupom: "CHAPEUDEVIAGEM", audio: false, slides: [] }, null, 2) + "\n");
      return json(res, { pasta: p });
    }

    const m = /^\/api\/c\/([^/]+)(?:\/(.+))?$/.exec(rota);
    if (m) {
      const pasta = pastaDe(m[1]);
      if (!pasta) return json(res, { erro: "carrossel não existe" }, 404);
      const acao = m[2] || "";
      const cfgArq = path.join(pasta, "carrossel.json");

      if (!acao && req.method === "GET") {
        const cfg = JSON.parse(fs.readFileSync(cfgArq, "utf8"));
        const saida = fs.existsSync(path.join(pasta, "saida")) ? fs.readdirSync(path.join(pasta, "saida")).filter((f) => /^\d\d\.(mp4|jpg)$/.test(f)).sort()
          .map((f) => ({ nome: f, t: fs.statSync(path.join(pasta, "saida", f)).mtimeMs })) : [];
        const previa = fs.existsSync(path.join(pasta, "saida/previa")) ? fs.readdirSync(path.join(pasta, "saida/previa")).filter((f) => /^\d\d\.jpg$/.test(f)).sort() : [];
        let legenda = "";
        try { legenda = fs.readFileSync(path.join(pasta, "legenda.md"), "utf8"); } catch {}
        return json(res, { cfg, cfgT: fs.statSync(cfgArq).mtimeMs, brutos: listarBrutos(pasta), saida, previa, legenda, job: job?.pasta === m[1] ? job : null });
      }
      if (!acao && req.method === "PUT") {
        const cfg = JSON.parse(await lerCorpo(req));
        if (!Array.isArray(cfg.slides)) return json(res, { erro: "formato inválido" }, 400);
        const hist = path.join(pasta, ".historico"); fs.mkdirSync(hist, { recursive: true });
        if (fs.existsSync(cfgArq)) fs.copyFileSync(cfgArq, path.join(hist, `${Date.now()}.json`));
        const velhos = fs.readdirSync(hist).sort(); velhos.slice(0, Math.max(0, velhos.length - 60)).forEach((f) => fs.rmSync(path.join(hist, f)));
        fs.writeFileSync(cfgArq, JSON.stringify(cfg, null, 2) + "\n");
        return json(res, { ok: true });
      }
      if (acao === "legenda" && req.method === "PUT") {
        fs.writeFileSync(path.join(pasta, "legenda.md"), await lerCorpo(req));
        return json(res, { ok: true });
      }
      if (acao === "upload" && req.method === "PUT") {
        const nome = limparNome(url.searchParams.get("nome") || "arquivo");
        if (!VID.test(nome) && !IMG.test(nome)) return json(res, { erro: "só vídeo ou foto" }, 400);
        fs.mkdirSync(path.join(pasta, "brutos"), { recursive: true });
        let final = nome, k = 2;
        while (fs.existsSync(path.join(pasta, "brutos", final))) final = nome.replace(/(\.\w+)$/, `-${k++}$1`);
        const destino = path.join(pasta, "brutos", final);
        const parcial = destino + ".parcial";
        await new Promise((ok, erro) => { const w = fs.createWriteStream(parcial); req.pipe(w); w.on("finish", ok); w.on("error", erro); req.on("error", erro); });
        fs.renameSync(parcial, destino);
        enfileirarProxy(pasta, final);
        return json(res, { ok: true, nome: final });
      }
      if (acao.startsWith("brutos/") && req.method === "DELETE") {
        const nome = acao.slice(7);
        if (!nomeSeguro(nome)) return json(res, { erro: "nome inválido" }, 400);
        const lixo = path.join(pasta, "brutos/.lixeira"); fs.mkdirSync(lixo, { recursive: true });
        fs.renameSync(path.join(pasta, "brutos", nome), path.join(lixo, nome)); // vai pra lixeira, não apaga de vez
        return json(res, { ok: true });
      }
      if (acao === "render" && req.method === "POST") {
        const { modo, so } = JSON.parse(await lerCorpo(req) || "{}");
        if (!renderizar(m[1], modo === "previa" ? "previa" : "final", so)) return json(res, { erro: "já tem um render rodando" }, 409);
        return json(res, { ok: true });
      }
      if (acao === "render" && req.method === "GET") return json(res, job?.pasta === m[1] ? job : null);
    }

    res.writeHead(404); res.end("não achei");
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, { erro: e.message }, 500); else res.end();
  }
});
server.requestTimeout = 0; // uploads grandes de vídeo
server.listen(PORTA, () => console.log(`editor de carrosséis em http://localhost:${PORTA}  (senha em app/.senha)`));
