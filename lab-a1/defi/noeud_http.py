"""Lab A1 — défi : un nœud du registre exposé en HTTP avec FastAPI (SQUELETTE À COMPLÉTER).

Lancement d'un nœud :  ORG=Org1 MALHONNETE=0 uvicorn noeud_http:app --port 8001
Quatre nœuds Org1 à Org4 sur les ports 8001 à 8004 ; seuil : 3 signatures sur 4.
"""
import hashlib
import os
import sys
from pathlib import Path

from fastapi import FastAPI, HTTPException

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from consensus import Noeud  # noqa: E402
from cryptography.hazmat.primitives import serialization  # noqa: E402
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey  # noqa: E402
from registre import preuve_inclusion, racine_merkle, signer_bloc  # noqa: E402

ORGS = ["Org1", "Org2", "Org3", "Org4"]


def cle(org: str) -> Ed25519PrivateKey:  # clés de démonstration, comme dans donnees.py
    return Ed25519PrivateKey.from_private_bytes(hashlib.sha256(f"lab-a1:{org}".encode()).digest())


ANNUAIRE = {o: cle(o).public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw).hex()
            for o in ORGS}
ORG = os.environ.get("ORG", "Org1")
MALHONNETE = os.environ.get("MALHONNETE", "0") == "1"
noeud = Noeud(ORG, cle(ORG), ANNUAIRE, seuil=3)
app = FastAPI(title=f"Nœud {ORG}")


@app.post("/examiner")
def examiner(bloc: dict) -> dict:
    """Vérifie un bloc proposé et le renvoie contresigné ; un nœud malhonnête signe tout."""
    # À COMPLÉTER
    raise NotImplementedError("examiner : à compléter")


@app.post("/ajouter")
def ajouter(bloc: dict) -> dict:
    # À COMPLÉTER
    raise NotImplementedError("ajouter : à compléter")


@app.get("/chaine")
def chaine() -> list:
    # À COMPLÉTER
    raise NotImplementedError("chaine : à compléter")


@app.get("/preuve/{index_bloc}/{indice}")
def preuve(index_bloc: int, indice: int) -> dict:
    # À COMPLÉTER
    raise NotImplementedError("preuve : à compléter")
