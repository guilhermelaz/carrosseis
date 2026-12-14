# Formato do `carrossel.json`

Um arquivo por carrossel, em `carrosseis/<AAAA-MM-DD-nome>/carrossel.json`. É a fonte da verdade:
o app edita ele, o renderizador lê ele. Caminhos de mídia são relativos à pasta do carrossel.

```jsonc
{
  "titulo": "Pizzaria Heróis da Pizza",
  "status": "rascunho",            // rascunho | pronto pra revisar | aprovado | postado
  "cupom": "CHAPEUDEVIAGEM",
  "audio": false,                  // som original dos vídeos (padrão: mudo; a música entra no Instagram)
  "slides": [
    {
      "midia": "brutos/IMG_1234.MOV",
      "inicio": 2.4, "duracao": 4.5,     // trecho do vídeo (s). Foto: sem duracao = JPG; com duracao = vídeo com zoom lento
      "foco": [0.5, 0.4],                 // enquadramento no corte 3:4 (0..1 em x, y)
      "zoom": 1.1,                        // 1 = só preencher o quadro
      "velocidade": 1,                    // opcional, 2 = 2x mais rápido
      "audio": false,                     // opcional, sobrescreve o padrão
      "topoY": 92, "baseY": 34,           // opcional, posição dos grupos (px num quadro 1080x1440)
      "seta": true,                       // seta branca "arrasta pro lado"
      "topo": [                           // caixas empilhadas em cima, na ordem
        { "texto": "Pizza com Neve?😍", "estilo": "branco" },
        { "texto": "Em Gramado!", "estilo": "preto" }
      ],
      "base": [ { "texto": "As crianças adoram! Veja" } ],
      "nota": "recado da revisão para o Claude (o app grava aqui)"
    },
    {                                     // VÁRIOS TAKES NUM SLIDE: "trechos" substitui midia/inicio/duracao
      "midia": "brutos/IMG_1250.MOV",     // (espelho do 1º take, só pra miniatura)
      "trechos": [                        // emendados em corte seco, nessa ordem
        { "midia": "brutos/IMG_1250.MOV", "inicio": 1.2, "duracao": 1.5 },
        { "midia": "brutos/IMG_1251.MOV", "inicio": 0.4, "duracao": 1.2, "foco": [0.5, 0.3], "zoom": 1.2 },
        { "midia": "brutos/IMG_1252.JPG", "duracao": 1 }        // foto também pode (fica parada)
      ],                                  // foco/zoom/velocidade do take > os do slide
      "topo": [ { "texto": "Não para de passar carne!😂" } ]
    },
    { "tipo": "cupom", "midia": "brutos/IMG_1240.MOV", "inicio": 0, "duracao": 4 },
    { "tipo": "cta", "midia": "brutos/IMG_1241.MOV", "duracao": 4,
      "comente": "COMENTE:", "palavra": "QUERO", "chamada": "E entre no grupo do whatsapp!", "whatsapp": true }
  ]
}
```

## Bloco de texto

| campo | valores |
|---|---|
| `texto` | `\n` quebra linha. Emojis funcionam (Apple Color Emoji). |
| `estilo` | `branco` (preto no branco), `preto` (branco no preto), `verde`, `rosa`, `azul`, `amarelo`, `lilas`, `laranja` (fundo pastel + texto escuro da mesma cor), `texto` (sem caixa, branco com sombra) |
| `fundo`, `cor` | hex livre, sobrescreve o estilo |
| `tamanho` | `gg` 120 · `g` 88 · `m` 64 · `p` 48 · `pp` 40, ou número em px. Sem tamanho = automático pelo comprimento |
| `alinhar` | `centro` (padrão), `esquerda`, `direita` |
| `deslocar` | px para o lado (o app grava quando você arrasta) |
| `y` | caixa **solta**: topo da caixa em px (0–1440), fora da pilha do grupo. O app grava quando você arrasta a caixa; sem `y` ela fica empilhada no topo/base |

Padrões quando o estilo é omitido: 1º bloco do topo `branco`, os seguintes `preto`; base `branco`.

## Presets
- `"tipo": "cupom"` → "Use o cupom:" / CHAPEUDEVIAGEM / "no site oficial!🥳" + "Receba dicas e ofertas diariamente !" com seta. Vira blocos comuns quando aberto no app.
- `"tipo": "cta"` → caixinha "COMENTE:", palavra gigante (o último O vira o logo do WhatsApp) e frase embaixo.
