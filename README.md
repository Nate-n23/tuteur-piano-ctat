# Tuteur de piano d'église — STI construit avec CTAT (traçage de modèle)

Système tuteur intelligent, utilisable seul, qui enseigne les bases harmoniques du piano en
trois parcours : construire une gamme majeure, construire l'accord d'un degré, transposer
une grille par les degrés. Chaque parcours commence par une leçon, puis propose des exercices.
Le tuteur suit l'élève pas à pas avec un **modèle cognitif à base de règles** (traçage de
modèle, moteur Nools de CTAT) : il reconnaît chaque bonne étape, diagnostique les erreurs
typiques, donne des indices gradués et suit la maîtrise de 8 compétences.

## 1. Contenu du dossier

```
PianoTuteur/
├── HTML/                     module Interface
│   ├── gamme.html            problème « gamme »
│   ├── accord.html           problème « accord d'un degré »
│   ├── transposition.html    problème « transposition »
│   ├── index.html            accueil : 3 parcours (leçon, puis exercices)
│   ├── lecon_gamme.html, lecon_accords.html, lecon_transposition.html   leçons avec écoute
│   ├── piano.js / piano.css  clavier, son, affichage de la consigne
│   └── problemes.json        liste générée des problèmes
├── CognitiveModel/           modules Expert, Apprenant et Tuteur
│   ├── types.nools           types de faits (StudentValues, Hint, Probleme, Case…)
│   ├── theorie.nools         connaissances musicales (fonctions)
│   ├── regles.nools          règles correctes, règles « bug », indices
│   ├── competences_*.nools   compétences suivies (une liste par type de problème)
│   └── gamme_*.nools, accord_*.nools, transposition_*.nools   les 29 problèmes
├── outils/generer_problemes.py   régénère les problèmes (ajouter une ligne = un problème)
├── tuto/                     mini-tuteur d'addition posée : solution du tutoriel CTAT
│                             (http://localhost:8000/tuto/addition.html?question_file=addition_1.nools)
├── outils/regles_en_avance.py   génère les règles « en avance » (cases remplies dans le désordre)
└── tests/                    tests hors CTAT (Node.js)
```

## 2. Les quatre modules

### Module expert (CognitiveModel/theorie.nools + regles.nools)
Mémoire de travail : un fait `Probleme` (type, tonalité, degré, tonalité cible) et un fait
`Case` par case de l'interface (nom, rang, degré, faite ou non). Chaque règle correcte prédit
la réponse de l'élève à partir de la théorie, pas d'une liste de réponses : le même modèle
sert pour toutes les tonalités et tous les degrés.

| Règle correcte | Ce qu'elle sait faire | Compétence |
|---|---|---|
| GammeNoteApresTon | degré suivant = degré précédent + 1 ton, lettre suivante | gamme_ton |
| GammeNoteApresDemiTon | entre les degrés 3 et 4 : + ½ ton | gamme_demi_ton |
| AccordFondamentale | note du degré demandé dans la gamme | accord_fondamentale |
| AccordTierce | note située 2 degrés plus haut, dans la gamme | accord_tierce |
| AccordQuinte | note située 4 degrés plus haut, dans la gamme | accord_quinte |
| AccordQualite | majeur / mineur / diminué selon les demi-tons | accord_qualite |
| AccordNom | fondamentale + suffixe (« m », « dim ») | accord_nom |
| TranspositionAccord | même degré, même qualité, dans la tonalité cible | transposition |

