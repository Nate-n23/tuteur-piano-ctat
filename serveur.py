#!/usr/bin/env python3
"""Serveur local du tuteur.  Usage : python3 serveur.py [port]   (port 8000 par défaut)

1. Pas de cache navigateur : chaque rechargement voit la dernière version des fichiers.
2. CTAT hors ligne : les pages chargent CTAT depuis HTML/lib/. Si un fichier n'y est pas
   encore, le serveur le télécharge une fois depuis le serveur de CTAT (CMU), l'enregistre
   dans HTML/lib/ puis le sert. Après une utilisation avec internet, le tuteur marche sans.
   HTML/lib/ n'est pas versionné (.gitignore) : CTAT reste téléchargé depuis CMU."""
import http.server, os, sys, urllib.parse, urllib.request

RACINE = os.path.dirname(os.path.abspath(__file__))
LIB = os.path.join(RACINE, "HTML", "lib")
CDN = os.environ.get("CTAT_CDN", "https://cdn.ctat.cs.cmu.edu/releases/latest/")

class Tuteur(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _preparer_lib(self):
        chemin = urllib.parse.unquote(urllib.parse.urlparse(self.path).path)
        if not chemin.startswith("/HTML/lib/"):
            return True
        relatif = chemin[len("/HTML/lib/"):]
        local = os.path.normpath(os.path.join(LIB, relatif))
        if not local.startswith(LIB + os.sep) or os.path.isfile(local):
            return True
        try:
            with urllib.request.urlopen(CDN + urllib.parse.quote(relatif), timeout=30) as r:
                donnees = r.read()
        except Exception as e:
            self.send_error(404, "CTAT : %s absent de HTML/lib/ et téléchargement impossible (%s)" % (relatif, e))
            return False
        os.makedirs(os.path.dirname(local), exist_ok=True)
        tmp = local + ".part"
        with open(tmp, "wb") as f:
            f.write(donnees)
        os.replace(tmp, local)
        print("  CTAT enregistré pour le hors-ligne : HTML/lib/" + relatif, flush=True)
        return True

    def do_GET(self):
        if self._preparer_lib():
            super().do_GET()

    def do_HEAD(self):
        if self._preparer_lib():
            super().do_HEAD()

    def log_message(self, *args):
        pass   # journal silencieux : seuls les téléchargements CTAT et les erreurs s'affichent

os.chdir(RACINE)
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
n = sum(len(f) for _, _, f in os.walk(LIB)) if os.path.isdir(LIB) else 0
print("Tuteur de piano : http://localhost:%d/HTML/index.html   (Ctrl+C pour arrêter)" % port)
print("CTAT : %d fichier(s) déjà en local dans HTML/lib/" % n, flush=True)
http.server.ThreadingHTTPServer(("", port), Tuteur).serve_forever()
