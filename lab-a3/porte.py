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
    empreinte = empreinte_fichier(chemin_modele)

    # 2. L'enregistrement existe au registre
    try:
        e = enregistrer.lire(nom, version, mode)
    except enregistrer.ErreurRegistre as err:
        _refuser(nom, version, empreinte, f"registre : {err}")

    # 3. Son statut est actif
    if e["statut"] != "actif":
        _refuser(nom, version, empreinte, f"statut {e['statut']} : {e.get('motifRetrait', '')}")

    # 4. Le manifeste présenté est celui du registre, bien signé, par un signataire habilité, pour ce modèle
    manifeste = json.loads(Path(chemin_manifeste).read_text(encoding="utf-8"))
    if empreinte_manifeste(manifeste) != e["empreinteManifeste"]:
        _refuser(nom, version, empreinte, "le manifeste présenté n'est pas celui du registre")
    if not verifier_signature(manifeste, e["signature"], e["clePublique"]):
        _refuser(nom, version, empreinte, "signature du manifeste invalide")
    habilites = json.loads(SIGNATAIRES.read_text()) if SIGNATAIRES.exists() else []
    if e["clePublique"] not in habilites:
        _refuser(nom, version, empreinte, "signataire non habilité")
    if manifeste["modele"]["nom"] != nom or manifeste["modele"]["version"] != version:
        _refuser(nom, version, empreinte, "le manifeste décrit un autre modèle")

    # 5. L'empreinte du fichier est celle du manifeste
    if empreinte != manifeste["modele"]["empreinte"]:
        _refuser(nom, version, empreinte, "empreinte du fichier différente de celle du manifeste")

    # 6. Seulement maintenant : journaliser l'acceptation, puis charger
    _journaliser("ACCEPTE", nom, version, empreinte, "toutes les vérifications passées")
    return joblib.load(chemin_modele)
