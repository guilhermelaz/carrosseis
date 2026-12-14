# Guia de estilo — carrosséis @chapeudeviagem

Referências reais em `estilo/referencias/` (pizza-* = Heróis da Pizza, lindt-* = Lindt). Olhe antes de montar.
`outro-estilo-post-roteiro.jpg` é um post desenhado (outro formato) — **não** é o padrão dos carrosséis.

## Formato
- Carrossel de **vídeos curtos** (3–6 s cada; foto quando não tiver vídeo bom), 1080×1440 (3:4), 6–8 slides.
- Mudo por padrão: a música entra no próprio Instagram na hora de postar.
- Mídia **sempre real**, do que foi enviado. Nada de imagem gerada fingindo ser o lugar.

## Texto (visual)
- Fonte bold estilo TikTok (TikTok Sans 800), caixas com canto arredondado que abraçam cada linha.
- Combinações: **preto no branco**, **branco no preto**, ou **fundo pastel + texto no tom escuro da mesma cor** (verde, rosa, azul, amarelo, lilás, laranja). Destaque de preço = verde pastel.
- Estrutura de cada slide:
  - **Em cima:** título (caixa branca, grande) + complemento logo abaixo, encostado (caixa preta, menor). Texto longo vira parágrafo menor.
  - **Embaixo:** a "isca" pro próximo slide (caixa branca ou preta) + seta branca ➜ quando cabe.
- Deixe livre: canto superior direito (contador "1/8" do Instagram) e cantos de baixo (ícones de marcar pessoas e som). O app tem o botão "Zona do Instagram".
- Texto nunca vai "queimado" por IA na imagem: é sempre camada (PNG transparente) por cima, editável no `carrossel.json`.

## Roteiro dos slides
1. **Capa / gancho:** o que é + onde. Pergunta ou curiosidade. "Pizza com Neve?😍 / Em Gramado!", "CHOCOLATE QUENTE / no centro de Gramado!" + preço em destaque se for barato.
2. **Apresenta o lugar** ("Esse é o HERÓIS DA PIZZA" / "Essa é a loja nova da Lindt em Gramado!") + 1 frase do diferencial.
3–5. **Uma descoberta por slide** (comidas, sabores, brindes, show, provinha…), cada uma com a isca pro próximo embaixo.
6. **Cupom** (se for parceiro): `"tipo": "cupom"`.
7. **Chamada final:** `"tipo": "cta"` — COMENTE: QUERO + "E entre no grupo do whatsapp!".

## Voz
- Conversa de amiga contando a dica, animada e direta. Português do dia a dia.
- Vogais esticadas e exagero carinhoso: "muuuitas", "suuper fofinhas", "todooos", "Rapaz, você recebe até comida na boca!😂".
- Iscas no rodapé que puxam o próximo slide: "As crianças adoram! Veja", "Será que o ambiente é animado mesmo?🤔 Veja", "Mas ainda tem as pizza😮👉", "Segue essa dica!😍 —>", "Ganha ursinho! Veja como", "E os pockets shows, é legal?🤔 / Veja você mesmo!😊👉".
- Emojis no fim da frase, 1 por caixa no máximo: 😍 😮 😂 🤔 😊 🥳 👉.
- Informação concreta sempre que tiver: preço, o que vem incluso, regra da promoção ("Compras a partir de R$ 499,00 você ganha…", "enquanto durarem os estoques, verifique com o atendente antes!").
- Frases curtas. Título ≤ ~20 caracteres; complemento ≤ ~25; parágrafo ≤ ~140.

## Legenda (legenda.md)
```
<gancho curto com emoji> 
<2–4 linhas com o que tem de bom, preço, dica>

📍 Endereço: …
🕐 Horário: …
💰 Preço: …
🎟️ Use o cupom CHAPEUDEVIAGEM (se tiver parceria)

Comente QUERO e entre no grupo do WhatsApp com dicas e ofertas de Gramado todo dia!
```
Primeiro comentário fixado: "Comente QUERO e entre no grupo…" ou "Use o cupom CHAPEUDEVIAGEM pra ganhar desconto!".
Endereço/horário/preço: só o que foi informado ou confirmado. Não invente — marque `[confirmar]`.
