# Carrosséis 🎠

Monta carrosséis do Instagram (vídeos curtos com caixas de texto por cima) a partir dos vídeos que você gravou.
Você conversa com o Claude e ajusta tudo num editor que abre no navegador, até pelo celular.

## Como instalar (2 minutos de você, o resto é sozinho)

1. Abra o **Claude Code** e crie um **projeto novo** (uma pasta vazia, por exemplo `Carrosséis`).
2. Cole isto no chat e mande:

   ```
   Instale este projeto: https://github.com/guilhermelaz/carrosseis
   ```

3. Pronto. O Claude baixa e instala tudo e, no fim, te mostra o link do editor, a senha e como usar.

> Se ele pedir para colar um comando no Terminal (é o Homebrew, só na primeira vez), cole, aperte Enter e digite a senha do Mac.
> A primeira instalação demora uns minutos porque baixa o modelo que entende as falas dos vídeos (~1,6 GB).

> **Para o Claude:** clone o repositório, entre na pasta e siga a seção "Instalar" do `CLAUDE.md` até o fim (rodar `./instalar.sh`, ligar o editor com `./iniciar.sh` e dar o tutorial).

## Depois de instalado, é só pedir no chat

- "Abre o editor" — liga o editor e te passa o link
- "Monta o carrossel com os vídeos da pasta Downloads/Restaurante X"
- "Troca o texto do slide 3 para …" · "Deixa o slide 2 mais curto" · "Junta esses 3 takes num slide só"

## No editor

- Toque no texto para editar · arraste para mudar de lugar · **＋ Adicionar texto** cria uma caixa nova
- **⌘Z** desfaz, **⇧⌘Z** refaz (ou os botões ↶ ↷)
- **Exportar** baixa os vídeos prontos para postar

Para abrir no celular na mesma Wi-Fi, use o endereço "Na mesma Wi-Fi" que aparece quando o editor liga.
