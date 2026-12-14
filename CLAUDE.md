# Carrosséis — @chapeudeviagem

Fábrica de carrosséis do Instagram no estilo do perfil @chapeudeviagem (Gramado/Serra Gaúcha):
vídeos curtos reais com caixas de texto estilo TikTok por cima. O fluxo completo está na skill `/carrossel`.

## Regras que não mudam
- **Só mídia real enviada.** Nunca gerar imagem/vídeo fingindo ser o lugar.
- **Texto é sempre camada.** Nunca escrever texto direto na imagem (nem por IA). O texto sai do `carrossel.json`
  → PNG transparente → aplicado por cima. O render guarda `saida/camadas/NN-texto.png` e `NN-fundo.*` separados.
- **IA de imagem só quando precisar**, e nunca para texto simples:
  - gerar algo novo (ex.: um elemento gráfico estilizado complexo): **Codex** (`codex exec`, terminal) ;
  - editar uma foto sem alterar o resto (tirar um objeto, limpar, ajustar): **Antigravity / Nano Banana** (`agy -p "..."`).
  - O resultado volta como camada/arquivo separado em `brutos/` (sufixo `-ia`), nunca sobrescreve o original. Avise quando usar.
- Visual e voz: `estilo/guia.md`. Formato do JSON: `ferramentas/FORMATO.md`.

## Como trabalhar com quem usa
- Quem usa não é programador: fale simples, em português, sem jargão; faça você mesmo em vez de mandar a pessoa rodar comandos.
- **Despejar tudo e montar:** a pessoa joga dezenas de takes soltos e espera o carrossel pronto. Analise, classifique por assunto,
  junte takes do mesmo assunto num slide (`trechos`), renderize e entregue, sem parar para aprovar roteiro.
  Só pergunte o que não dá para ver nos arquivos: nome do lugar, endereço, preço, se é parceria (cupom).
- Estilos de texto: branco no preto, preto no branco, ou fundo pastel com texto no tom escuro da mesma cor.
- A revisão é pelo editor (celular ou computador). Antes de passar o link, confira se ele está no ar (`./iniciar.sh`).
- Para testar o editor, use Chrome headless via CDP (a extensão do Chrome bloqueia localhost).

## Instalar (quando pedirem "instale", "instala", "configura" num Mac novo)
1. Se ainda não estiver dentro do repositório, clone-o na pasta atual (`git clone <link>` e entre na pasta).
2. Rode `./instalar.sh` (demora: baixa ~1,6 GB do modelo de transcrição na 1ª vez). Se ele disser que falta o Homebrew,
   explique que é preciso colar um comando no Terminal (pede a senha do Mac) e mostre o comando que ele imprimiu; depois rode de novo.
3. ngrok sem conta é opcional (só serve para abrir fora da Wi-Fi de casa); avise, não trave nisso.
4. Rode `./iniciar.sh` e entregue um tutorial curto, nesta ordem:
   - o link do editor (`http://localhost:4310` no próprio Mac) e a senha;
   - como mandar vídeos: pelo editor (aba Arquivos) ou arrastando para o chat / dizendo a pasta;
   - o que pedir no chat: "monta o carrossel da pasta X", "troca o texto do slide 3", "deixa o slide 2 mais curto", "abre o editor";
   - no editor: tocar no texto para editar, arrastar para mover, "＋ Adicionar texto", ⌘Z desfaz, Exportar baixa os vídeos.
5. Codex e Antigravity (IA de imagem) são opcionais; só mencione se a pessoa pedir edição de imagem.

## Peças
| caminho | o que é |
|---|---|
| `ferramentas/modelo.mjs` | visual dos slides (HTML/CSS). Usado pelo render **e** pelo app — mexeu aqui, muda nos dois |
| `ferramentas/render.mjs` | `node ferramentas/render.mjs carrosseis/<pasta> [--previa] [--so N]` |
| `ferramentas/analisar.mjs` | "assiste" os brutos: folhas de quadros com tempo, cortes de cena e transcrição (whisper) em `brutos/_analise/` |
| `.claude/skills/watch/` | skill "watch" ([bradautomates/claude-video](https://github.com/bradautomates/claude-video) v0.3.2, revisada e fixada nesta versão). Motor local; config em `~/.config/watch/.env` |
| `app/` | editor mobile (mini Canva): upload, editar texto/cor/posição/trecho, render, baixar/compartilhar |
| `iniciar.sh` | liga o app + link do ngrok pro celular (`./iniciar.sh parar` desliga). Senha em `app/.senha` |
| `carrosseis/<AAAA-MM-DD-nome>/` | `brutos/`, `carrossel.json`, `legenda.md`, `saida/` |

Brutos, saída e histórico ficam fora do git (pesados). O app guarda as 60 últimas versões do JSON em `.historico/`.
