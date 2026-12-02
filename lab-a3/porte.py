"""Lab A3 — la porte de vérification (SQUELETTE À COMPLÉTER).

Aucun modèle n'est chargé sans que son empreinte, son statut et sa signature aient été vérifiés.
"""
import datetime as dt
import json
from pathlib import Path

import joblib

import enregistrer
from provenance import empreinte_fichier, empreinte_manifeste, verifier_signature

ICI = Path(__file__).resolve().parent
JOURNAL = ICI / "journal_porte.jsonl"
SIGNATAIRES = ICI / "signataires.json"   # clés publiques habilitées à signer des manifestes


class RefusModele(Exception):
    """Le modèle n'a pas passé la porte : il n'a PAS été chargé."""


def _journaliser(decision: str, nom: str, version: str, empreinte: str, motif: str) -> None:
    ligne = {"heure": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), "decision": decision,
             "modele": nom, "version": version, "empreinte_calculee": empreinte, "motif": motif}
    with open(JOURNAL, "a", encoding="utf-8") as f:
        f.write(json.dumps(ligne, ensure_ascii=False) + "\n")


def _refuser(nom, version, empreinte, motif):
    _journaliser("REFUS", nom, version, empreinte, motif)
    raise RefusModele(motif)


def charger_modele_verifie(chemin_modele, nom: str, version: str, chemin_manifeste, mode: str = "local"):
    # 1. Empreinte du fichier, calculée sur les octets, SANS charger le modèle
    # À COMPLÉTER
    raise NotImplementedError("charger_modele_verifie : à compléter")
