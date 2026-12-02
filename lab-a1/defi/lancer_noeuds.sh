#!/usr/bin/env bash
# Lance les quatre nœuds en arrière-plan. Usage : ./lancer_noeuds.sh [ORG_MALHONNETE]
# Arrêt d'un nœud : ./lancer_noeuds.sh arreter Org3   ·   Arrêt de tous : ./lancer_noeuds.sh stop
#  ·   Dans le conteneur Docker : HOTE=0.0.0.0 ./lancer_noeuds.sh
cd "$(dirname "$0")"
if [ "${1:-}" = "stop" ]; then pkill -f "uvicorn noeud_http:ap[p]" && echo "nœuds arrêtés"; exit 0; fi
if [ "${1:-}" = "arreter" ]; then            # ./lancer_noeuds.sh arreter Org3 : simule la panne d'un seul nœud
  n=${2#Org}; pkill -f "noeud_http:ap[p] .*--port 800$n" && echo "$2 arrêté"; exit 0
fi
for i in 1 2 3 4; do
  m=0; [ "${1:-}" = "Org$i" ] && m=1
  ORG=Org$i MALHONNETE=$m nohup uvicorn noeud_http:app --host "${HOTE:-127.0.0.1}" --port 800$i > noeud$i.log 2>&1 &
  echo "Org$i sur le port 800$i (malhonnête : $m)"
done
sleep 2
