"""Lab A1 — données fournies : attestations des deux premiers blocs et clés de démonstration.

Ce fichier est FOURNI. Ne le modifiez pas : les vecteurs de contrôle en dépendent.
"""
import hashlib

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

ORGANISATIONS = ["Org1", "Org2", "Org3"]
HORODATAGES = ["2026-11-07T08:00:00Z", "2026-11-07T08:05:00Z"]
EMETTEUR = "Org1"


def attestation(num: int, intitule: str) -> dict:
    """Une attestation de diplôme : AUCUNE donnée personnelle, seulement l'empreinte du document salé."""
    return {"diplome": f"DIP-2026-{num:04d}", "etablissement": "ESGIS", "intitule": intitule,
            "annee": 2026, "empreinte": hashlib.sha256(f"document {num}".encode()).hexdigest()}


DONNEES = [
    [attestation(1, "Master Sécurité Informatique"), attestation(2, "Master Architecture Logicielle")],
    [attestation(3, "Master Intelligence Artificielle et Big Data"),
     attestation(4, "Master Systèmes, Réseaux et Cloud"),
     attestation(5, "Licence Génie Logiciel")],
]


def cle_demo(org: str) -> Ed25519PrivateKey:
    """Clé de DÉMONSTRATION, dérivée d'un texte connu de tous : JAMAIS ainsi en production."""
    graine = hashlib.sha256(f"lab-a1:{org}".encode()).digest()
    return Ed25519PrivateKey.from_private_bytes(graine)


def cle_publique_hex(cle: Ed25519PrivateKey) -> str:
    return cle.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw).hex()


def annuaire_demo() -> dict:
    """L'annuaire des clés publiques des trois établissements."""
    return {org: cle_publique_hex(cle_demo(org)) for org in ORGANISATIONS}
