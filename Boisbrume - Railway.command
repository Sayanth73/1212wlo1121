#!/bin/zsh
set -e
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v railway >/dev/null || ! command -v node >/dev/null; then
  echo "Ce lanceur demande Node.js 22 ou supérieur et la commande railway."
  exit 1
fi
if ! railway whoami --json >/dev/null 2>&1; then
  echo "Valide la connexion Railway dans ton navigateur, puis reviens ici."
  railway login
fi
exec node scripts/railway.js
