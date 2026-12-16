#!/bin/zsh
set -e
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  echo "Installe Node.js 22 ou ultérieur, puis relance ce fichier."
  read -k 1
  exit 1
fi
if [[ ! -f node_modules/ws/package.json ]]; then npm ci --omit=dev; fi
echo "Un lien temporaire sera créé via Cloudflare. Le vocal passe par le serveur de ton Mac."
echo "Garde cette fenêtre ouverte pendant la partie. Ctrl+C ferme l’accès."
exec node scripts/internet.js
