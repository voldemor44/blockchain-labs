"""Lab A3 — tests de la porte de vérification (FOURNIS). Lancez : python -m pytest -q test_porte.py"""
import json

import joblib
import pytest
from sklearn.linear_model import LogisticRegression

import enregistrer
import porte
from provenance import (charger_jeu, cle_binome, cle_publique_hex, construire_manifeste, empreinte_manifeste,
                        racine_jeu, signer_manifeste)


@pytest.fixture
def environnement(tmp_path, monkeypatch):
    """Un modèle entraîné, sa fiche, son manifeste signé, enregistré dans un registre local temporaire."""
    monkeypatch.setattr(enregistrer, "FICHIER_LOCAL", tmp_path / "registre.json")
    monkeypatch.setattr(porte, "JOURNAL", tmp_path / "journal.jsonl")
    monkeypatch.setattr(porte, "SIGNATAIRES", tmp_path / "signataires.json")
    X, y = charger_jeu()
    modele = LogisticRegression(max_iter=5000).fit(X[:400], y[:400])
    chemin_modele, chemin_fiche = tmp_path / "modele.joblib", tmp_path / "fiche_modele.md"
    joblib.dump(modele, chemin_modele)
    chemin_fiche.write_text("# Fiche de modèle de test\n", encoding="utf-8")
    manifeste = construire_manifeste(nom="classif-tumeurs", version="1.0.0", fichier_modele=chemin_modele,
                                     fichier_fiche=chemin_fiche, racine=racine_jeu(X, y, range(400)),
                                     n_entrainement=400, commit="test", exactitude=0.95, responsable="binome-test")
    chemin_manifeste = tmp_path / "manifeste.json"
    chemin_manifeste.write_text(json.dumps(manifeste, ensure_ascii=False), encoding="utf-8")
    cle = cle_binome("binome-test")
    enregistrer.appeler("EnregistrerModele", ["classif-tumeurs", "1.0.0", empreinte_manifeste(manifeste),
                                              signer_manifeste(manifeste, cle), cle_publique_hex(cle), "binome-test"])
    (tmp_path / "signataires.json").write_text(json.dumps([cle_publique_hex(cle)]))
    return {"modele": chemin_modele, "manifeste": chemin_manifeste, "dossier": tmp_path, "X": X, "y": y}


def charger(env, **kw):
    return porte.charger_modele_verifie(env["modele"], kw.get("nom", "classif-tumeurs"),
                                        kw.get("version", "1.0.0"), env["manifeste"])


def journal(env):
    return [json.loads(l) for l in (env["dossier"] / "journal.jsonl").read_text().splitlines()]


def test_1_modele_conforme_accepte(environnement):
    modele = charger(environnement)
    assert modele.predict(environnement["X"][:1]).shape == (1,)
    assert journal(environnement)[-1]["decision"] == "ACCEPTE"


def test_2_fichier_substitue_refuse_sans_chargement(environnement, monkeypatch):
    autre = LogisticRegression(max_iter=5000).fit(environnement["X"][:300], 1 - environnement["y"][:300])
    joblib.dump(autre, environnement["modele"])
    monkeypatch.setattr(joblib, "load", lambda *_: pytest.fail("le fichier a été chargé avant d'être vérifié"))
    with pytest.raises(porte.RefusModele, match="empreinte"):
        charger(environnement)
    assert journal(environnement)[-1]["decision"] == "REFUS"


def test_3_modele_retire_refuse(environnement):
    enregistrer.appeler("RetirerModele", ["classif-tumeurs", "1.0.0", "version vulnérable"])
    with pytest.raises(porte.RefusModele, match="retire"):
        charger(environnement)


def test_4_manifeste_modifie_refuse(environnement):
    m = json.loads(environnement["manifeste"].read_text())
    m["metriques"]["exactitude_test"] = 0.999
    environnement["manifeste"].write_text(json.dumps(m))
    with pytest.raises(porte.RefusModele, match="manifeste"):
        charger(environnement)


def test_5_signataire_non_habilite_refuse(environnement):
    (environnement["dossier"] / "signataires.json").write_text("[]")
    with pytest.raises(porte.RefusModele, match="habilité"):
        charger(environnement)


def test_6_modele_inconnu_refuse(environnement):
    with pytest.raises(porte.RefusModele, match="registre"):
        charger(environnement, version="9.9.9")
