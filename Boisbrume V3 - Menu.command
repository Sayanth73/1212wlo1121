#!/bin/zsh
set -e
cd "${0:A:h}"
# Le menu local peut tourner à côté d'un salon hébergé sur le réseau.
export HOST=127.0.0.1 PORT=4185
unset PUBLIC_ORIGIN HOST_SECRET HTTPS_CERT HTTPS_KEY
echo "Boisbrume V3 • Menu local"
echo "Pour inviter des amis, ouvre Jouer.command sur le même réseau ou Jouer par Internet.command à distance."
exec /bin/zsh ./Jouer.command
