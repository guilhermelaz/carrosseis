#!/usr/bin/env node
// "Assiste" os brutos de um carrossel para o Claude poder escolher takes:
//   node ferramentas/analisar.mjs carrosseis/<pasta> [--sem-fala]
//
// Para cada arquivo em brutos/ gera em brutos/_analise/:
//   <nome>.folha.jpg   folha de quadros com o tempo (s) escrito em cada quadro
//   <nome>.cenas.txt   tempos de troca de cena (cortes/movimentos bruscos)
//   <nome>.fala.txt    transcrição com tempos (whisper large-v3-turbo), se tiver áudio
// e um resumo geral em brutos/_analise/inventario.md

import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import os from "node:os";

// assíncrono: analisa vários arquivos ao mesmo tempo (PARALELO=n para mudar; padrão 4)
const run = (c, a) => new Promise((ok, erro) => execFile(c, a, { maxBuffer: 1 << 26 }, (e, so, se) => (e ? erro(Object.assign(e, { stderr: se })) : ok(String(so)))));
const PARALELO = Number(process.env.PARALELO) || Math.min(4, os.cpus().length);
const pasta = path.resolve(process.argv[2] || ".");
const semFala = process.argv.includes("--sem-fala");
const brutos = path.join(pasta, "brutos");
const out = path.join(brutos, "_analise");
fs.mkdirSync(out, { recursive: true });
const MODELO = path.join(process.env.HOME, ".cache/whisper/ggml-large-v3-turbo.bin");
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const VID = /\.(mp4|mov|m4v|webm|mkv)$/i, IMG = /\.(jpe?g|png|heic|heif|webp)$/i;

