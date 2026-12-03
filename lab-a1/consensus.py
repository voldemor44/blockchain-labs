"""Lab A1 — approfondissement : le mini-consensus « 2 sur 3 » (SQUELETTE À COMPLÉTER)."""
import copy

from registre import GENESE, creer_bloc, hash_bloc, racine_merkle, signature_valide, signer_bloc


class Noeud:
    """Un établissement qui tient sa copie de la chaîne et n'ajoute un bloc qu'au-delà du seuil."""

    def __init__(self, org: str, cle, annuaire: dict, seuil: int = 2):
        self.org, self.cle, self.annuaire, self.seuil = org, cle, annuaire, seuil
        self.chaine: list = []

    def tete(self) -> str:
        return hash_bloc(self.chaine[-1]) if self.chaine else GENESE

    def proposer(self, attestations: list, horodatage: str) -> dict:
        bloc = creer_bloc(len(self.chaine), self.tete(), attestations, horodatage, self.org)
        signer_bloc(bloc, self.org, self.cle)
        return bloc

    def _signatures_valides(self, bloc: dict) -> set:
        return {o for o in bloc["signatures"] if o in self.annuaire and signature_valide(bloc, o, self.annuaire[o])}

    def examiner(self, bloc: dict) -> dict:
        """Vérifie le bloc proposé (index, chaînage, racine, signatures présentes), puis le contresigne."""
        entete = bloc["entete"]
        if entete["index"] != len(self.chaine) or entete["precedent"] != self.tete():
            raise ValueError("index ou chaînage incorrect")
        if entete["racine"] != racine_merkle(bloc["attestations"]):
            raise ValueError("racine de Merkle incorrecte")
        invalides = set(bloc["signatures"]) - self._signatures_valides(bloc)
        if invalides:
            raise ValueError(f"signature invalide ou organisation inconnue : {sorted(invalides)}")
        contresigne = copy.deepcopy(bloc)      # le bloc reçu n'est jamais modifié
        signer_bloc(contresigne, self.org, self.cle)
        return contresigne

    def ajouter(self, bloc: dict) -> bool:
        """N'ajoute le bloc que s'il porte au moins `seuil` signatures valides d'établissements distincts."""
        entete = bloc["entete"]
        if entete["index"] != len(self.chaine) or entete["precedent"] != self.tete():
            return False
        if entete["racine"] != racine_merkle(bloc["attestations"]):
            return False
        if len(self._signatures_valides(bloc)) < self.seuil:
            return False
        self.chaine.append(copy.deepcopy(bloc))
        return True