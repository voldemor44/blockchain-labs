#!/usr/bin/env bash
# Cours « Introduction et sécurité de la blockchain » — vérification de l'environnement de lab.
# Usage : bash verifier-env.sh ia     (parcours IA/AL)   |   bash verifier-env.sh sr     (parcours SI/SRC)
# Lancez-le depuis le dossier de travail du cours (celui qui contient fabric-samples).
# Une ligne par élément : OK, ATTENTION ou ÉCHEC, avec la version trouvée ou la cause.
PARCOURS="${1:-ia}"
SAMPLES="${FABRIC_SAMPLES:-$PWD/fabric-samples}"
ok=0; ko=0; att=0
ligne() { # statut élément détail
  case "$1" in
    OK) printf '  \033[32m%-9s\033[0m %-34s %s\n' "OK" "$2" "$3"; ok=$((ok+1)) ;;
    ATT) printf '  \033[33m%-9s\033[0m %-34s %s\n' "ATTENTION" "$2" "$3"; att=$((att+1)) ;;
    *) printf '  \033[31m%-9s\033[0m %-34s %s\n' "ÉCHEC" "$2" "$3"; ko=$((ko+1)) ;;
  esac
}
version_ge() { [ "$(printf '%s\n%s\n' "$2" "$1" | sort -V | head -1)" = "$2" ]; }

echo "Environnement de lab — parcours ${PARCOURS^^}"
echo "Système : $(uname -srm)"

# --- mémoire
mem=$(awk '/MemTotal/ {printf "%d", $2/1024/1024}' /proc/meminfo 2>/dev/null || echo 0)
if [ "$mem" -ge 8 ]; then ligne OK "Mémoire" "${mem} Go"; elif [ "$mem" -ge 6 ]; then ligne ATT "Mémoire" "${mem} Go : juste ; fermez les autres applications"; else ligne KO "Mémoire" "${mem} Go : utilisez le VPS du cours"; fi

# --- Docker
if command -v docker >/dev/null; then
  if docker info >/dev/null 2>&1; then ligne OK "Docker" "$(docker version --format '{{.Server.Version}}' 2>/dev/null)"
  else ligne KO "Docker" "installé mais ne répond pas (démarré ? groupe docker ? sudo usermod -aG docker \$USER)"; fi
  cv=$(docker compose version --short 2>/dev/null | sed 's/^v//')
  if [ -n "$cv" ] && version_ge "$cv" 2.24.4; then ligne OK "Docker Compose" "$cv"
  elif [ -n "$cv" ]; then ligne ATT "Docker Compose" "$cv : 2.24.4 ou plus requis pour le durcissement du Lab S2"
  else ligne KO "Docker Compose" "absent (docker compose version)"; fi
else ligne KO "Docker" "absent"; fi

# --- Fabric
if [ -x "$SAMPLES/bin/peer" ]; then
  pv=$("$SAMPLES/bin/peer" version 2>/dev/null | awk '/Version:/ {print $2; exit}')
  case "$pv" in v3.1.*) ligne OK "Binaires Fabric" "$pv" ;; *) ligne ATT "Binaires Fabric" "$pv (3.1.x attendu)" ;; esac
  [ -x "$SAMPLES/bin/fabric-ca-client" ] && ligne OK "fabric-ca-client" "$("$SAMPLES/bin/fabric-ca-client" version 2>/dev/null | awk '/Version:/ {print $2; exit}')" || ligne KO "fabric-ca-client" "absent de $SAMPLES/bin"
