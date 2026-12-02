#!/usr/bin/env bash
# Cours « Introduction et sécurité de la blockchain » — installation de Hyperledger Fabric pour les labs.
# À lancer UNE FOIS, dans le dossier de travail du cours (par exemple ~/cours-blockchain), sous Linux,
# macOS ou WSL2 (Ubuntu). Prérequis : Docker en marche, git, curl, jq.
#
#   mkdir -p ~/cours-blockchain && cd ~/cours-blockchain
#   bash /chemin/vers/installer-fabric.sh
#
# Résultat : ~/cours-blockchain/fabric-samples (exemples, binaires dans bin/, configuration dans config/)
# et les images Docker de Fabric 3.1.5, de Fabric CA 1.5.22, de l'environnement Node du chaincode et de CouchDB.
set -euo pipefail
VERSION_FABRIC="${VERSION_FABRIC:-3.1.5}"
VERSION_CA="${VERSION_CA:-1.5.22}"

echo "== Vérification des prérequis"
for outil in docker git curl jq; do
  command -v "$outil" >/dev/null || { echo "ERREUR : $outil est absent. Installez-le puis relancez."; exit 1; }
done
docker info >/dev/null 2>&1 || { echo "ERREUR : Docker ne répond pas (démarré ? utilisateur dans le groupe docker ?)"; exit 1; }

echo "== Téléchargement du script officiel install-fabric.sh"
curl -sSLO https://raw.githubusercontent.com/hyperledger/fabric/main/scripts/install-fabric.sh
chmod +x install-fabric.sh

echo "== Fabric $VERSION_FABRIC, Fabric CA $VERSION_CA : exemples, binaires, images"
./install-fabric.sh --fabric-version "$VERSION_FABRIC" --ca-version "$VERSION_CA" docker samples binary

echo "== Images complémentaires (chaincode Node.js/TypeScript, CouchDB, busybox)"
docker pull hyperledger/fabric-nodeenv:2.5
docker pull couchdb:3.4.2
docker pull busybox:latest              # utilisé par « network.sh down » pour nettoyer les fichiers

echo "== Vérification"
./fabric-samples/bin/peer version | head -3
docker images --format '{{.Repository}}:{{.Tag}}' | grep -E "hyperledger|couchdb" | sort
echo
echo "Terminé. Lancez maintenant le script de vérification : bash verifier-env.sh ia   (ou sr)"
