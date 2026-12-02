"""Lab A3, défi — exporter l'historique des transactions du canal « sante » en CSV (FOURNI).

Lit chaque bloc sur le pair (chaincode système qscc), le décode avec « configtxlator », et écrit une ligne
par transaction : bloc, identifiant, horodatage, organisation, identité, chaincode, fonction, lot, validité.

Usage :  python exporter_historique.py [--sortie historique_sante.csv] [--canal sante]
"""
import argparse
import base64
import csv
import json
import subprocess
import tempfile
from pathlib import Path

from cryptography import x509
from cryptography.x509.oid import NameOID

from enregistrer import _env_reseau, ErreurRegistre

CODES = {0: "VALID", 10: "ENDORSEMENT_POLICY_FAILURE", 11: "MVCC_READ_CONFLICT", 12: "PHANTOM_READ_CONFLICT"}


def _run(cmd, env):
    r = subprocess.run(cmd, env=env, capture_output=True, text=True)
    if r.returncode != 0:
        raise ErreurRegistre(r.stderr.strip()[-300:])
    return r.stdout


def hauteur(canal: str, env: dict) -> int:
    sortie = _run(["peer", "channel", "getinfo", "-c", canal], env)
    return json.loads(sortie.split("Blockchain info:", 1)[1])["height"]


def lire_bloc(n: int, canal: str, env: dict, dossier: Path) -> dict:
    """Lit le bloc n sur le PAIR (chaincode système qscc) : seul le pair connaît la validité des transactions."""
    pb, js = dossier / f"b{n}.pb", dossier / f"b{n}.json"
    sortie = _run(["peer", "chaincode", "query", "-C", canal, "-n", "qscc", "--hex",
                   "-c", json.dumps({"Args": ["GetBlockByNumber", canal, str(n)]})], env)
    pb.write_bytes(bytes.fromhex(sortie.strip()))
    _run(["configtxlator", "proto_decode", "--input", str(pb), "--type", "common.Block", "--output", str(js)], env)
    return json.loads(js.read_text())


def lignes_du_bloc(bloc: dict):
    numero = int(bloc["header"]["number"])
    filtre = base64.b64decode(bloc["metadata"]["metadata"][2] or "")
    for k, env in enumerate(bloc["data"]["data"]):
        entete = env["payload"]["header"]
        ch = entete["channel_header"]
        if ch.get("type") != 3:                       # 3 = transaction d'endossement ; on ignore la configuration
            continue
        createur = entete["signature_header"]["creator"]
        pem = base64.b64decode(createur["id_bytes"])
        cn = x509.load_pem_x509_certificate(pem).subject.get_attributes_for_oid(NameOID.COMMON_NAME)[0].value
        spec = env["payload"]["data"]["actions"][0]["payload"]["chaincode_proposal_payload"]["input"]["chaincode_spec"]
        args = [base64.b64decode(a).decode("utf-8", "replace") for a in spec["input"]["args"]]
        if spec["chaincode_id"]["name"].startswith("_"):   # chaincode système : arguments binaires
            args = args[:1]
        code = filtre[k] if k < len(filtre) else -1
        yield {"bloc": numero, "transaction": ch["tx_id"], "horodatage": ch["timestamp"], "msp": createur["mspid"],
               "identite": cn, "chaincode": spec["chaincode_id"]["name"], "fonction": args[0] if args else "",
               "lot": args[1] if len(args) > 1 else "", "validite": CODES.get(code, str(code)),
               "destination": args[2] if args and args[0] == "TransfererLot" and len(args) > 2 else ""}


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--canal", default="sante")
    p.add_argument("--sortie", default="historique_sante.csv")
    a = p.parse_args()
    env = _env_reseau(1)
    env.pop("_TN")
    n = hauteur(a.canal, env)
    lignes = []
    with tempfile.TemporaryDirectory() as d:
        for i in range(n):
            lignes.extend(lignes_du_bloc(lire_bloc(i, a.canal, env, Path(d))))
    with open(a.sortie, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["bloc", "transaction", "horodatage", "msp", "identite", "chaincode",
                                          "fonction", "lot", "validite", "destination"])
        w.writeheader()
        w.writerows(lignes)
    print(f"{len(lignes)} transactions exportées de {n} blocs → {a.sortie}")


if __name__ == "__main__":
    main()
