"""Lab A3 — provenance d'un jeu de données et d'un modèle (SQUELETTE À COMPLÉTER)."""
import hashlib
import platform

import numpy as np
import sklearn
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from sklearn.datasets import load_breast_cancer

from merkle import _chemin, _mth, canonique

SCHEMA = "manifeste-modele/1"


# ------------------------------------------------------------------ le jeu
def charger_jeu():
    """Le jeu Wisconsin (569 enregistrements, 30 caractéristiques), fourni avec scikit-learn, hors ligne."""
    X, y = load_breast_cancer(return_X_y=True)
    return X, y


def enregistrement(X, y, i: int) -> dict:
    """La forme canonique d'un enregistrement : indice dans le jeu complet, 30 nombres, étiquette."""
    return {"i": int(i), "x": [float(v) for v in X[i]], "y": int(y[i])}


def feuille_enregistrement(e: dict) -> bytes:
    # À COMPLÉTER
    raise NotImplementedError("feuille_enregistrement : à compléter")


def feuilles(X, y, indices) -> list:
    """Empreintes des feuilles, dans l'ordre CROISSANT des indices (convention du lab)."""
    return [feuille_enregistrement(enregistrement(X, y, i)) for i in sorted(indices)]


def racine_jeu(X, y, indices) -> str:
    # À COMPLÉTER
    raise NotImplementedError("racine_jeu : à compléter")


def preuve_appartenance(X, y, indices, i: int) -> dict:
    """Chemin d'audit de l'enregistrement i dans le jeu formé par `indices`."""
    # À COMPLÉTER
    raise NotImplementedError("preuve_appartenance : à compléter")


# --------------------------------------------------------------- les fichiers
def empreinte_fichier(chemin) -> str:
    """SHA-256 des octets d'un fichier, lu par blocs : on n'interprète JAMAIS le contenu."""
    # À COMPLÉTER
    raise NotImplementedError("empreinte_fichier : à compléter")


# -------------------------------------------------------------- le manifeste
def construire_manifeste(*, nom, version, fichier_modele, fichier_fiche, racine, n_entrainement,
                         commit, exactitude, responsable, graine=42) -> dict:
    return {
        "schema": SCHEMA,
        "modele": {"nom": nom, "version": version, "fichier": str(fichier_modele).split("/")[-1],
                   "empreinte": empreinte_fichier(fichier_modele)},
        "fiche_modele": {"fichier": str(fichier_fiche).split("/")[-1], "empreinte": empreinte_fichier(fichier_fiche)},
        "jeu": {"nom": "breast_cancer (scikit-learn)", "enregistrements": int(n_entrainement),
                "racine_merkle": racine, "convention": "RFC 9162, feuilles JSON canoniques, indices croissants"},
        "code": {"depot": "lab-a3", "commit": commit},
        "configuration": {"algorithme": "LogisticRegression", "max_iter": 5000, "graine": graine,
                          "scikit-learn": sklearn.__version__, "numpy": np.__version__,
                          "python": platform.python_version()},
        "metriques": {"exactitude_test": round(float(exactitude), 4)},
        "responsable": responsable,
    }


def empreinte_manifeste(manifeste: dict) -> str:
    return hashlib.sha256(canonique(manifeste)).hexdigest()


def cle_binome(nom_binome: str) -> Ed25519PrivateKey:
    """Clé de DÉMONSTRATION dérivée du nom du binôme : jamais ainsi en production."""
    return Ed25519PrivateKey.from_private_bytes(hashlib.sha256(f"lab-a3:{nom_binome}".encode()).digest())


def cle_publique_hex(cle: Ed25519PrivateKey) -> str:
    return cle.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw).hex()


def signer_manifeste(manifeste: dict, cle: Ed25519PrivateKey) -> str:
    """Signature Ed25519 des octets canoniques du manifeste, en hexadécimal (128 caractères)."""
    # À COMPLÉTER
    raise NotImplementedError("signer_manifeste : à compléter")


def verifier_signature(manifeste: dict, signature_hex: str, cle_publique: str) -> bool:
    # À COMPLÉTER
    raise NotImplementedError("verifier_signature : à compléter")
