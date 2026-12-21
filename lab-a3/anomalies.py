"""Lab A3, défi — détecter des anomalies dans l'historique avec une forêt d'isolement (SQUELETTE À COMPLÉTER)."""
import sys

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest


def caracteristiques(df: pd.DataFrame):
    """Renvoie le couple (df, f) :
    - df : l'historique, avec une colonne « t » (horodatage converti en datetime UTC), trié par t, index 0..n-1 ;
    - f  : un DataFrame de caractéristiques NUMÉRIQUES, une ligne par transaction, même index que df.
    Idées (support, §3.7) : heure (sin, cos), jour, activité de l'identité dans l'heure glissante, rareté de
    l'identité, délai entre création et transfert d'un lot, rareté de la destination, validité, fonction."""

    df = df.copy()
    df["t"] = pd.to_datetime(df["horodatage"], utc=True)
    df = df.sort_values("t").reset_index(drop=True)
    f = pd.DataFrame(index=df.index)

    # heure en sinus et cosinus, jour de la semaine
    h = df["t"].dt.hour + df["t"].dt.minute / 60
    f["heure_sin"] = np.sin(2 * np.pi * h / 24)
    f["heure_cos"] = np.cos(2 * np.pi * h / 24)
    f["jour"] = df["t"].dt.dayofweek

    # activité de l'identité dans l'heure glissante, et rareté de l'identité
    activite = pd.Series(0.0, index=df.index)
    for _, g in df.groupby("identite"):
        activite.loc[g.index] = pd.Series(1.0, index=pd.DatetimeIndex(g["t"])).rolling("1h").count().to_numpy()
    f["activite_1h"] = activite
    f["rarete_identite"] = 1 / df.groupby("identite")["identite"].transform("count")

    # délai (en heures, plafonné) entre la création du lot et son transfert
    PLAFOND = 72.0
    creation = df[df["fonction"] == "CreerLot"].groupby("lot")["t"].min()
    delai = (df["t"] - df["lot"].map(creation)).dt.total_seconds() / 3600
    est_transfert = df["fonction"] == "TransfererLot"
    f["delai_creation_h"] = delai.where(est_transfert).fillna(PLAFOND).clip(upper=PLAFOND)

    # rareté de la destination (transferts seulement)
    effectifs = df.loc[est_transfert, "destination"].value_counts()
    f["rarete_destination"] = (1 / df["destination"].map(effectifs)).where(est_transfert, 0).fillna(0)

    # validité et fonction
    f["invalide"] = (df["validite"] != "VALID").astype(int)
    f = pd.concat([f, pd.get_dummies(df["fonction"], prefix="fn").astype(int)], axis=1)
    return df, f


def main(historique="historique_simule.csv", verite="verite_terrain.csv", part=0.05) -> None:
    df, f = caracteristiques(pd.read_csv(historique))
    foret = IsolationForest(n_estimators=300, contamination=part, random_state=0).fit(f)
    df["score"] = -foret.score_samples(f)               # plus haut = plus anormal
    k = int(len(df) * part)
    haut = df.nlargest(k, "score")
    v = pd.read_csv(verite)
    vrais = set(v["transaction"])
    trouves = haut["transaction"].isin(vrais)
    print(f"{len(df)} transactions, {len(vrais)} anomalies injectées ; on examine les {k} scores les plus hauts")
    print(f"anomalies retrouvées : {trouves.sum()} / {len(vrais)}  (rappel {trouves.sum() / len(vrais):.0%})")
    print(f"transactions normales parmi les {k} : {(~trouves).sum()}  (précision {trouves.mean():.0%})")
    par_famille = v.assign(trouvee=v["transaction"].isin(haut["transaction"])).groupby("famille")["trouvee"].agg(["sum", "count"])
    print(par_famille.to_string())
    print("\nles 5 transactions normales les mieux classées (faux positifs à expliquer) :")
    print(haut[~trouves].head(5)[["horodatage", "identite", "fonction", "lot", "validite", "score"]].to_string(index=False))


if __name__ == "__main__":
    main(*sys.argv[1:])
