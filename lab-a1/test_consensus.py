"""Lab A1 — tests de l'APPROFONDISSEMENT (fournis) : le mini-consensus « 2 sur 3 »."""
import copy

from consensus import Noeud
from donnees import DONNEES, HORODATAGES, ORGANISATIONS, annuaire_demo, cle_demo
from registre import hash_bloc, signer_bloc
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey


def trois_noeuds():
    annuaire = annuaire_demo()
    return {o: Noeud(o, cle_demo(o), annuaire, seuil=2) for o in ORGANISATIONS}


def test_bloc_accepte_avec_deux_signatures():
    n = trois_noeuds()
    bloc = n["Org1"].proposer(DONNEES[0], HORODATAGES[0])
    assert not n["Org3"].ajouter(bloc)                 # une seule signature
    bloc = n["Org2"].examiner(bloc)
    assert all(noeud.ajouter(bloc) for noeud in n.values())
    assert len({noeud.tete() for noeud in n.values()}) == 1


def test_attaque_1_signature_forgee():
    n = trois_noeuds()
    bloc = n["Org1"].proposer(DONNEES[0], HORODATAGES[0])
    bloc["signatures"]["Org2"] = "00" * 64
    assert not n["Org3"].ajouter(bloc)


def test_attaque_2_organisation_hors_annuaire():
    n = trois_noeuds()
    bloc = n["Org1"].proposer(DONNEES[0], HORODATAGES[0])
    signer_bloc(bloc, "OrgPirate", Ed25519PrivateKey.generate())
    assert not n["Org3"].ajouter(bloc)


def test_attaque_3_signature_rejouee():
    n = trois_noeuds()
    b0 = n["Org2"].examiner(n["Org1"].proposer(DONNEES[0], HORODATAGES[0]))
    for noeud in n.values():
        assert noeud.ajouter(b0)
    b1 = n["Org1"].proposer(DONNEES[1], HORODATAGES[1])
    b1["signatures"]["Org2"] = b0["signatures"]["Org2"]      # rejouée depuis le bloc 0
    assert not n["Org3"].ajouter(b1)


def test_attaque_4_racine_fausse():
    n = trois_noeuds()
    bloc = n["Org2"].examiner(n["Org1"].proposer(DONNEES[0], HORODATAGES[0]))
    falsifie = copy.deepcopy(bloc)
    falsifie["attestations"][0]["intitule"] = "Doctorat"
    assert not n["Org3"].ajouter(falsifie)
