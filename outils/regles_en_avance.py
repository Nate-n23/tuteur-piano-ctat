# -*- coding: utf-8 -*-
"""Génère les règles « en avance » de CognitiveModel/regles.nools.

Principe :
- une règle correcte (ex. AccordQuinte) ne s'applique qu'à la PREMIÈRE case non remplie :
  c'est elle qui donne les indices, dans l'ordre logique ;
- sa copie « EnAvance » (salience 9, sans indices) accepte la même réponse quand l'élève
  remplit une case plus loin alors qu'une case précédente est encore vide ;
- les règles « Bug » s'appliquent à n'importe quelle case non remplie.

À relancer après toute modification d'une règle correcte :
    python3 outils/regles_en_avance.py
"""
import os, re

ICI = os.path.dirname(os.path.abspath(__file__))
MODELE = os.path.join(ICI, "..", "CognitiveModel")
FICHIER = os.path.join(MODELE, "regles.nools")
DEBUT = "// ===== RÈGLES « EN AVANCE » : générées par outils/regles_en_avance.py, ne pas modifier à la main ====="

src = open(FICHIER, encoding="utf-8").read()
src = src.split(DEBUT)[0].rstrip() + "\n"

BLOC = re.compile(r"^rule (\w+) \{\n.*?^\}\n", re.S | re.M)
AVANT = re.compile(r'^\s*avant: Case avant\.genre === "(\w+)" && avant\.faite && avant\.rang === k - 1;\n', re.M)
PAS_AVANT = re.compile(r'^(\s*)not\(autre: Case autre\.genre === "(\w+)" && !autre\.faite && autre\.rang < k\);\n', re.M)
SPECIALES = {"bootstrap", "Termine"}


def convertir(m):
    nom, bloc = m.group(1), m.group(0)
    if nom in SPECIALES:
        return bloc
    if nom.startswith("Bug"):
        return AVANT.sub("", bloc)        # une erreur est reconnue sur n'importe quelle case
    return AVANT.sub(lambda a: f'        not(autre: Case autre.genre === "{a.group(1)}" && !autre.faite && autre.rang < k);\n', bloc)


src = BLOC.sub(convertir, src)

generees = []
for m in BLOC.finditer(src):
    nom, bloc = m.group(1), m.group(0)
    if nom in SPECIALES or nom.startswith("Bug") or not PAS_AVANT.search(bloc):
        continue
    copie = bloc.replace(f"rule {nom} {{", f"rule {nom}EnAvance {{", 1)
    copie = copie.replace("salience: 10;", "salience: 9;", 1)
    copie = PAS_AVANT.sub(lambda a: f'{a.group(1)}autre: Case autre.genre === "{a.group(2)}" && !autre.faite && autre.rang < k;\n', copie)
    copie = re.sub(r"^\s*assert\(new Hint\(.*\)\);\n", "", copie, flags=re.M)
    generees.append((nom, copie))

with open(FICHIER, "w", encoding="utf-8") as f:
    f.write(src + "\n" + DEBUT + "\n// Même vérification que la règle correcte, pour une case remplie avant une case précédente.\n\n"
            + "\n".join(c for _, c in generees))

# Compétences : la règle « EnAvance » crédite la même compétence que la règle correcte
for fc in sorted(os.listdir(MODELE)):
    if not fc.startswith("competences_"):
        continue
    chemin = os.path.join(MODELE, fc)
    texte = open(chemin, encoding="utf-8").read()
    texte = re.sub(r",\s*\{skillName:[^{}]*ruleName: \"\w+EnAvance\"[^{}]*\}", "", texte)
    ajouts = []
    for e in re.findall(r"\{skillName:[^{}]*\}", texte):
        regle = re.search(r'ruleName: "(\w+)"', e).group(1)
        ajouts.append(e.replace(f'ruleName: "{regle}"', f'ruleName: "{regle}EnAvance"'))
    texte = re.sub(r"\n\];\s*$", ",\n    " + ",\n    ".join(ajouts) + "\n];\n", texte)
    open(chemin, "w", encoding="utf-8").write(texte)

print(len(generees), "règles « en avance » générées :", ", ".join(n for n, _ in generees))
