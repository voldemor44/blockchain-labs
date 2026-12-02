"""Lab A1 — défi : le nœud Org1 propose un bloc et collecte les signatures des autres en HTTP.

Usage :  python proposer.py [--falsifier]
"""
import sys
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from donnees import attestation, cle_demo  # noqa: E402
from registre import GENESE, creer_bloc, hash_bloc, signer_bloc  # noqa: E402

PORTS = {"Org1": 8001, "Org2": 8002, "Org3": 8003, "Org4": 8004}
URL = "http://127.0.0.1:{}"


def main(falsifier: bool) -> None:
    chaine = httpx.get(URL.format(PORTS["Org1"]) + "/chaine", timeout=3).json()
    precedent = hash_bloc(chaine[-1]) if chaine else GENESE
    attestations = [attestation(10 + len(chaine), "Master Sécurité Informatique")]
    bloc = creer_bloc(len(chaine), precedent, attestations, "2026-11-07T09:00:00Z", "Org1")
    if falsifier:
        bloc["entete"]["racine"] = "f" * 64          # racine fausse : un nœud honnête refuse
    signer_bloc(bloc, "Org1", cle_demo("Org1"))       # le proposant signe lui-même
    for org in ("Org2", "Org3", "Org4"):
        try:
            r = httpx.post(URL.format(PORTS[org]) + "/examiner", json=bloc, timeout=3)
            if r.status_code == 200:
                bloc = r.json()
                print(f"{org} a signé")
            else:
                print(f"{org} refuse ({r.status_code}) : {r.text}")
        except httpx.HTTPError as e:
            print(f"{org} injoignable ({type(e).__name__})")
    print(f"signatures réunies : {sorted(bloc['signatures'])}")
    for org, port in PORTS.items():
        try:
            print(httpx.post(URL.format(port) + "/ajouter", json=bloc, timeout=3).json())
        except httpx.HTTPError:
            print(f"{org} injoignable")


if __name__ == "__main__":
    main("--falsifier" in sys.argv)
