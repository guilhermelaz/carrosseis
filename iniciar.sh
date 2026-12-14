#!/bin/zsh
# Liga o editor de carrosséis e o link remoto (ngrok) para abrir no celular.
#   ./iniciar.sh          liga tudo e mostra o link + senha
#   ./iniciar.sh parar    desliga
cd "$(dirname "$0")"
LOGS=/tmp/carrosseis-larissa; mkdir -p $LOGS
PORTA=${PORTA:-4310}

if [[ "$1" == "parar" ]]; then
  pkill -f "app/server.mjs" && echo "servidor parado"
  pkill -f "ngrok http $PORTA" && echo "ngrok parado"
  exit 0
fi

if ! curl -s -o /dev/null "http://localhost:$PORTA/manifest.webmanifest"; then
  nohup node app/server.mjs > $LOGS/server.log 2>&1 &
  sleep 1.5
fi
if ! pgrep -f "ngrok http $PORTA" > /dev/null; then
  nohup ngrok http $PORTA --log=stdout > $LOGS/ngrok.log 2>&1 &
  sleep 3
fi
URL=$(curl -s localhost:4040/api/tunnels | python3 -c "import json,sys;t=json.load(sys.stdin)['tunnels'];print(next((x['public_url'] for x in t if x['public_url'].startswith('https')),''))" 2>/dev/null)
echo ""
echo "  Editor no Mac:     http://localhost:$PORTA"
echo "  Na mesma Wi-Fi:    http://$(ipconfig getifaddr en0 2>/dev/null):$PORTA"
echo "  Celular (remoto):  ${URL:-(ngrok não subiu — veja $LOGS/ngrok.log)}"
echo "  Senha:             $(cat app/.senha 2>/dev/null)"
echo ""
