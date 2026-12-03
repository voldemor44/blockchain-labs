"""Lab A1 — un mini-registre d'attestations de diplômes (SQUELETTE À COMPLÉTER).

Conventions : sérialisation canonique, arbre de Merkle de la RFC 9162 (préfixes 0x00 et 0x01),
blocs chaînés par l'empreinte de leur en-tête, signatures Ed25519 sur l'empreinte du bloc.
"""
import hashlib
import json

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

GENESE = "0" * 64


# ----------------------------------------------------------------- A. les briques
def canonique(obj) -> bytes:
    """Sérialisation canonique : clés triées, sans espaces, UTF-8 (FOURNI)."""
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def h(donnees: bytes) -> str:
    """Empreinte SHA-256 en hexadécimal (FOURNI)."""
    return hashlib.sha256(donnees).hexdigest()


def feuille(attestation: dict) -> bytes:
    """Empreinte de feuille : SHA-256(0x00 ‖ canonique(attestation)), 32 octets."""
    return hashlib.sha256(b"\x00" + canonique(attestation)).digest()


def noeud(gauche: bytes, droite: bytes) -> bytes:
    """Empreinte de nœud : SHA-256(0x01 ‖ gauche ‖ droite), 32 octets."""
    return hashlib.sha256(b"\x01" + gauche + droite).digest()


def _coupure(n: int) -> int:
    """La plus grande puissance de 2 strictement inférieure à n (n ≥ 2)."""
    k = 1
    while k * 2 < n:
        k *= 2
    return k


def _mth(feuilles: list) -> bytes:
    """Racine d'une liste d'empreintes de feuilles, récursive (RFC 9162, §2.1.1) :
    liste vide → SHA-256(b"") ; une feuille → elle-même ; sinon on coupe en k = _coupure(n)
    et on renvoie noeud(_mth(gauche), _mth(droite))."""
    n = len(feuilles)
    if n == 0:
        return hashlib.sha256(b"").digest()
    if n == 1:
        return feuilles[0]
    k = _coupure(n)
    return noeud(_mth(feuilles[:k]), _mth(feuilles[k:]))


def racine_merkle(attestations: list) -> str:
    """Racine de Merkle d'une liste d'attestations, en hexadécimal."""
    n = len(attestations)
    hash_list = [] # liste des feuilles
    for i in range(n):
        attestation_hash = feuille(attestations[i]) # hashage des diplômes
        hash_list.append(attestation_hash)
    
    racine_in_bytes = _mth(hash_list)
    return racine_in_bytes.hex() # conversion en hexadecimal


def _chemin(m: int, feuilles: list) -> list:
    n = len(feuilles)
    if n <= 1:
        return []
    k = _coupure(n)
    if m < k:
        return _chemin(m, feuilles[:k]) + [_mth(feuilles[k:])]
    return _chemin(m - k, feuilles[k:]) + [_mth(feuilles[:k])]


def preuve_inclusion(attestations: list, m: int) -> list:
    feuilles = [feuille(a) for a in attestations]
    return [p.hex() for p in _chemin(m, feuilles)]


def verifier_inclusion(attestation: dict, m: int, n: int, chemin: list, racine_hex: str) -> bool:
    """Vérifie qu'une attestation est la feuille m d'un arbre de taille n et de racine donnée (RFC 9162, §2.1.3.2)."""
    if m < 0 or m >= n:
        return False

    fn, sn = m, n - 1          # indice de la feuille et de la dernière feuille, au niveau courant
    r = feuille(attestation)   # empreinte courante, en octets

    for p in chemin:
        # accepte les empreintes en hexadécimal (sortie de preuve_inclusion) ou en octets bruts
        if isinstance(p, str):
            p = bytes.fromhex(p)

        if sn == 0:            # le chemin est plus long que prévu
            return False

        if fn & 1 or fn == sn:
            r = noeud(p, r)    # le frère est à gauche
            if not fn & 1:     # feuille la plus à droite sans frère à ce niveau : on saute ces niveaux
                while not fn & 1 and fn != 0:
                    fn >>= 1
                    sn >>= 1
        else:
            r = noeud(r, p)    # le frère est à droite

        fn >>= 1
        sn >>= 1

    return sn == 0 and r.hex() == racine_hex


# ------------------------------------------------------------------- B. les blocs
def creer_bloc(index: int, precedent: str, attestations: list, horodatage: str, emetteur: str) -> dict:
    return {
        "entete": {
            "index": index,
            "precedent": precedent,
            "racine": racine_merkle(attestations),
            "horodatage": horodatage,
            "emetteur": emetteur,
        },
        "attestations": attestations,
        "signatures": {},
    }


def hash_bloc(bloc: dict) -> str:
    return h(canonique(bloc["entete"]))


def signer_bloc(bloc: dict, org: str, cle: Ed25519PrivateKey) -> None:
    message = bytes.fromhex(hash_bloc(bloc))          # les 32 octets de l'empreinte
    bloc["signatures"][org] = cle.sign(message).hex()


def signature_valide(bloc: dict, org: str, cle_pub_hex: str) -> bool:
    try:
        cle_pub = Ed25519PublicKey.from_public_bytes(bytes.fromhex(cle_pub_hex))
        signature = bytes.fromhex(bloc["signatures"][org])
        cle_pub.verify(signature, bytes.fromhex(hash_bloc(bloc)))
        return True
    except (InvalidSignature, KeyError, ValueError):
        return False


# --------------------------------------------------------------- C. le vérificateur
def verifier_chaine(chaine: list, annuaire: dict, seuil: int = 1):
    precedent = GENESE                       # empreinte attendue pour le bloc 0

    for i, bloc in enumerate(chaine):
        entete = bloc["entete"]

        # 1. index et chaînage
        if entete["index"] != i or entete["precedent"] != precedent:
            return (False, i)

        # 2. racine recalculée sur les attestations du bloc
        if entete["racine"] != racine_merkle(bloc["attestations"]):
            return (False, i)

        # 3. signatures valides d'organisations de l'annuaire
        valides = {org for org, cle_pub in annuaire.items()
                   if signature_valide(bloc, org, cle_pub)}
        if len(valides) < seuil:
            return (False, i)

        precedent = hash_bloc(bloc)          # empreinte attendue pour le bloc suivant

    return (True, None)
