# =====================================================================
#  pagerank.py  —  TOUT LE CALCUL DU PROJET
#  (les exemples, les matrices P et G, les 2 méthodes, le classement)
#
#  Lancer ce fichier seul :  python pagerank.py
#  -> il affiche les vérifications de l'Étape 5.
# =====================================================================

import numpy as np


# ---------------------------------------------------------------------
# 1) LES EXEMPLES DE SITES
#    Chaque site = une liste de pages + une liste de liens [départ, arrivée]
# ---------------------------------------------------------------------
EXEMPLES = {
    "Site d'université": {
        "pages": ["Accueil", "Formations", "Inscription", "Actualités", "Contact"],
        "liens": [
            ["Accueil", "Formations"], ["Accueil", "Inscription"], ["Accueil", "Contact"],
            ["Formations", "Accueil"], ["Formations", "Inscription"],
            ["Inscription", "Accueil"],
            ["Actualités", "Accueil"], ["Actualités", "Formations"],
            ["Contact", "Accueil"],
        ],
    },
    "Mini-web A-D (exemple du PDF)": {
        "pages": ["A", "B", "C", "D"],
        "liens": [["A", "B"], ["A", "C"], ["B", "C"], ["C", "A"], ["D", "C"]],
    },
    "3 pages (calcul à la main)": {
        "pages": ["X", "Y", "Z"],
        "liens": [["X", "Y"], ["X", "Z"], ["Y", "Z"], ["Z", "X"]],
    },
    "Cercle (vérification)": {
        "pages": ["P1", "P2", "P3", "P4", "P5"],
        "liens": [["P1", "P2"], ["P2", "P3"], ["P3", "P4"], ["P4", "P5"], ["P5", "P1"]],
    },
    "Page cul-de-sac": {
        "pages": ["Accueil", "Formations", "Inscription", "Contact", "Plan"],
        "liens": [
            ["Accueil", "Formations"], ["Accueil", "Inscription"], ["Accueil", "Contact"],
            ["Formations", "Accueil"], ["Inscription", "Accueil"],
            ["Contact", "Plan"],          # "Plan" n'a AUCUN lien sortant
        ],
    },
}


# ---------------------------------------------------------------------
# 2) LA MATRICE DE TRANSITION P
#    P[i][j] = chance d'aller de la page i vers la page j en un clic.
#    Une page avec k liens donne 1/k à chacun.
#    Une page sans lien (cul-de-sac) donne 1/n à toutes les pages.
# ---------------------------------------------------------------------
def matrice_transition(pages, liens):
    n = len(pages)
    P = np.zeros((n, n))                       # tableau n x n rempli de 0

    for i, page in enumerate(pages):
        # les pages vers lesquelles "page" fait un lien
        cibles = [arrivee for (depart, arrivee) in liens if depart == page]

        if len(cibles) > 0:
            for cible in cibles:
                j = pages.index(cible)
                P[i, j] = 1 / len(cibles)      # ex : 2 liens -> 0.5 chacun
        else:
            P[i, :] = 1 / n                    # cul-de-sac -> saut au hasard
    return P


# ---------------------------------------------------------------------
# 3) LA MATRICE GOOGLE G = d x P + (1 - d) / n
#    d = 0.85 : 85 % on suit un lien, 15 % on saute au hasard.
# ---------------------------------------------------------------------
def matrice_google(P, d):
    n = len(P)
    return d * P + (1 - d) / n


# ---------------------------------------------------------------------
# 4) MÉTHODE DES PUISSANCES (méthode 1)
#    On part de pi = (1/n, ..., 1/n) et on répète  pi = pi x G
#    jusqu'à ce que les scores ne bougent presque plus (écart < tol).
# ---------------------------------------------------------------------
def pagerank_puissances(G, tol=0.000001, max_iter=1000):
    n = len(G)
    pi = np.ones(n) / n                        # départ : même chance partout
    historique = [pi]                          # on garde chaque étape
    ecarts = []

    for tour in range(max_iter):
        nouveau = pi @ G                       # un "clic" : vecteur x matrice
        ecart = np.abs(nouveau - pi).sum()     # combien les scores ont bougé
        historique.append(nouveau)
        ecarts.append(ecart)
        pi = nouveau
        if ecart < tol:                        # presque plus de changement
            break

    return pi, historique, ecarts