const linhas = ["# Inventário dos brutos", "", "| arquivo | tipo | duração | resolução | áudio | notas |", "|---|---|---|---|---|---|"];
const linhaDe = {};
async function analisar(f) {
  const arq = path.join(brutos, f);
  if (!fs.statSync(arq).isFile() || f.startsWith(".")) return;
  const base = path.join(out, f);
  if (IMG.test(f)) {
    let src = arq;
    if (/\.hei[cf]$/i.test(f)) { src = base + ".jpg"; await run("sips", ["-s", "format", "jpeg", arq, "--out", src]); }
    await run("ffmpeg", ["-y", "-v", "error", "-i", src, "-vf", "scale=540:-2", "-frames:v", "1", base + ".mini.jpg"]);
    const j = JSON.parse(await run("ffprobe", ["-v", "error", "-print_format", "json", "-show_streams", src]));
    const v = j.streams[0];
    linhaDe[f] = (`| ${f} | foto | — | ${v.width}x${v.height} | — | ver ${f}.mini.jpg |`);
    console.log(`foto ${f} ✓`); return;
  }
  if (!VID.test(f)) return;
  const j = JSON.parse(await run("ffprobe", ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", arq]));
  const v = j.streams.find((s) => s.codec_type === "video");
  const temAudio = j.streams.some((s) => s.codec_type === "audio");
  const dur = Number(j.format.duration);
  const rot = Math.abs(Number(v.side_data_list?.find((d) => d.rotation !== undefined)?.rotation || v.tags?.rotate || 0));
  const [vw, vh] = rot === 90 || rot === 270 ? [v.height, v.width] : [v.width, v.height];

  // Folha de quadros: ~1 quadro a cada (dur/23) s, no máx. 24, com o tempo escrito
  const n = Math.min(24, Math.max(4, Math.round(dur / 0.75)));
  const passo = dur / n;
  const quadros = [];
  // 1 passada só (decodifica com o hardware do Mac) em vez de 1 busca por quadro — 4K fica ~10x mais rápido
  const pref = path.join(out, `.q-${f}-`);
  await run("ffmpeg", ["-y", "-v", "error", "-hwaccel", "videotoolbox", "-i", arq, "-vf", `fps=${(1 / passo).toFixed(4)}:start_time=${(passo / 2).toFixed(3)},scale=270:-2`, "-frames:v", String(n), "-q:v", "4", pref + "%02d.jpg"]);
  for (let k = 0; k < n; k++) { const q = `${pref}${String(k + 1).padStart(2, "0")}.jpg`; if (fs.existsSync(q)) quadros.push({ q, t: (k + 0.5) * passo }); }
  // folha montada em HTML + Chrome (o ffmpeg daqui não tem drawtext)
  const cols = 6, qh = Math.round(270 * vh / vw), linhasF = Math.ceil(n / cols);
  const html = path.join(out, `.folha-${f}.html`);
  fs.writeFileSync(html, `<!doctype html><body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(${cols},270px);gap:4px;padding:4px;font:bold 22px sans-serif">${quadros.map(({ q, t }) =>
    `<div style="position:relative;height:${qh}px"><img src="${path.basename(q)}" style="width:270px;height:${qh}px;object-fit:cover;display:block"><span style="position:absolute;left:6px;top:6px;background:rgba(0,0,0,.75);color:#fff;padding:2px 8px;border-radius:6px">${t.toFixed(1)}s</span></div>`).join("")}</body>`);
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), "analisar-chrome-")); // 1 perfil por Chrome (rodam em paralelo)
  await run(CHROME, ["--headless=new", `--user-data-dir=${perfil}`, "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", `--window-size=${cols * 274 + 4},${linhasF * (qh + 4) + 4}`,
    "--allow-file-access-from-files", "--virtual-time-budget=2000", `--screenshot=${base}.folha.png`, "file://" + html]);
  await run("ffmpeg", ["-y", "-v", "error", "-i", base + ".folha.png", "-q:v", "4", base + ".folha.jpg"]);
  fs.rmSync(perfil, { recursive: true, force: true });
  [base + ".folha.png", html, ...quadros.map((x) => x.q)].forEach((f) => fs.rmSync(f, { force: true }));

  // Trocas de cena
  let cenas = "";
  try {
    cenas = await new Promise((ok) => execFile("ffmpeg", ["-v", "info", "-hwaccel", "videotoolbox", "-i", arq, "-vf", "scale=320:-2,select='gt(scene,0.3)',showinfo", "-an", "-f", "null", "-"], { maxBuffer: 1 << 26 }, (e, so, se) => ok(String(se))));
  } catch (e) { cenas = e.stderr?.toString() || ""; }
  const ts = [...String(cenas).matchAll(/pts_time:([\d.]+)/g)].map((m) => Number(m[1]).toFixed(2));
  fs.writeFileSync(base + ".cenas.txt", ts.length ? ts.join("\n") + "\n" : "sem trocas bruscas\n");

  // Fala
  let nota = "";
  if (temAudio && !semFala && fs.existsSync(MODELO)) {
    const wav = path.join(out, `.audio-${f}.wav`);
    await run("ffmpeg", ["-y", "-v", "error", "-i", arq, "-ac", "1", "-ar", "16000", wav]);
    try {
      const txt = await run("whisper-cli", ["-m", MODELO, "-l", "pt", "-f", wav, "-np"]);
      const limpo = txt.split("\n").filter((l) => l.trim().startsWith("[")).join("\n").trim();
      fs.writeFileSync(base + ".fala.txt", limpo ? limpo + "\n" : "(sem fala)\n");
      nota = limpo ? "tem fala — ver .fala.txt" : "sem fala";
    } catch { nota = "falha na transcrição"; }
    fs.rmSync(wav, { force: true });
  }
  linhaDe[f] = (`| ${f} | vídeo | ${dur.toFixed(1)}s | ${vw}x${vh} | ${temAudio ? "sim" : "não"} | ${[nota, ts.length ? `${ts.length} cortes` : ""].filter(Boolean).join("; ")} |`);
  console.log(`vídeo ${f} ✓`);
}
const fila = fs.readdirSync(brutos).sort();
const todos = [...fila];
await Promise.all(Array.from({ length: PARALELO }, async () => {
  while (fila.length) { const f = fila.shift(); try { await analisar(f); } catch (e) { console.error(`${f}: falhou (${String(e.stderr || e.message).slice(0, 200)})`); } }
}));
for (const f of todos) if (linhaDe[f]) linhas.push(linhaDe[f]);
fs.writeFileSync(path.join(out, "inventario.md"), linhas.join("\n") + "\n");
console.log(`análise → ${out}`);
