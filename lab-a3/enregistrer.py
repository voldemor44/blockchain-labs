"""Lab A3 — inscrire un manifeste au registre de modèles, et le relire (FOURNI, prêt à l'emploi).

Deux modes :
  --reseau  le chaincode « modeles » déployé sur le canal « sante » du Lab A2 (via la commande peer) ;
  --local   un registre de démonstration dans un fichier signé (registre_local.json), sans réseau.

Exemples :
  python enregistrer.py --local enregistrer --manifeste manifeste.json --signature manifeste.sig \\
         --cle-publique cle.pub --responsable binome-07
  python enregistrer.py --local lire classif-tumeurs 1.0.0
  python enregistrer.py --local retirer classif-tumeurs 1.0.0 --motif "version vulnérable"
  python enregistrer.py --reseau versions classif-tumeurs
"""
import argparse
import datetime as dt
import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

from merkle import canonique

ICI = Path(__file__).resolve().parent
FICHIER_LOCAL = Path(os.environ.get("REGISTRE_LOCAL", ICI / "registre_local.json"))
# Clé de démonstration du « registre local » : elle signe le fichier pour détecter une modification à la main.
_CLE_REGISTRE = Ed25519PrivateKey.from_private_bytes(hashlib.sha256(b"lab-a3:registre-local").digest())


class ErreurRegistre(Exception):
    pass


# ----------------------------------------------------------------- mode local
def _charger_local() -> dict:
    if not FICHIER_LOCAL.exists():
        return {}
    contenu = json.loads(FICHIER_LOCAL.read_text(encoding="utf-8"))
    entrees, signature = contenu["entrees"], contenu["signature"]
    try:
        _CLE_REGISTRE.public_key().verify(bytes.fromhex(signature), canonique(entrees))
    except Exception:
        raise ErreurRegistre(f"{FICHIER_LOCAL.name} a été modifié hors du registre : signature invalide")
    return entrees


def _ecrire_local(entrees: dict) -> None:
    signature = _CLE_REGISTRE.sign(canonique(entrees)).hex()
    FICHIER_LOCAL.write_text(json.dumps({"entrees": entrees, "signature": signature}, indent=2, ensure_ascii=False),
                             encoding="utf-8")


def _local(fonction: str, args: list) -> dict | list | None:
    entrees = _charger_local()
    if fonction == "EnregistrerModele":
        nom, version, empreinte, signature, cle_pub, responsable = args
        cle = f"{nom}@{version}"
        if cle in entrees:
            raise ErreurRegistre(f"{nom} {version} est déjà enregistré")
        entrees[cle] = {"nom": nom, "version": version, "empreinteManifeste": empreinte, "signature": signature,
                        "clePublique": cle_pub, "responsable": responsable, "statut": "actif",
                        "enregistrePar": "local", "enregistreLe": dt.datetime.now(dt.timezone.utc).isoformat()}
        _ecrire_local(entrees)
        return None
    if fonction == "LireModele":
        cle = f"{args[0]}@{args[1]}"
        if cle not in entrees:
            raise ErreurRegistre(f"{args[0]} {args[1]} n'est pas enregistré")
        return entrees[cle]
    if fonction == "RetirerModele":
        cle = f"{args[0]}@{args[1]}"
        if cle not in entrees:
            raise ErreurRegistre(f"{args[0]} {args[1]} n'est pas enregistré")
        if entrees[cle]["statut"] == "retire":
            raise ErreurRegistre(f"{args[0]} {args[1]} est déjà retiré")
        entrees[cle].update(statut="retire", motifRetrait=args[2])
        _ecrire_local(entrees)
        return None
    if fonction == "VersionsModele":
        return [{"version": e["version"], "statut": e["statut"], "enregistreLe": e["enregistreLe"]}
                for e in entrees.values() if e["nom"] == args[0]]
    raise ValueError(fonction)


# ---------------------------------------------------------------- mode réseau
def _env_reseau(org: int) -> dict:
    samples = Path(os.environ.get("FABRIC_SAMPLES", ICI.parent / "fabric-samples")).resolve()
    tn = samples / "test-network"
    if not tn.is_dir():
        raise ErreurRegistre(f"réseau de test introuvable : {tn} (définissez FABRIC_SAMPLES)")
    o = tn / "organizations" / "peerOrganizations" / f"org{org}.example.com"
    env = dict(os.environ)
    env.update({
        "PATH": f"{samples / 'bin'}{os.pathsep}{env.get('PATH', '')}",
        "FABRIC_CFG_PATH": str(samples / "config"),
        "CORE_PEER_TLS_ENABLED": "true",
        "CORE_PEER_LOCALMSPID": f"Org{org}MSP",
        "CORE_PEER_TLS_ROOTCERT_FILE": str(o / "tlsca" / f"tlsca.org{org}.example.com-cert.pem"),
        "CORE_PEER_MSPCONFIGPATH": str(o / "users" / f"User1@org{org}.example.com" / "msp"),
        "CORE_PEER_ADDRESS": "localhost:7051" if org == 1 else "localhost:9051",
    })
    env["_TN"] = str(tn)
    return env