# ---------------------------------------------------------------------
# 5) RÉSOLUTION DIRECTE DU SYSTÈME (méthode 2, pour vérifier)
#    On cherche pi tel que  pi = pi x G  et  somme(pi) = 1.
# ---------------------------------------------------------------------
def pagerank_systeme(G):
    n = len(G)
    A = G.T - np.eye(n)        # pi x G = pi   s'écrit   (G^T - I) pi = 0
    A[-1, :] = 1               # on remplace la dernière équation par : somme = 1
    b = np.zeros(n)
    b[-1] = 1
    pi = np.linalg.lstsq(A, b, rcond=None)[0]  # numpy résout le système
    return pi


# ---------------------------------------------------------------------
# 6) LE CLASSEMENT : du plus grand score au plus petit
# ---------------------------------------------------------------------
def classement(pages, pi):
    lignes = [[pages[i], pi[i]] for i in range(len(pages))]
    lignes.sort(key=lambda ligne: ligne[1], reverse=True)
    return lignes


# ---------------------------------------------------------------------
# 7) calculer() : fonction appelée par le site (server.py)
#    Elle fait tout et renvoie un dictionnaire facile à afficher.
# ---------------------------------------------------------------------
def calculer(pages, liens, d=0.85):
    # nettoyage : on enlève les liens vers soi-même et les doublons
    propres = []
    for depart, arrivee in liens:
        if depart != arrivee and depart in pages and arrivee in pages and [depart, arrivee] not in propres:
            propres.append([depart, arrivee])
    liens = propres

    if len(pages) == 0:
        raise ValueError("Ajoute au moins une page.")
    if not (0 <= d <= 1):
        raise ValueError("d doit être entre 0 et 1.")

    P = matrice_transition(pages, liens)
    G = matrice_google(P, d)
    pi, historique, ecarts = pagerank_puissances(G)
    pi_systeme = pagerank_systeme(G)

    return {
        "pages": pages,
        "liens": liens,
        "d": d,
        "pi": pi.tolist(),
        "classement": [[page, float(score)] for page, score in classement(pages, pi)],
        "iterations": len(ecarts),
        "historique": [etape.tolist() for etape in historique],
        "ecarts": [float(e) for e in ecarts],
        "P": P.tolist(),
        "G": G.tolist(),
        "pi_systeme": pi_systeme.tolist(),
        "somme": float(pi.sum()),
        "ecart_methodes": float(np.abs(pi - pi_systeme).max()),
        "entrants": {p: sum(1 for l in liens if l[1] == p) for p in pages},
        "sortants": {p: sum(1 for l in liens if l[0] == p) for p in pages},
    }


# ---------------------------------------------------------------------
# 8) VÉRIFICATIONS (Étape 5) : python pagerank.py
# ---------------------------------------------------------------------
if __name__ == "__main__":
    def ok(condition, texte):
        print(("  [OK]     " if condition else "  [ERREUR] ") + texte)

    print("Vérifications du programme PageRank\n")

    r = calculer(**EXEMPLES["Mini-web A-D (exemple du PDF)"])
    ok(abs(r["somme"] - 1) < 1e-9, f"La somme des scores vaut 1  ({r['somme']:.6f})")
    ok(np.allclose(np.array(r["P"]).sum(axis=1), 1), "Chaque ligne de P vaut 1")
    ok(np.allclose(np.array(r["G"]).sum(axis=1), 1), "Chaque ligne de G vaut 1")
    ok([round(x, 3) for x in r["pi"]] == [0.373, 0.196, 0.394, 0.038],
       "Mini-web : A 37,3 %  B 19,6 %  C 39,4 %  D 3,8 %  (comme le PDF)")
    ok(r["ecart_methodes"] < 0.00001, f"Méthode des puissances = méthode système (écart {r['ecart_methodes']:.1e})")

    r = calculer(**EXEMPLES["3 pages (calcul à la main)"])
    ok(np.allclose(r["historique"][1], [1 / 3, 0.575 / 3, 1.425 / 3]),
       "3 pages : pi1 = calcul à la main (0,3333 ; 0,1917 ; 0,4750)")

    r = calculer(**EXEMPLES["Cercle (vérification)"])
    ok(np.allclose(r["pi"], 0.2), "Cercle : toutes les pages ont le même score (20 %)")

    r = calculer(**EXEMPLES["Page cul-de-sac"])
    ok(np.allclose(r["P"][4], 0.2), "Cul-de-sac : la ligne de 'Plan' dans P vaut 1/n partout")

    print("\nClassement du site d'université (d = 0.85) :")
    r = calculer(**EXEMPLES["Site d'université"])
    for rang, (page, score) in enumerate(r["classement"], start=1):
        print(f"  {rang}. {page:12s} {score * 100:5.1f} %")
    print(f"  ({r['iterations']} itérations)")
