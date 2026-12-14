#!/usr/bin/env python3
"""Serveur local du tuteur : comme « python3 -m http.server », mais le navigateur
ne garde rien en cache. Chaque rechargement voit donc la dernière version des fichiers.
Usage : python3 serveur.py [port]   (port 8000 par défaut)"""
import http.server, os, sys

class SansCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

os.chdir(os.path.dirname(os.path.abspath(__file__)))
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
print(f"Tuteur de piano : http://localhost:{port}/HTML/index.html   (Ctrl+C pour arrêter)")
http.server.ThreadingHTTPServer(("", port), SansCache).serve_forever()