| Règle « bug » | Erreur reconnue | Message |
|---|---|---|
| BugTonAuLieuDuDemiTon | un ton entre 3 et 4 (Si au lieu de Si♭ en Fa) | rappelle T-T-½ |
| BugDemiTonAuLieuDuTon | un demi-ton là où il faut un ton (Fa au lieu de Fa# en Ré) | rappelle le ton entier |
| BugGammeEnharmonie | bonne touche, mauvais nom (La# au lieu de Si♭) | une lettre par degré |
| BugGammeAlterationOubliee | bonne lettre, mauvaise altération | recompter les demi-tons |
| BugFondamentaleDecalee | degré décalé de 1 | la tonique est le degré 1 |
| BugTierceHorsGamme | tierce majeure/mineure prise hors de la gamme (Do# pour Lam) | rester dans la gamme |
| BugTierceSeconde | note voisine au lieu de la tierce | sauter une note |
| BugQuinteJuste | quinte juste sur le degré 7 (Fa# pour Si dim) | quinte diminuée |
| BugMauvaiseQualite | majeur au lieu de mineur, etc. | nombre de demi-tons de la tierce |
| BugNomSansQualite | « La » au lieu de « Lam » | le nom dit la qualité |
| BugPasTranspose | accord de la tonalité de départ | même degré, autre gamme |
| BugTranspositionQualitePerdue | bonne fondamentale, qualité perdue | le degré garde sa qualité |

### Module apprenant (competences_gamme / _accord / _transposition.nools)
8 compétences, chacune liée à une règle correcte. CTAT met à jour la probabilité de maîtrise
de chaque compétence à chaque tentative (knowledge tracing bayésien) et l'affiche dans la
fenêtre des compétences (`CTATSkillWindow`). Dans TutorShop, un ensemble de problèmes peut
s'arrêter quand toutes les compétences sont maîtrisées (pédagogie de maîtrise).

### Module tuteur (dans chaque règle de regles.nools)
- 3 niveaux d'indices par étape : une question qui oriente, la méthode avec les notes
  concrètes, puis la réponse (indice final). Cela applique l'étayage, puis son retrait.
- Rétroaction immédiate : chaque saisie est jugée juste ou fausse dès qu'elle est validée.
- Messages d'erreur ciblés produits par les règles « bug ».
- Progression : gamme, puis accords, puis transposition ; dans chaque parcours, des
  tonalités de plus en plus altérées (Do, Sol, Fa, puis Ré, Si♭, Mi♭).

### Module interface (HTML/)
Composants CTAT (`CTATTextInput`, `CTATComboBox`, `CTATHintButton`, `CTATHintWindow`,
`CTATSkillWindow`, `CTATDoneButton`) et un clavier de 2 octaves dessiné en JavaScript : un clic
joue la note ; le mode de saisie optionnel permet aussi de remplir au clavier la case de note
active. Les notes écrites par l'élève s'allument et le bouton « Écouter ma réponse » fait entendre
la gamme, l'accord ou la grille. Le clavier ne fait pas partie du traçage : seules les cases sont évaluées.

## 3. Lancer le tuteur

Sous Linux : `./lancer.sh` (ouvre le navigateur sur la page d'accueil).
Sous Windows ou macOS : `python serveur.py` dans le dossier `PianoTuteur`, puis ouvrir
`http://localhost:8000/HTML/index.html`.

Toujours passer par `serveur.py` (pas par `python -m http.server`) :
- il empêche le navigateur de garder d'anciennes versions des fichiers en cache ;
- il rend CTAT disponible **hors ligne**. Les pages chargent CTAT depuis `HTML/lib/`. Quand un
  fichier n'y est pas encore, le serveur le télécharge une fois depuis
  `https://cdn.ctat.cs.cmu.edu/releases/latest/` et l'enregistre. Il suffit donc d'ouvrir une
  fois chaque type d'exercice avec internet (cliquer aussi sur Hint et Done) ; ensuite le
  tuteur marche sans connexion. `HTML/lib/` n'est pas versionné : CTAT est gratuit pour
  l'usage académique, mais on ne le redistribue pas dans un dépôt public.

Chaque lien d'exercice a la forme `gamme.html?question_file=../CognitiveModel/gamme_fa.nools` :
c'est ce paramètre qui indique à CTAT le modèle à charger (format de la documentation du
traceur Nools).

Pour TutorShop : zipper le paquet (HTML avec `lib/`, CognitiveModel) et créer un ensemble de
problèmes avec les 29 fichiers .nools, dans l'ordre de `problemes.json`.

## 4. Tester

```
npm install
npx playwright install chromium
npm test                       # théorie, règles Nools, tutoriel et tests UI Chromium
```
`simuler.js` utilise un petit traceur maison qui imite `checkSAI`, `backtrack`, les indices et
les messages. Il vérifie la syntaxe des fichiers et la logique des règles. `test_ui.js` lance
le serveur local et vérifie les interactions CTAT réelles dans Chromium. Au premier lancement,
le serveur peut avoir besoin d'internet pour télécharger les composants CTAT manquants dans
`HTML/lib/`.

## 5. Règles d'écriture du modèle (à respecter pour toute nouvelle règle)

1. **Chaque branche réussie se termine par `halt()`**, après `modify(...)` pour une règle correcte et après
   `setSuccessOrBugMsg(...)` pour une règle « bug ». Sans `halt()`, le traceur de CTAT restaure l'état
   précédent quand l'agenda se vide : la case devient verte, mais la suivante est refusée.
2. Chaque branche ratée appelle `backtrack()`. Le retour arrière est activé dans la règle `bootstrap`
   avec `setProblemAttribute("use_backtracking", true)` (il est désactivé par défaut dans CTAT).
3. Les indices sont des `Hint` déclarés **avant** `checkSAI`, du plus vague au plus précis.
   Un comparateur passé à `checkSAI` remplace **toute** la comparaison de CTAT (case, action et réponse) :
   il doit commencer par `memeCase(s, t)`, sinon une bonne réponse écrite dans une autre case est acceptée.
4. **L'élève peut remplir les cases dans le désordre.** Chaque règle correcte ne vise que la première case
   vide (c'est elle qui donne les indices) ; sa copie « EnAvance », générée par `outils/regles_en_avance.py`,
   accepte une bonne réponse dans une case plus loin, sans indice. Après avoir modifié une règle correcte,
   relancer `python3 outils/regles_en_avance.py`. Les règles « bug » ne dépendent pas de l'ordre.
5. Après toute modification : `node tests/simuler.js`, puis rechargement du navigateur avec Ctrl+Maj+R.

## 6. Déboguer dans le navigateur

Dans la console (F12) d'une page du tuteur :
- `setTracerLogFlags("sai_check", "fire", "backtrack")` : affiche chaque règle déclenchée et chaque comparaison ;
- `printFacts()` : la mémoire de travail (les cases faites ou non) ;
- `printAgenda()`, `whyNot("GammeNoteApresTon")` : pourquoi une règle ne se déclenche pas ;
- `printConflictTree()` : l'arbre des essais du dernier pas.

## 7. Points à vérifier au premier essai dans CTAT

Ces points suivent la documentation du traceur Nools, mais n'ont pas pu être essayés dans
CTAT lui-même :
- **Bouton Terminé** : `ENTREE_BOUTON = "don't_care"` dans regles.nools accepte la valeur envoyée
  par le bouton, quelle qu'elle soit.
- **Indices** : les indices sont déclarés avec `assert(new Hint(...))` avant `checkSAI`.
  Vérifier qu'ils s'affichent dans l'ordre 1, 2, 3.
- **Composants** : si les cases n'apparaissent pas, créer l'interface avec l'éditeur HTML de
  CTAT en gardant exactement les mêmes id (`deg2`…`deg7`, `fond`, `tierce`, `quinte`,
  `qualite`, `nom`, `acc1`…`acc4`, `done`).
- Outils de débogage dans la console : `printFacts()`, `printAgenda()`, `whyNot("NomDeRègle")`.

## 8. Ajouter des problèmes
Modifier les listes `GAMMES`, `ACCORDS` ou `TRANSPOSITIONS` dans
`outils/generer_problemes.py`, puis lancer `python3 outils/generer_problemes.py`.
Aucune règle n'est à modifier : le modèle expert calcule les réponses de toute tonalité.

## 9. Pages de leçon

Les leçons (`lecon_*.html`) sont de simples pages HTML, sans CTAT. `piano.js` met à disposition :
- `Piano.jouerNotes(["Do","Ré","Mi"])` : notes l'une après l'autre ;
- `Piano.jouerNotes(["Do","Mi","Sol"], "accord")` : notes ensemble ;
- `Piano.jouerGrille(["Do","Lam","Fa","Sol"])` : suite d'accords ;
- `Piano.montrer(["Fa#"])` : allume des touches sans les jouer.

Exemple : `<button class="bouton" onclick="Piano.jouerNotes(['Do','Mi','Sol'],'accord')">▶ Écouter</button>`
