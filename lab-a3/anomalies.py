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
    # À COMPLÉTER
    raise NotImplementedError("caracteristiques : à compléter")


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
