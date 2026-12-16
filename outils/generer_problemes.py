# -*- coding: utf-8 -*-
"""Génère les fichiers de problèmes (.nools) et la liste des problèmes.
Usage : python3 outils/generer_problemes.py   (depuis le dossier PianoTuteur)
Pour ajouter un problème, ajoutez une ligne dans une des trois listes."""
import json, os

ICI = os.path.dirname(os.path.abspath(__file__))
MODELE = os.path.join(ICI, "..", "CognitiveModel")

# tonalités d'église : Do, Sol, Fa, Ré, Si bémol, Mi bémol (+ La, Mi, Réb)
GAMMES = ["Do", "Sol", "Fa", "Ré", "Sib", "La", "Mib", "Mi", "Réb"]

# (tonalité, degré)
ACCORDS = [("Do", 1), ("Do", 4), ("Do", 5), ("Do", 6), ("Do", 2), ("Do", 3),
           ("Sol", 6), ("Sol", 2), ("Fa", 4), ("Ré", 6), ("Do", 7), ("Sib", 2),
           ("La", 4), ("Mi", 5), ("Mib", 3)]

# (départ, arrivée, progression en degrés)
TRANSPOSITIONS = [("Do", "Ré", "1-6-4-5"), ("Do", "Sol", "1-4-5-1"), ("Do", "Fa", "1-6-2-5"),
                  ("Sol", "Sib", "1-5-6-4"), ("Do", "Mib", "1-4-6-5")]

ROMAINS = {1: "I", 2: "ii", 3: "iii", 4: "IV", 5: "V", 6: "vi", 7: "vii°"}


def ident(s):
    return (s.replace("é", "e").replace("#", "d").replace("ib", "ib").lower())


def ecrire(nom, type_, tonique, degre, cible, progression, consigne):
    contenu = f'''// Problème généré par outils/generer_problemes.py — ne pas modifier à la main
import("competences_{type_}.nools");
import("regles.nools");

global TYPE = "{type_}";
global TONIQUE = "{tonique}";
global DEGRE = {degre};
global CIBLE = "{cible}";
global PROGRESSION = "{progression}";
global CONSIGNE = "{consigne}";
'''
    with open(os.path.join(MODELE, nom), "w", encoding="utf-8") as f:
        f.write(contenu)


liste = []
for t in GAMMES:
    nom = f"gamme_{ident(t)}.nools"
    c = f"Construis la gamme de {t} majeur. Le degré 1 ({t}) est donné."
    ecrire(nom, "gamme", t, 0, "", "", c)
    liste.append({"fichier": nom, "interface": "gamme.html", "consigne": c, "tonique": t})

for t, d in ACCORDS:
    nom = f"accord_{ident(t)}_{d}.nools"
    c = f"Construis l'accord du degré {d} ({ROMAINS[d]}) dans la tonalité de {t} majeur."
    ecrire(nom, "accord", t, d, "", "", c)
    liste.append({"fichier": nom, "interface": "accord.html", "consigne": c, "tonique": t, "degre": d})

for a, b, prog in TRANSPOSITIONS:
    nom = f"transposition_{ident(a)}_{ident(b)}.nools"
    c = f"Transpose la grille {prog} de {a} majeur vers {b} majeur."
    ecrire(nom, "transposition", a, 0, b, prog, c)
    liste.append({"fichier": nom, "interface": "transposition.html", "consigne": c,
                  "tonique": a, "cible": b, "progression": prog})

with open(os.path.join(ICI, "..", "HTML", "problemes.json"), "w", encoding="utf-8") as f:
    json.dump(liste, f, ensure_ascii=False, indent=1)
print(len(liste), "problèmes générés")
