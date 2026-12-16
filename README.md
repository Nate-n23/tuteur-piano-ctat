# Tuteur de piano d'église — STI construit avec CTAT (traçage de modèle)

Système tuteur intelligent, utilisable seul, qui enseigne les bases harmoniques du piano.
**Public visé : débutants complets**, sans aucune connaissance musicale. Une leçon 0 donne les
bases (clavier, ton et demi-ton, gamme, degré), puis trois parcours : construire une gamme
majeure, construire l'accord d'un degré, transposer une grille par les degrés. Chaque parcours
commence par une leçon (avec questions « Je vérifie » corrigées), puis propose des exercices.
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
│   ├── index.html            accueil : public visé, parcours en 4 étapes, progression, reprise
│   ├── lecon_bases.html      leçon 0 pour débutants complets, avec le lexique
│   ├── lecon_gamme.html, lecon_accords.html, lecon_transposition.html   leçons avec écoute
│   ├── piano.js / piano.css  clavier, son, consigne, lexique (infobulles), questions « Je vérifie »
│   └── problemes.json        liste générée des problèmes
├── CognitiveModel/           modules Expert, Apprenant et Tuteur
│   ├── types.nools           types de faits (StudentValues, Hint, Probleme, Case…)
│   ├── theorie.nools         connaissances musicales (fonctions) et messages d'orientation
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

**Orientation de dernier recours.** Si aucune règle correcte ni aucune erreur typique ne
correspond, une règle `Bug…Orientation` (salience 2, la plus basse) répond quand même : son
message est calculé à partir de la saisie de l'élève par les fonctions `orientation…` de
`theorie.nools` (note illisible, note hors de la gamme avec ses altérations, note de l'accord
mise dans la mauvaise case, autre degré de la gamme…), sans donner la réponse. `BugTermineTropTot`
explique pourquoi Done est refusé tant qu'il reste des cases. Toutes les règles « bug » font
`modify(c, "erreurs", …)` : sinon CTAT ne redonne pas de message à la 2ᵉ erreur sur la même case.
`node tests/couverture_erreurs.js` essaie toutes les saisies fausses plausibles de tous les
problèmes (≈ 9 200, quelques minutes) et compte celles qui restent sans message.

### Module apprenant (competences_gamme / _accord / _transposition.nools)
8 compétences, chacune liée à une règle correcte. CTAT met à jour la probabilité de maîtrise
de chaque compétence à chaque tentative (knowledge tracing bayésien) et l'affiche dans la
fenêtre des compétences (`CTATSkillWindow`). Dans TutorShop, un ensemble de problèmes peut
s'arrêter quand toutes les compétences sont maîtrisées (pédagogie de maîtrise).

### Module tuteur (dans chaque règle de regles.nools)
- 3 niveaux d'indices par étape : une question qui oriente, la méthode avec les notes
  concrètes, puis la réponse (indice final). Cela applique l'étayage, puis son retrait.
  CTAT réaffiche le 1er indice à chaque clic sur Hint (les suivants sont derrière « Next ») :
  `piano.js` fait avancer d'un indice à chaque nouveau clic, tant que l'élève n'a rien saisi.
- Rétroaction immédiate : chaque saisie est jugée juste ou fausse dès qu'elle est validée.
- Messages d'erreur ciblés produits par les règles « bug », et un message d'orientation pour
  toute autre erreur : une case rouge est toujours expliquée.
- Progression : gamme, puis accords, puis transposition ; dans chaque parcours, des
  tonalités de plus en plus altérées (Do, Sol, Fa, puis Ré, Si♭, Mi♭).

### Module interface (HTML/)
Composants CTAT (`CTATTextInput`, `CTATComboBox`, `CTATHintButton`, `CTATHintWindow`,
`CTATSkillWindow`, `CTATDoneButton`) et un clavier de 2 octaves dessiné en JavaScript : un clic
joue la note. Au-dessus du clavier, l'élève choisit comment répondre : « Écrire la note » ou
« Remplir avec le piano » (un clic sur une touche écrit la note dans la case choisie et la fait
vérifier ; une touche noire s'écrit toujours avec un dièse, si bien que le tuteur vérifie aussi le
nom : Sib et non La# en Fa). Une phrase sous ce choix dit quoi faire dans chaque mode. Les notes écrites par l'élève s'allument et le bouton « Écouter ma réponse » fait entendre
la gamme, l'accord ou la grille. « Écouter la bonne réponse » joue la réponse attendue : avant la
fin de l'exercice, le son seul (les touches ne s'allument pas, pour ne pas souffler les notes) ;
après la fin, le son et les touches. Le clavier ne fait pas partie du traçage : seules les cases sont évaluées.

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

Les leçons (`lecon_*.html`) sont de simples pages HTML, sans CTAT. Les mots du lexique (liste
`LEXIQUE` de `piano.js`) reçoivent une définition au survol à leur première apparition ; la
leçon 0 affiche le lexique complet. Une question « Je vérifie » s'écrit ainsi :
```html
<div class="question" data-type="note" data-reponse="Sib" data-ecoute="Fa,Sol,La,Sib">
  <p class="q">Quel est le degré 4 de la gamme de Fa majeur ?</p>
  <div class="corrige">Sib, et non La#.</div></div>
```
Types : `note`, `notes`, `accord`, `nombre`, `choix` (avec `data-options="a|b|c"`), `mots`.
`data-aide` donne le message en cas d'erreur pour `choix`, `nombre` et `mots` ; pour les notes et
les accords, le diagnostic vient de `theorie.nools`. L'élève écrit sa réponse, la fait vérifier
et peut afficher le corrigé quand il veut ; l'écoute de la réponse apparaît avec le corrigé.

`piano.js` met aussi à disposition :
- `Piano.jouerNotes(["Do","Ré","Mi"])` : notes l'une après l'autre ;
- `Piano.jouerNotes(["Do","Mi","Sol"], "accord")` : notes ensemble ;
- `Piano.jouerGrille(["Do","Lam","Fa","Sol"])` : suite d'accords ;
- `Piano.montrer(["Fa#"])` : allume des touches sans les jouer.

Exemple : `<button class="bouton" onclick="Piano.jouerNotes(['Do','Mi','Sol'],'accord')">▶ Écouter</button>`