def _reseau(fonction: str, args: list, org: int) -> dict | list | None:
    env = _env_reseau(org)
    tn = Path(env.pop("_TN"))
    appel = json.dumps({"function": fonction, "Args": [str(a) for a in args]})
    ecriture = fonction in ("EnregistrerModele", "RetirerModele")
    if ecriture:
        orderer_ca = tn / "organizations/ordererOrganizations/example.com/tlsca/tlsca.example.com-cert.pem"
        ca1 = tn / "organizations/peerOrganizations/org1.example.com/tlsca/tlsca.org1.example.com-cert.pem"
        ca2 = tn / "organizations/peerOrganizations/org2.example.com/tlsca/tlsca.org2.example.com-cert.pem"
        cmd = ["peer", "chaincode", "invoke", "-o", "localhost:7050", "--ordererTLSHostnameOverride",
               "orderer.example.com", "--tls", "--cafile", str(orderer_ca), "-C", "sante", "-n", "modeles",
               "--peerAddresses", "localhost:7051", "--tlsRootCertFiles", str(ca1),
               "--peerAddresses", "localhost:9051", "--tlsRootCertFiles", str(ca2),
               "-c", appel, "--waitForEvent"]
    else:
        cmd = ["peer", "chaincode", "query", "-C", "sante", "-n", "modeles", "-c", appel]
    r = subprocess.run(cmd, env=env, capture_output=True, text=True)
    if r.returncode != 0:
        lignes = [l for l in r.stderr.splitlines() if "Error" in l or "message" in l]
        raise ErreurRegistre(lignes[-1] if lignes else r.stderr.strip()[-300:])
    return None if ecriture else json.loads(r.stdout)


# --------------------------------------------------------------------- API
def appeler(fonction: str, args: list, mode: str = "local", org: int = 1):
    return _local(fonction, args) if mode == "local" else _reseau(fonction, args, org)


def lire(nom: str, version: str, mode: str = "local") -> dict:
    return appeler("LireModele", [nom, version], mode)


def main() -> None:
    p = argparse.ArgumentParser(description="Registre de modèles du Lab A3")
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument("--local", action="store_const", const="local", dest="mode")
    g.add_argument("--reseau", action="store_const", const="reseau", dest="mode")
    p.add_argument("--org", type=int, default=1, help="1 = importateur (défaut), 2 = autorité")
    sp = p.add_subparsers(dest="commande", required=True)
    e = sp.add_parser("enregistrer")
    e.add_argument("--manifeste", required=True)
    e.add_argument("--signature", required=True)
    e.add_argument("--cle-publique", required=True)
    e.add_argument("--responsable", required=True)
    for nom in ("lire", "retirer"):
        s = sp.add_parser(nom)
        s.add_argument("nom")
        s.add_argument("version")
        if nom == "retirer":
            s.add_argument("--motif", required=True)
    sp.add_parser("versions").add_argument("nom")
    a = p.parse_args()
    try:
        if a.commande == "enregistrer":
            manifeste = json.loads(Path(a.manifeste).read_text(encoding="utf-8"))
            empreinte = hashlib.sha256(canonique(manifeste)).hexdigest()
            args = [manifeste["modele"]["nom"], manifeste["modele"]["version"], empreinte,
                    Path(a.signature).read_text().strip(), Path(a.cle_publique).read_text().strip(), a.responsable]
            appeler("EnregistrerModele", args, a.mode, a.org)
            print(f"enregistré ({a.mode}) : {args[0]} {args[1]} — empreinte du manifeste {empreinte}")
        elif a.commande == "lire":
            print(json.dumps(appeler("LireModele", [a.nom, a.version], a.mode, a.org), indent=2, ensure_ascii=False))
        elif a.commande == "retirer":
            appeler("RetirerModele", [a.nom, a.version, a.motif], a.mode, a.org)
            print(f"retiré ({a.mode}) : {a.nom} {a.version}")
        else:
            print(json.dumps(appeler("VersionsModele", [a.nom], a.mode, a.org), indent=2, ensure_ascii=False))
    except ErreurRegistre as err:
        sys.exit(f"ERREUR : {err}")


if __name__ == "__main__":
    main()
