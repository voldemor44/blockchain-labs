#!/usr/bin/env bash
# Variables de la ligne de commande « peer » pour agir au nom d'une organisation du réseau de test.
# Usage :  source env-org1.sh      (ou env-org2.sh)
# À sourcer, pas à exécuter : « source » garde les variables dans le terminal courant.

_ici="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Le dossier fabric-samples est à côté du dossier du lab ; FABRIC_SAMPLES permet de le déplacer.
FABRIC_SAMPLES="${FABRIC_SAMPLES:-$(cd "$_ici/../fabric-samples" 2>/dev/null && pwd)}"
if [ -z "$FABRIC_SAMPLES" ] || [ ! -d "$FABRIC_SAMPLES/test-network" ]; then
  echo "ERREUR : fabric-samples introuvable à côté de $_ici (définissez FABRIC_SAMPLES)." >&2
  return 1 2>/dev/null || exit 1
fi
TN="$FABRIC_SAMPLES/test-network"
_org="${ORG_LAB:-1}"

export PATH="$FABRIC_SAMPLES/bin:$PATH"
export FABRIC_CFG_PATH="$FABRIC_SAMPLES/config/"
export CORE_PEER_TLS_ENABLED=true
export ORDERER_CA="$TN/organizations/ordererOrganizations/example.com/tlsca/tlsca.example.com-cert.pem"
export PEER0_ORG1_CA="$TN/organizations/peerOrganizations/org1.example.com/tlsca/tlsca.org1.example.com-cert.pem"
export PEER0_ORG2_CA="$TN/organizations/peerOrganizations/org2.example.com/tlsca/tlsca.org2.example.com-cert.pem"
export PEER0_ORG3_CA="$TN/organizations/peerOrganizations/org3.example.com/tlsca/tlsca.org3.example.com-cert.pem"

case "$_org" in
  1) _port=7051 ;;
  2) _port=9051 ;;
  3) _port=11051 ;;
  *) echo "ERREUR : organisation inconnue ($_org)" >&2; return 1 2>/dev/null || exit 1 ;;
esac
export CORE_PEER_LOCALMSPID="Org${_org}MSP"
export CORE_PEER_TLS_ROOTCERT_FILE="$TN/organizations/peerOrganizations/org${_org}.example.com/tlsca/tlsca.org${_org}.example.com-cert.pem"
# Identité utilisée : l'administrateur par défaut ; IDENTITE_LAB=User1 pour agir comme simple utilisateur.
export CORE_PEER_MSPCONFIGPATH="$TN/organizations/peerOrganizations/org${_org}.example.com/users/${IDENTITE_LAB:-Admin}@org${_org}.example.com/msp"
export CORE_PEER_ADDRESS="localhost:${_port}"

# Raccourcis pour les commandes « peer chaincode invoke » (tableaux Bash, à écrire "${ORDONNANCEUR[@]}") :
#   ORDONNANCEUR : l'ordonnanceur et son certificat TLS ; PAIR1, PAIR2, PAIR3 : un pair endosseur avec son certificat TLS
ORDONNANCEUR=(-o localhost:7050 --ordererTLSHostnameOverride orderer.example.com --tls --cafile "$ORDERER_CA")
PAIR1=(--peerAddresses localhost:7051 --tlsRootCertFiles "$PEER0_ORG1_CA")
PAIR2=(--peerAddresses localhost:9051 --tlsRootCertFiles "$PEER0_ORG2_CA")
PAIR3=(--peerAddresses localhost:11051 --tlsRootCertFiles "$PEER0_ORG3_CA")

echo "→ Vous agissez comme ${IDENTITE_LAB:-Admin}@org${_org}.example.com (${CORE_PEER_LOCALMSPID}, pair ${CORE_PEER_ADDRESS})"
unset _ici _org _port
