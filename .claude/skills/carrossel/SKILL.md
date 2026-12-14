---
name: carrossel
description: Monta um carrossel do Instagram no estilo @chapeudeviagem a partir dos vídeos e fotos enviados (pelo app ou pelo chat) — assiste os brutos, escolhe os melhores trechos, escreve os textos na voz do perfil, renderiza em camadas e deixa pronto para revisar no app do celular. Use em /carrossel, "monta o carrossel", "mandei os vídeos", "faz o carrossel da <lugar>", ou para aplicar recados de revisão (notas) deixados no app.
---

# /carrossel

Leia antes: `CLAUDE.md` (regras), `estilo/guia.md` (visual + voz), `ferramentas/FORMATO.md` (JSON).
Olhe 2–3 imagens de `estilo/referencias/` na primeira vez da sessão para calibrar o olho.

## 0. Onde está
- Arquivos mandados **pelo app** já estão em `carrosseis/<pasta>/brutos/` (a pasta mais recente em `ls -t carrosseis`).
- Arquivos mandados **pelo chat**: crie `carrosseis/<AAAA-MM-DD-nome>/brutos/` e copie para lá (nomes sem espaço/acento),
  com um `carrossel.json` mínimo (`{"titulo": "...", "status": "rascunho", "cupom": "CHAPEUDEVIAGEM", "audio": false, "slides": []}`).
- Garanta que o app está no ar: `./iniciar.sh` (mostra o link do celular e a senha).

## 1. Entender o material
1. Pergunte só o que não dá pra ver nos arquivos e muda o texto: nome do lugar, se é parceiro (cupom), preço/promoções, endereço/horário. Se o usuário já disse, não pergunte.
2. **Visão geral + fala:** `node ferramentas/analisar.mjs carrosseis/<pasta>` → leia `brutos/_analise/inventario.md`, olhe cada `.folha.jpg`
   (quadros com o tempo) e leia `.fala.txt` (whisper large-v3-turbo local, em português). Fala da Larissa no vídeo é ouro para o texto (preço, dica, reação).
3. **Assistir de verdade os candidatos:** use a skill `/watch` (já configurada: motor local, nada sai do Mac, sem transcrição própria — a fala vem do passo 2):
   `python3 .claude/skills/watch/scripts/watch.py "carrosseis/<pasta>/brutos/X.mov" --question "<o que procuro>" --out-dir /tmp/carrossel-watch`
   e leia **todos** os quadros que ele listar (escolhe por troca de cena, tira repetidos). Para um trecho: `--start 0:08 --end 0:15`;
   para quadros exatos: `--timestamps 0:09,0:11.5`; vídeo longo: foque por trecho em vez de subir o limite. Apague o `Work dir` no fim.
   Use em todo vídeo com mais de ~10 s ou com muita ação; nos curtos a folha do passo 2 basta.

4. **Muitos arquivos de uma vez (o normal):** o usuário despeja tudo e espera que você organize. Depois do passo 2,
   **classifique cada take por assunto** (ex.: fachada/ambiente, acompanhamentos, carnes, momento especial, sobremesa, pessoas/reação)
   numa tabela `assunto → arquivos + melhor trecho`, descarte os ruins (tremidos, escuros, repetidos, sem ação) e use o que ele contou
   ("pega quando ele dá na boca de cada um") para achar o trecho exato — `/watch --start/--end` no vídeo longo.

## 2. Roteiro (mostrar antes de renderizar)
Monte a sequência seguindo o roteiro do guia (capa → apresenta → descobertas → cupom → CTA), 6–8 slides.
Para cada slide escolha **o melhor take**: imagem estável, nítida, com ação/reação, sem gente cortada, e que funcione no recorte 3:4
(vídeo deitado perde as laterais — confira o enquadramento). 3–6 s por slide; comece o trecho já no movimento bom.
**Vários takes do mesmo assunto viram UM slide** com `trechos` (ver FORMATO.md): 2–4 cortes de ~1–2 s cada, em corte seco,
ex.: 3 takes de acompanhamentos = 1 slide "acompanhamentos"; vários espetos = 1 slide "não para de passar carne". Varie o plano
(geral → detalhe), mantenha o movimento contínuo entre cortes e comece cada corte já na ação.
Apresente uma tabela curta: slide · arquivo + trecho · texto de cima · texto de baixo. Ajuste com o usuário se ele quiser; se ele pediu para seguir direto, siga.

## 3. Montar e renderizar
1. Escreva `carrossel.json` (estilos: branco/preto/pastel; tamanhos automáticos salvo motivo; `seta: true` nos slides com isca).
2. `node ferramentas/render.mjs carrosseis/<pasta> --previa` → **olhe `saida/previa/contato.jpg`** e cada prévia:
   texto cobrindo rosto/produto? Corte ruim? Texto estourando ou grande demais? Contraste ruim? Corrija (foco, zoom, topoY/baseY, tamanho) e repita.
3. Escreva `legenda.md` (modelo no guia; o que não foi informado fica `[confirmar]`).
4. Render final: `node ferramentas/render.mjs carrosseis/<pasta>` (ou deixe o usuário apertar "Gerar slides finais" no app).
5. Marque `"status": "pronto pra revisar"` e passe o link do app + o que vale revisar.

## 4. Revisão
- O usuário edita direto no app (texto, cor, tamanho, posição, trecho, ordem). As edições já vão para o `carrossel.json`.
- Recados ficam em `slides[i].nota`. Quando pedirem "aplica as notas": leia todas, aplique, **remova a nota** do slide atendido, renderize a prévia, confira e conte o que mudou.
- Antes de reescrever um JSON que o app pode ter mudado, **releia o arquivo** (o app salva sozinho).

## IA de imagem (só se precisar)
- Editar uma foto sem mexer no resto → Antigravity (Nano Banana): `agy -p "Edite <arquivo>: <pedido>. Não altere mais nada. Salve em <arquivo>-ia.jpg" --add-dir <pasta>`.
- Gerar um elemento gráfico novo e estilizado → Codex: `codex exec "..."`.
- Nunca para texto simples, nunca para inventar o lugar. Resultado em arquivo separado; avise o usuário.
