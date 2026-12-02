"""Lab A3, défi — un historique simulé de 60 jours, avec des anomalies connues (FOURNI).

Votre propre historique (exporter_historique.py) ne compte que quelques dizaines de transactions :
trop peu pour une forêt d'isolement. Ce script fabrique un historique réaliste, dans le même format,
et y injecte trois familles d'anomalies dont il garde la liste dans un fichier séparé (la vérité terrain).

Usage :  python injecter.py [--graine 2026] [--ajouter historique_sante.csv]
Produit : historique_simule.csv et verite_terrain.csv
"""
import argparse
import csv
import datetime as dt
import random

CHAMPS = ["bloc", "transaction", "horodatage", "msp", "identite", "chaincode", "fonction", "lot", "validite"]
DEBUT = dt.datetime(2026, 9, 1, tzinfo=dt.timezone.utc)
AGENTS = [f"agent{i}@org1.example.com" for i in range(1, 7)]
INSPECTEURS = ["inspecteur1@org2.example.com", "inspecteur2@org2.example.com"]
DESTINATIONS = ["CentraleMSP"] * 6 + ["PharmacieMSP"] * 3 + ["HopitalMSP"]


def heure_ouvree(r: random.Random, jour: dt.datetime) -> dt.datetime:
    return jour + dt.timedelta(hours=r.uniform(8, 18))


def generer(graine: int):
    r = random.Random(graine)
    tx, anomalies, numero = [], [], 0

    def ajouter(t, msp, ident, fonction, lot, validite="VALID", anomalie=None):
        nonlocal numero
        numero += 1
        tid = f"{r.getrandbits(256):064x}"
        tx.append({"horodatage": t, "msp": msp, "identite": ident, "chaincode": "lots", "fonction": fonction,
                   "lot": lot, "validite": validite, "transaction": tid})
        if anomalie:
            anomalies.append({"transaction": tid, "famille": anomalie})

    # --- activité normale : créations en heures ouvrées, transferts quelques jours après, quelques rappels
    n_lot = 0
    for j in range(60):
        jour = DEBUT + dt.timedelta(days=j)
        if jour.weekday() == 6:          # dimanche : pas d'activité
            continue
        for _ in range(r.randint(15, 30)):
            n_lot += 1
            lot = f"LOT-2026-{n_lot:05d}"
            t = heure_ouvree(r, jour)
            ajouter(t, "Org1MSP", r.choice(AGENTS), "CreerLot", lot)
            t2 = heure_ouvree(r, jour + dt.timedelta(days=r.randint(1, 10)))
            ajouter(t2, "Org1MSP", r.choice(AGENTS), "TransfererLot", lot)
            if r.random() < 0.03:
                ajouter(heure_ouvree(r, jour + dt.timedelta(days=r.randint(2, 20))), "Org2MSP",
                        r.choice(INSPECTEURS), "RappelerLot", lot)
            if r.random() < 0.01:        # rares échecs légitimes (erreur de saisie, conflit)
                ajouter(t2 + dt.timedelta(seconds=30), "Org1MSP", r.choice(AGENTS), "TransfererLot", lot,
                        "MVCC_READ_CONFLICT")

    # --- famille 1 : rafale nocturne de créations par un agent inhabituel
    nuit = DEBUT + dt.timedelta(days=37, hours=1)
    for k in range(40):
        n_lot += 1
        ajouter(nuit + dt.timedelta(minutes=3 * k + r.random()), "Org1MSP", "agent7@org1.example.com",
                "CreerLot", f"LOT-2026-{n_lot:05d}", anomalie="rafale_nocturne")
    # --- famille 2 : transferts immédiats après création (blanchiment de lots ?)
    for k in range(15):
        n_lot += 1
        lot = f"LOT-2026-{n_lot:05d}"
        t = heure_ouvree(r, DEBUT + dt.timedelta(days=r.randint(10, 55)))
        ajouter(t, "Org1MSP", "agent3@org1.example.com", "CreerLot", lot)
        ajouter(t + dt.timedelta(seconds=r.randint(20, 90)), "Org1MSP", "agent3@org1.example.com",
                "TransfererLot", lot, anomalie="transfert_immediat")
    # --- famille 3 : transferts vers un détenteur inconnu jusque-là
    for k in range(10):
        lot = f"LOT-2026-{r.randint(1, n_lot):05d}"
        t = heure_ouvree(r, DEBUT + dt.timedelta(days=r.randint(20, 58)))
        ajouter(t, "Org1MSP", r.choice(AGENTS), "TransfererLot", lot, anomalie="detenteur_inhabituel")
        tx[-1]["lot"] = lot
        tx[-1]["destination"] = "InconnuMSP"

    tx.sort(key=lambda x: x["horodatage"])
    for i, x in enumerate(tx):
        x["bloc"] = 100 + i // 5
        x["horodatage"] = x["horodatage"].isoformat().replace("+00:00", "Z")
        x.setdefault("destination", r.choice(DESTINATIONS) if x["fonction"] == "TransfererLot" else "")
    return tx, anomalies


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--graine", type=int, default=2026)
    p.add_argument("--ajouter", help="votre export réel, ajouté à la fin (sans étiquette d'anomalie)")
    a = p.parse_args()
    tx, anomalies = generer(a.graine)
    if a.ajouter:
        with open(a.ajouter, encoding="utf-8") as f:
            reels = [l for l in csv.DictReader(f) if l["chaincode"] == "lots"]
        tx.extend(reels)
    with open("historique_simule.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=CHAMPS + ["destination"])
        w.writeheader()
        w.writerows(tx)
    with open("verite_terrain.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["transaction", "famille"])
        w.writeheader()
        w.writerows(anomalies)
    print(f"{len(tx)} transactions, dont {len(anomalies)} anomalies injectées → historique_simule.csv, verite_terrain.csv")


if __name__ == "__main__":
    main()