else ligne KO "Binaires Fabric" "introuvables dans $SAMPLES/bin (lancez installer-fabric.sh)"; fi
[ -f "$SAMPLES/test-network/network.sh" ] && ligne OK "fabric-samples" "$SAMPLES" || ligne KO "fabric-samples" "introuvable : $SAMPLES"
if docker info >/dev/null 2>&1; then
  for img in fabric-peer fabric-orderer fabric-ccenv fabric-baseos fabric-ca fabric-nodeenv; do
    t=$(docker images --format '{{.Tag}}' "hyperledger/$img" 2>/dev/null | grep -v latest | sort -V | tail -1)
    [ -n "$t" ] && ligne OK "image $img" "$t" || ligne KO "image $img" "absente (docker pull ou installer-fabric.sh)"
  done
  docker images --format '{{.Tag}}' couchdb | grep -q . && ligne OK "image couchdb" "$(docker images --format '{{.Tag}}' couchdb | head -1)" || ligne KO "image couchdb" "absente : docker pull couchdb:3.4.2"
fi

# --- outils communs
for o in git jq curl openssl; do
  command -v $o >/dev/null && ligne OK "$o" "$($o --version 2>&1 | head -1 | cut -c1-40)" || ligne KO "$o" "absent"
done

# --- Python
if command -v python3 >/dev/null; then
  pyv=$(python3 -c 'import sys; print("%d.%d.%d" % sys.version_info[:3])')
  version_ge "$pyv" 3.11 && ligne OK "Python" "$pyv" || ligne KO "Python" "$pyv : 3.11 ou plus requis"
  if [ "$PARCOURS" = "ia" ]; then mods="cryptography pytest sklearn joblib pandas fastapi uvicorn httpx"; else mods="cryptography pytest networkx simpy matplotlib"; fi
  for m in $mods; do
    v=$(python3 -c "import $m; print(getattr($m, '__version__', 'ok'))" 2>/dev/null)
    [ -n "$v" ] && ligne OK "module Python $m" "$v" || ligne KO "module Python $m" "absent : pip install -r requirements.txt"
  done
else ligne KO "Python" "absent"; fi

# --- spécifique au parcours
if [ "$PARCOURS" = "ia" ]; then
  if command -v node >/dev/null; then nv=$(node --version | sed 's/^v//'); version_ge "$nv" 20 && ligne OK "Node.js" "$nv" || ligne KO "Node.js" "$nv : 20 ou plus requis"; else ligne KO "Node.js" "absent (20 ou plus)"; fi
  command -v npm >/dev/null && ligne OK "npm" "$(npm --version)" || ligne KO "npm" "absent"
else
  if command -v go >/dev/null; then gv=$(go env GOVERSION | sed 's/^go//'); version_ge "$gv" 1.24 && ligne OK "Go" "$gv" || ligne KO "Go" "$gv : 1.24 ou plus requis"; else ligne KO "Go" "absent (1.24 ou plus)"; fi
  command -v semgrep >/dev/null && ligne OK "semgrep" "$(semgrep --version 2>/dev/null | tail -1)" || ligne ATT "semgrep" "absent : pip install semgrep (ou image Docker semgrep/semgrep)"
  command -v gosec >/dev/null && ligne OK "gosec" "$(gosec -version 2>/dev/null | head -1 | cut -c1-30)" || ligne ATT "gosec" "absent : go install github.com/securego/gosec/v2/cmd/gosec@latest"
fi

# --- ports utilisés par le réseau de test
occupes=""
for p in 7050 7051 7052 7053 7054 7055 7056 7057 7058 7059 8054 9051 9054 9443 9444 9445 9446 9447 9448 5984 7984 3000 9090; do
  if timeout 1 bash -c "exec 3<>/dev/tcp/127.0.0.1/$p" 2>/dev/null; then occupes="$occupes $p"; fi
done
[ -z "$occupes" ] && ligne OK "Ports du réseau de test" "libres" || ligne ATT "Ports du réseau de test" "déjà utilisés :$occupes (réseau déjà lancé ? ./network.sh down)"

echo
echo "Bilan : $ok OK, $att ATTENTION, $ko ÉCHEC"
[ "$ko" -eq 0 ] && echo "Votre environnement est prêt." || echo "Corrigez les lignes en ÉCHEC, ou apportez cette sortie à la clinique d'installation."
exit $(( ko > 0 ))
