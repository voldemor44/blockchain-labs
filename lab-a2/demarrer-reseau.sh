#!/usr/bin/env bash
# demarrer-reseau.sh : démarre le réseau Fabric en attendant CouchDB
cd ~/cours-blockchain/fabric-samples/test-network || exit 1

attendre_http() { for i in $(seq 1 60); do curl -s -o /dev/null "$1" && return 0; sleep 2; done; echo "$1 injoignable"; exit 1; }
attendre_port() { for i in $(seq 1 30); do (echo > /dev/tcp/localhost/$1) 2>/dev/null && return 0; sleep 2; done; echo "Port $1 injoignable"; exit 1; }

./network.sh down && sleep 10
./network.sh up -ca -s couchdb

echo ">> Attente de CouchDB..."
attendre_http http://localhost:5984
attendre_http http://localhost:7984

echo ">> Démarrage des pairs..."
docker start peer0.org1.example.com peer0.org2.example.com > /dev/null
attendre_port 7051
attendre_port 9051
sleep 5
docker ps --format '{{.Names}}  {{.Status}}' | grep peer0     # les deux doivent être "Up"

./network.sh createChannel -c sante -r 10 -d 5#!/usr/bin/env bash
# demarrer-reseau.sh : démarre le réseau Fabric en attendant CouchDB
cd ~/cours-blockchain/fabric-samples/test-network || exit 1

attendre_http() { for i in $(seq 1 60); do curl -s -o /dev/null "$1" && return 0; sleep 2; done; echo "$1 injoignable"; exit 1; }
attendre_port() { for i in $(seq 1 30); do (echo > /dev/tcp/localhost/$1) 2>/dev/null && return 0; sleep 2; done; echo "Port $1 injoignable"; exit 1; }

./network.sh down && sleep 10
./network.sh up -ca -s couchdb

echo ">> Attente de CouchDB..."
attendre_http http://localhost:5984
attendre_http http://localhost:7984

echo ">> Démarrage des pairs..."
docker start peer0.org1.example.com peer0.org2.example.com > /dev/null
attendre_port 7051
attendre_port 9051
sleep 5
docker ps --format '{{.Names}}  {{.Status}}' | grep peer0     # les deux doivent être "Up"

./network.sh createChannel -c sante -r 10 -d 5