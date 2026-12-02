"""Lab A1 — tests du SOCLE (fournis). Lancez : python -m pytest -q"""
import copy

import pytest

from donnees import DONNEES, EMETTEUR, HORODATAGES, annuaire_demo, cle_demo
from registre import (GENESE, canonique, creer_bloc, feuille, hash_bloc, noeud, preuve_inclusion, racine_merkle,
                      signature_valide, signer_bloc, verifier_chaine, verifier_inclusion)


def construire_chaine():
    chaine, precedent = [], GENESE
    for i, (attestations, ts) in enumerate(zip(DONNEES, HORODATAGES)):
        bloc = creer_bloc(i, precedent, attestations, ts, EMETTEUR)
        for org in ("Org1", "Org2"):
            signer_bloc(bloc, org, cle_demo(org))
        chaine.append(bloc)
        precedent = hash_bloc(bloc)
    return chaine


# ------------------------------------------------------------------- A. briques
def test_canonique_trie_les_cles():
    assert canonique({"b": 2, "a": "é"}) == '{"a":"é","b":2}'.encode("utf-8")


def test_feuille_et_noeud_ont_32_octets():
    assert len(feuille(DONNEES[0][0])) == 32
    assert len(noeud(b"\x00" * 32, b"\x11" * 32)) == 32


def test_feuille_attestation_3():
    assert feuille(DONNEES[1][0]).hex() == "586ec5cd04cee838ea766d92a100d13969b61b69642d0b1369e998c4f0cc4c37"


def test_racines():
    assert racine_merkle(DONNEES[0]) == "98ff4a2e56ca6000bc49a72dc3577d896948f0c4552fe185edaf729f6e2850c8"
    assert racine_merkle(DONNEES[1]) == "bd11557eaa1e75559fc76e5cf8127fd80da9816e47cb70d93d0f9b023745773a"
    assert racine_merkle([]) == "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"


def test_preuve_attestation_5():
    preuve = preuve_inclusion(DONNEES[1], 2)
    assert preuve == ["7c10952e4d20de2ea9c7aa89aa79c4a84fcfc381693cb1a93f7afafa530502fb"]
    assert verifier_inclusion(DONNEES[1][2], 2, 3, preuve, racine_merkle(DONNEES[1]))


@pytest.mark.parametrize("n", [1, 2, 3, 5, 7, 8, 13])
def test_toutes_les_preuves_se_verifient(n):
    attestations = [{"diplome": f"DIP-2026-{i:04d}"} for i in range(n)]
    racine = racine_merkle(attestations)
    for m in range(n):
        assert verifier_inclusion(attestations[m], m, n, preuve_inclusion(attestations, m), racine)


def test_preuve_refusee_pour_une_autre_attestation():
    preuve = preuve_inclusion(DONNEES[1], 2)
    assert not verifier_inclusion(DONNEES[1][0], 2, 3, preuve, racine_merkle(DONNEES[1]))


def test_preuve_tronquee_refusee():
    attestations = [{"diplome": f"DIP-2026-{i:04d}"} for i in range(8)]
    preuve = preuve_inclusion(attestations, 3)[:-1]
    assert not verifier_inclusion(attestations[3], 3, 8, preuve, racine_merkle(attestations))


# --------------------------------------------------------------------- B. blocs
def test_cles_publiques():
    annuaire = annuaire_demo()
    assert annuaire["Org1"] == "82817bec92adb79b662d9bacbd2e43c3e5572b51697dbb228d9dc87656299fb6"
    assert annuaire["Org2"] == "068746437765b84368910d264c5bb636bf20a5ca4688a405caf9d277a059aa7a"


def test_empreintes_des_blocs():
    chaine = construire_chaine()
    assert hash_bloc(chaine[0]) == "2a67f23f05fc3a26167ee0301c1c6a6e8d6f97263751f3e2324515bcce5f4513"
    assert hash_bloc(chaine[1]) == "5041ef471647a29a985f0f6d5c8d5a7d6090d677139883727fc5d87b5c3bce3e"
    assert chaine[1]["entete"]["precedent"] == hash_bloc(chaine[0])


def test_signature_deterministe():
    chaine = construire_chaine()
    assert chaine[1]["signatures"]["Org1"].startswith("6ca30344d562ba95f42e4b30ba62f2bb")
    assert signature_valide(chaine[1], "Org1", annuaire_demo()["Org1"])


# --------------------------------------------------------------- C. vérificateur
def test_chaine_valide():
    assert verifier_chaine(construire_chaine(), annuaire_demo(), seuil=2) == (True, None)


def test_falsification_detectee():
    chaine = copy.deepcopy(construire_chaine())
    chaine[0]["attestations"][1]["intitule"] = "Doctorat Architecture Logicielle"
    assert racine_merkle(chaine[0]["attestations"]) == "8c7e2a64a0c9fc288708e1b05c037b30e801681dfe78de323d633dafb679d3fe"
    assert verifier_chaine(chaine, annuaire_demo(), seuil=2) == (False, 0)


def test_falsification_avec_racine_recalculee_detectee():
    chaine = copy.deepcopy(construire_chaine())
    chaine[0]["attestations"][1]["intitule"] = "Doctorat Architecture Logicielle"
    chaine[0]["entete"]["racine"] = racine_merkle(chaine[0]["attestations"])
    assert verifier_chaine(chaine, annuaire_demo(), seuil=2) == (False, 0)


def test_seuil_non_atteint():
    chaine = construire_chaine()
    assert verifier_chaine(chaine, annuaire_demo(), seuil=3) == (False, 0)
