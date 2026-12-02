"""Lab A3 — arbre de Merkle de la RFC 9162 (FOURNI : c'est le code du Lab A1).

Feuille = SHA-256(0x00 ‖ canonique(élément)) ; nœud = SHA-256(0x01 ‖ gauche ‖ droite).
"""
import hashlib
import json


def canonique(obj) -> bytes:
    """Sérialisation canonique : clés triées, sans espaces, UTF-8 (FOURNI)."""
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def h(donnees: bytes) -> str:
    """Empreinte SHA-256 en hexadécimal (FOURNI)."""
    return hashlib.sha256(donnees).hexdigest()


def feuille(element: dict) -> bytes:
    """Empreinte de feuille : SHA-256(0x00 ‖ canonique(element)), 32 octets."""
    return hashlib.sha256(b"\x00" + canonique(element)).digest()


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
    """Racine d'une liste d'empreintes de feuilles (RFC 9162, §2.1.1)."""
    n = len(feuilles)
    if n == 0:
        return hashlib.sha256(b"").digest()
    if n == 1:
        return feuilles[0]
    k = _coupure(n)
    return noeud(_mth(feuilles[:k]), _mth(feuilles[k:]))


def racine_merkle(elements: list) -> str:
    """Racine de Merkle d'une liste d'elements, en hexadécimal."""
    return _mth([feuille(a) for a in elements]).hex()


def _chemin(m: int, feuilles: list) -> list:
    n = len(feuilles)
    if n <= 1:
        return []
    k = _coupure(n)
    if m < k:
        return _chemin(m, feuilles[:k]) + [_mth(feuilles[k:])]
    return _chemin(m - k, feuilles[k:]) + [_mth(feuilles[:k])]


def preuve_inclusion(elements: list, m: int) -> list:
    """Chemin d'audit de l'element d'indice m : liste d'empreintes hexadécimales, de la feuille vers la racine."""
    return [p.hex() for p in _chemin(m, [feuille(a) for a in elements])]


def verifier_inclusion(element: dict, m: int, n: int, chemin: list, racine_hex: str) -> bool:
    """Vérifie qu'une element est la feuille m d'un arbre de taille n et de racine donnée (RFC 9162, §2.1.3.2)."""
    if m >= n:
        return False
    fn, sn, r = m, n - 1, feuille(element)
    for p_hex in chemin:
        p = bytes.fromhex(p_hex)
        if sn == 0:
            return False
        if fn & 1 or fn == sn:
            r = noeud(p, r)
            if not fn & 1:
                while not fn & 1 and fn != 0:
                    fn >>= 1
                    sn >>= 1
        else:
            r = noeud(r, p)
        fn >>= 1
        sn >>= 1
    return sn == 0 and r.hex() == racine_hex
