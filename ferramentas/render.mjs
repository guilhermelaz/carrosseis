#!/usr/bin/env node
// Renderiza um carrossel no estilo @chapeudeviagem.
//
//   node ferramentas/render.mjs carrosseis/<pasta>            -> slides finais em saida/
//   node ferramentas/render.mjs carrosseis/<pasta> --previa   -> só quadros parados (rápido) em saida/previa/
//   node ferramentas/render.mjs carrosseis/<pasta> --so 3     -> só o slide 3 (pode repetir: --so 1 --so 4)
//
// Saída SEMPRE em camadas:
//   saida/NN.mp4 | NN.jpg            slide final (texto aplicado) — é o que vai pro Instagram
//   saida/camadas/NN-texto.png       camada de texto, PNG transparente 1080x1440
//   saida/camadas/NN-fundo.mp4|jpg   fundo limpo (já cortado/enquadrado), sem texto
// A fonte da verdade é o carrossel.json: qualquer texto/cor/posição se edita lá (ou no app).

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { W, H, htmlSlide, filtroQuadro } from "./modelo.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const FPS = 30;
const IMG = /\.(jpe?g|png|heic|heif|webp)$/i;
const run = (cmd, a) => execFileSync(cmd, a, { stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 26 }).toString();

const args = process.argv.slice(2);
const pasta = path.resolve(args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--so") || ".");
const previa = args.includes("--previa");
const so = args.flatMap((a, i) => (a === "--so" ? [Number(args[i + 1])] : []));

const cfg = JSON.parse(fs.readFileSync(path.join(pasta, "carrossel.json"), "utf8"));
const saida = path.join(pasta, "saida");
const camadas = path.join(saida, "camadas");
const tmp = path.join(saida, ".tmp");
for (const d of [saida, camadas, tmp, path.join(saida, "previa")]) fs.mkdirSync(d, { recursive: true });

const ZAP = fs.readFileSync(path.join(RAIZ, "estilo/whatsapp-simpleicons.svg"), "utf8").replace(/<title>.*?<\/title>/, "");
const FONTE = pathToFileURL(path.join(RAIZ, "estilo/fontes")).href;

function probe(file) {
  const j = JSON.parse(run("ffprobe", ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", file]));
  return { dur: Number(j.format.duration || 0), audio: j.streams.some((s) => s.codec_type === "audio") };
}

function camadaTexto(s, png) {
  const html = path.join(tmp, path.basename(png, ".png") + ".html");
  fs.writeFileSync(html, htmlSlide(s, { fonte: FONTE, zap: ZAP }, cfg));
  run(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
    "--default-background-color=00000000", `--window-size=${W},${H}`, "--virtual-time-budget=3000",
    "--allow-file-access-from-files", `--screenshot=${png}`, pathToFileURL(html).href]);
}

// HEIC (iPhone) -> JPG, que o ffmpeg lê sem drama
function midiaLegivel(m) {
  if (!/\.hei[cf]$/i.test(m)) return m;
  const j = path.join(tmp, path.basename(m).replace(/\.hei[cf]$/i, ".jpg"));
  if (!fs.existsSync(j)) run("sips", ["-s", "format", "jpeg", m, "--out", j]);
  return j;
}

const prontos = [];
for (let i = 0; i < cfg.slides.length; i++) {
  if (so.length && !so.includes(i + 1)) continue;
  const n = String(i + 1).padStart(2, "0");
  const s = cfg.slides[i];
  // Vários takes num slide só: "trechos" (cada um com midia/inicio/duracao e, se quiser, foco/zoom/velocidade próprios)
  const tr = s.trechos?.length ? s.trechos.map((t) => ({ ...t, foco: t.foco || s.foco, zoom: t.zoom || s.zoom, velocidade: t.velocidade ?? s.velocidade })) : null;
  for (const t of tr || [s]) {
    if (!fs.existsSync(path.resolve(pasta, t.midia || ""))) { console.error(`Slide ${i + 1}: mídia não encontrada: ${t.midia}`); process.exit(1); }
  }
  const p0 = tr ? tr[0] : s;
  const midia = midiaLegivel(path.resolve(pasta, p0.midia));
  const foto = IMG.test(midia);
  const ini = Number(p0.inicio || 0);
  const png = path.join(camadas, `${n}-texto.png`);
  camadaTexto(s, png);
  const quadro = filtroQuadro(p0);

  if (previa) {
    const out = path.join(saida, "previa", `${n}.jpg`);
    const t = foto ? [] : ["-ss", String(ini + (s.quadroPrevia ?? Math.min(1, (p0.duracao || 2) / 2)))];
    run("ffmpeg", ["-y", "-v", "error", ...t, "-i", midia, "-i", png, "-filter_complex",
      `[0:v]${quadro}[v];[v][1:v]overlay=0:0`, "-frames:v", "1", "-q:v", "3", out]);
    prontos.push(out); console.log(`prévia ${n} ✓`); continue;
  }

  if (!tr && foto && !s.duracao) {
    const fundo = path.join(camadas, `${n}-fundo.jpg`);
    run("ffmpeg", ["-y", "-v", "error", "-i", midia, "-vf", quadro, "-frames:v", "1", "-q:v", "1", fundo]);
    const out = path.join(saida, `${n}.jpg`);
    run("ffmpeg", ["-y", "-v", "error", "-i", fundo, "-i", png, "-filter_complex", "[0:v][1:v]overlay=0:0", "-frames:v", "1", "-q:v", "1", out]);
    prontos.push(out); console.log(`slide ${n} (foto) ✓`); continue;
  }

  // Vídeo: 1º gera o fundo limpo, depois aplica a camada de texto por cima
  const fundo = path.join(camadas, `${n}-fundo.mp4`);
  let entrada, filtro, comAudio = false;
  if (tr) {
    // cada take vira um pedaço 1080x1440 e eles são emendados em corte seco, na ordem
    const ins = [], pedacos = [];
    let todosComSom = true;
    tr.forEach((t, k) => {
      const m = midiaLegivel(path.resolve(pasta, t.midia));
      const d = Number(t.duracao || 1.5);
      if (IMG.test(m)) { ins.push("-loop", "1", "-t", String(d), "-i", m); todosComSom = false; }
      else { if (!probe(m).audio || t.velocidade) todosComSom = false; ins.push("-ss", String(t.inicio || 0), "-t", String(d), "-i", m); }
      pedacos.push(`[${k}:v]${filtroQuadro(t)},fps=${FPS},setpts=PTS-STARTPTS${t.velocidade ? `/${t.velocidade}` : ""},format=yuv420p[v${k}]`);
    });
    comAudio = (s.audio ?? cfg.audio ?? false) && todosComSom;
    if (comAudio) tr.forEach((_, k) => pedacos.push(`[${k}:a]asetpts=PTS-STARTPTS,aresample=48000[a${k}]`));
    const fc = `${pedacos.join(";")};${tr.map((_, k) => `[v${k}]${comAudio ? `[a${k}]` : ""}`).join("")}concat=n=${tr.length}:v=1:a=${comAudio ? 1 : 0}${comAudio ? "[v][a]" : "[v]"}`;
    entrada = [...ins, "-filter_complex", fc, "-map", "[v]", ...(comAudio ? ["-map", "[a]"] : [])];
  } else if (foto) {
    const fr = Math.round(s.duracao * FPS);
    entrada = ["-loop", "1", "-t", String(s.duracao), "-i", midia];
    filtro = `scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase,crop=${W * 2}:${H * 2},zoompan=z='1+0.06*on/${fr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${W}x${H}:fps=${FPS},setsar=1`;
  } else {
    const p = probe(midia);
    const dur = s.duracao || Math.max(0.5, p.dur - ini);
    entrada = ["-ss", String(ini), "-t", String(dur), "-i", midia];
    filtro = `${quadro},fps=${FPS}${s.velocidade ? `,setpts=PTS/${s.velocidade}` : ""}`;
    comAudio = (s.audio ?? cfg.audio ?? false) && p.audio;
  }
  const v = ["-c:v", "libx264", "-preset", "medium", "-crf", "17", "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", String(FPS), "-movflags", "+faststart"];
  const a = comAudio ? ["-c:a", "aac", "-b:a", "160k"] : ["-an"];
  run("ffmpeg", ["-y", "-v", "error", ...entrada, ...(filtro ? ["-vf", filtro] : []), ...v, ...a, fundo]);
  const out = path.join(saida, `${n}.mp4`);
  run("ffmpeg", ["-y", "-v", "error", "-i", fundo, "-i", png, "-filter_complex", "[0:v][1:v]overlay=0:0,format=yuv420p[o]",
    "-map", "[o]", ...(comAudio ? ["-map", "0:a", "-c:a", "copy"] : ["-an"]), ...v, out]);
  prontos.push(out); console.log(`slide ${n} (vídeo${tr ? `, ${tr.length} takes` : ""}) ✓`);
}

// Remove finais de slides que não existem mais (ex.: slide apagado)
if (!previa && !so.length) {
  const validos = new Set(prontos.map((f) => path.basename(f)));
  for (const f of fs.readdirSync(saida)) if (/^\d\d\.(mp4|jpg)$/.test(f) && !validos.has(f)) fs.rmSync(path.join(saida, f));
}

// Folha de contato com todos os slides (para revisar de uma vez)
if (prontos.length > 1 && !so.length) {
  const quadros = prontos.map((f) => {
    if (f.endsWith(".jpg")) return f;
    const j = path.join(tmp, path.basename(f, ".mp4") + ".capa.jpg");
    run("ffmpeg", ["-y", "-v", "error", "-ss", "0.8", "-i", f, "-frames:v", "1", "-q:v", "3", j]);
    return j;
  });
  const cols = Math.min(quadros.length, 4);
  const pos = (k) => {
    const c = k % cols, r = Math.floor(k / cols);
    return `${c ? Array(c).fill("w0").join("+") : 0}_${r ? Array(r).fill("h0").join("+") : 0}`;
  };
  const folha = path.join(saida, previa ? "previa/contato.jpg" : "contato.jpg");
  run("ffmpeg", ["-y", "-v", "error", ...quadros.flatMap((q) => ["-i", q]), "-filter_complex",
    `${quadros.map((_, k) => `[${k}:v]scale=360:480[s${k}]`).join(";")};${quadros.map((_, k) => `[s${k}]`).join("")}xstack=inputs=${quadros.length}:layout=${quadros.map((_, k) => pos(k)).join("|")}:fill=black`,
    "-q:v", "3", folha]);
  console.log(`folha de contato: ${folha}`);
}
console.log(`pronto → ${previa ? path.join(saida, "previa") : saida}`);
