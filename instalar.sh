#!/bin/zsh
# Instala tudo que o editor de carrosséis precisa num Mac (Apple Silicon ou Intel).
# Pode rodar quantas vezes quiser: o que já está instalado é pulado.
#   ./instalar.sh
set -e
cd "$(dirname "$0")"
ok()   { print -P "  %F{green}✓%f $1"; }
info() { print -P "\n%F{cyan}▸ $1%f"; }
falta=()

info "Homebrew"
if ! command -v brew >/dev/null; then
  [[ -x /opt/homebrew/bin/brew ]] && eval "$(/opt/homebrew/bin/brew shellenv)"
  [[ -x /usr/local/bin/brew ]] && eval "$(/usr/local/bin/brew shellenv)"
fi
if ! command -v brew >/dev/null; then
  echo "  Homebrew não está instalado. Rode no Terminal (pede a senha do Mac):"
  echo '  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"'
  echo "  e depois rode ./instalar.sh de novo."
  exit 2
fi
ok "brew $(brew --version | head -1 | cut -d' ' -f2)"

info "Programas (node, ffmpeg, whisper, python, ngrok)"
for f in node ffmpeg whisper-cpp python3 yt-dlp; do
  cmd=$f; [[ $f == whisper-cpp ]] && cmd=whisper-cli
  if command -v $cmd >/dev/null; then ok "$f"; else brew install ${f/python3/python} && ok "$f instalado"; fi
done
if command -v ngrok >/dev/null; then ok "ngrok"; else brew install ngrok && ok "ngrok instalado"; fi

info "Google Chrome (desenha os textos)"
if [[ -d "/Applications/Google Chrome.app" ]]; then ok "Chrome"; else brew install --cask google-chrome && ok "Chrome instalado"; fi

info "Modelo de transcrição (whisper large-v3-turbo, ~1,6 GB — só na 1ª vez)"
MOD=~/.cache/whisper/ggml-large-v3-turbo.bin
mkdir -p ~/.cache/whisper
if [[ -s $MOD && $(stat -f%z $MOD) -gt 1500000000 ]]; then ok "modelo já baixado"; else
  curl -L --fail -o $MOD.part https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo.bin && mv $MOD.part $MOD && ok "modelo baixado"
fi

info "Skill /watch (motor local, nada sai do Mac)"
mkdir -p ~/.config/watch
if [[ ! -f ~/.config/watch/.env ]]; then
  cat > ~/.config/watch/.env <<'EOF'
WATCH_ENGINE="local"
WATCH_DETAIL="balanced"
WATCH_WHISPER_BACKEND="none"
SETUP_COMPLETE="true"
EOF
  chmod 600 ~/.config/watch/.env
fi
ok "configurada"

info "Pastas e senha do editor"
mkdir -p carrosseis
chmod +x iniciar.sh
if [[ ! -s app/.senha ]]; then openssl rand -hex 4 > app/.senha; fi
ok "senha do editor: $(cat app/.senha)  (fica em app/.senha)"

info "ngrok (link para abrir o editor fora de casa) — opcional"
if ngrok config check >/dev/null 2>&1 && grep -q authtoken "$(ngrok config check 2>/dev/null | grep -o '/.*yml')" 2>/dev/null; then ok "ngrok com conta configurada"
else falta+=("ngrok sem conta: crie uma grátis em https://dashboard.ngrok.com/signup e rode 'ngrok config add-authtoken <token>' (só precisa para abrir fora da Wi-Fi de casa)"); fi

info "Teste rápido (monta 1 slide de teste numa pasta temporária)"
T=$(mktemp -d /tmp/carrossel-teste.XXXX); mkdir -p $T/brutos
ffmpeg -v error -f lavfi -i testsrc2=s=1080x1440:d=2 -pix_fmt yuv420p $T/brutos/teste.mp4
echo '{"titulo":"teste","audio":false,"slides":[{"midia":"brutos/teste.mp4","inicio":0,"duracao":2,"topo":[{"texto":"Teste da instalação","estilo":"branco"}]}]}' > $T/carrossel.json
if node ferramentas/render.mjs $T >/tmp/carrossel-teste.log 2>&1 && ls $T/saida/*.mp4 >/dev/null 2>&1; then ok "render funcionando"; rm -rf $T
else falta+=("o teste de render falhou — veja /tmp/carrossel-teste.log e a pasta $T"); fi

print -P "\n%F{green}Pronto!%f Para abrir o editor: ./iniciar.sh"
for x in $falta; do print -P "%F{yellow}  ! $x%f"; done
exit 0
