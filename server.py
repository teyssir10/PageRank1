# =====================================================================
#  server.py  —  LE PETIT SERVEUR QUI RELIE LA PAGE WEB AU CALCUL
#
#  Lancer :  python server.py
#  Puis le navigateur s'ouvre tout seul sur http://localhost:8000
#
#  Il fait 3 choses :
#    1. envoyer les fichiers du site (index.html, style.css, script.js)
#    2. GET  /exemples  -> envoyer la liste des exemples
#    3. POST /calcul    -> recevoir pages + liens + d, calculer, renvoyer le résultat
# =====================================================================

import json
import os
import webbrowser
from http.server import HTTPServer, SimpleHTTPRequestHandler

from pagerank import EXEMPLES, calculer

DOSSIER = os.path.dirname(os.path.abspath(__file__))   # le dossier du projet
PORT = 8000


class Serveur(SimpleHTTPRequestHandler):

    def __init__(self, *args, **kwargs):
        # les fichiers du site sont cherchés dans le dossier du projet
        super().__init__(*args, directory=DOSSIER, **kwargs)

    # --- quand le navigateur DEMANDE quelque chose (GET) ---
    def do_GET(self):
        if self.path == "/exemples":
            self.envoyer_json(EXEMPLES)
        else:
            super().do_GET()               # index.html, style.css, script.js

    # --- quand le navigateur ENVOIE des données (POST) ---
    def do_POST(self):
        if self.path != "/calcul":
            return self.envoyer_json({"erreur": "Adresse inconnue"}, 404)

        taille = int(self.headers["Content-Length"])
        donnees = json.loads(self.rfile.read(taille))       # texte JSON -> dictionnaire Python
        try:
            resultat = calculer(donnees["pages"], donnees["liens"], float(donnees["d"]))
            self.envoyer_json(resultat)
        except Exception as erreur:
            self.envoyer_json({"erreur": str(erreur)}, 400)

    # --- envoyer une réponse en JSON ---
    def envoyer_json(self, objet, code=200):
        texte = json.dumps(objet, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(texte)))
        self.end_headers()
        self.wfile.write(texte)

    def log_message(self, *args):
        pass                               # pas de messages à chaque requête


if __name__ == "__main__":
    adresse = f"http://localhost:{PORT}"
    print(f"Site PageRank lancé sur {adresse}")
    print("Pour arrêter : Ctrl + C")
    webbrowser.open(adresse)
    HTTPServer(("localhost", PORT), Serveur).serve_forever()
