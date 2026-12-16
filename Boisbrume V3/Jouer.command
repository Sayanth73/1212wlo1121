#!/bin/zsh
set -e
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  echo "Installe Node.js 22 ou une version ultérieure, puis relance ce fichier."
  read -k 1
  exit 1
fi
if [[ ! -f node_modules/ws/package.json ]]; then
  npm ci --omit=dev
fi
export PORT="${PORT:-4175}"
protocol=http
if [[ -n "$HTTPS_CERT" ]]; then
  protocol=https
fi
# A previous build can still be listening after a ZIP has been replaced.
# Never interrupt its games or silently send this player back to that build.
version=$(node server.js --fingerprint)
same_game() {
  local headers
  headers=$(curl --max-time 2 --silent --fail --head "$url/health") || return 1
  printf '%s\n' "$headers" | tr -d '\r' | grep -Fixq "X-Boisbrume-Version: $version"
}
for attempt in {1..12}; do
  url="$protocol://localhost:$PORT"
  if ! curl --max-time 1 --silent --output /dev/null "$url/health"; then
    break
  fi
  if same_game; then
    open "$url"
    exit 0
  fi
  if (( attempt == 12 )); then
    echo "Tous les ports essayés sont occupés."
    exit 1
  fi
  echo "Le port $PORT est déjà utilisé par une autre version."
  export PORT=$((PORT+1))
done
echo "Boisbrume • $url"
echo "Laisse cette fenêtre ouverte pendant la partie. Ctrl+C arrête le serveur."
(
  for i in {1..30}; do
    sleep 0.25
    if same_game; then
      open "$url"
      exit 0
    fi
  done
  echo "Ouverture automatique impossible. Ouvre $url dans ton navigateur."
) &
exec node server.js
