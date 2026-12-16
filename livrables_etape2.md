# Livrables — Étape 2 (Tuteur de piano CTAT)

## 0. Vérification initiale du dépôt (avant nos ajouts)

| Tâche | État constaté avant intervention | Ce qui a été fait |
|---|---|---|
| **Personne A** (Déboguer le traçage) | Le correctif du bug `halt()` / `backtrack()` / règles `EnAvance` était déjà présent dans `CognitiveModel/regles.nools`, mais **aucun tableau de vérification ni capture de `printFacts()` / `printAgenda()`** n'était livré. | Tests complets sur 3 problèmes dans CTAT (navigateur) + captures verbatim de `printFacts()` et `printAgenda()`. |
| **Personne B** (Ajouter des problèmes) | `"La"` figurait déjà dans `GAMMES`, mais **`"Mi"`, `"Réb"` et 3 nouveaux accords n'étaient pas ajoutés** dans `outils/generer_problemes.py`. | Ajout de `"Mi"`, `"Réb"` et 3 accords, régénération (`29 problèmes générés`), vérification sur l'accueil et test de chaque problème + bouton Hint. |
| **Personne C** (Liste déroulante CTAT) | `#qualite` dans `HTML/accord.html` était encore un `CTATTextInput`. | Remplacement par `CTATComboBox` (`id="qualite"`, choix `majeur`, `mineur`, `diminué`), test et capture console de l'action `UpdateComboBox`. |
| **Personne D** (Suivi des compétences) | Aucune fiche d'observations ni explication BKT ; `CognitiveModel/competences_*.nools` conservait les libellés d'origine. | Observation des barres sur 3 problèmes, analyse BKT CTAT, mise à jour et vérification visuelle des nouveaux `label` dans `competences_*.nools`. |

---

## 1. Personne A · Module Tuteur · Déboguer le traçage

### Tableau de vérification / bugs

| Problème | Case | Saisie | Attendu | Obtenu |
|---|---|---|---|---|
| `gamme_do.nools` | `deg2` | `Ré` | Vert (`CTAT--correct`) | Vert (`CTAT--correct`), case verrouillée |
| `gamme_do.nools` | `deg3` | `Mi` | Vert (`CTAT--correct`) | Vert (`CTAT--correct`), case verrouillée *(le bug initial est bien corrigé par `halt()`)* |
| `accord_do_6.nools` | `fond` | `La` | Vert (`CTAT--correct`) | Vert (`CTAT--correct`) |
| `accord_do_6.nools` | `tierce` | `Do#` | Rouge + message erreur ciblé | Rouge (`CTAT--incorrect`) + *« Cette note n'est pas dans la gamme de Do majeur. Les notes de l'accord se prennent dans la gamme : c'est ce qui rend l'accord majeur ou mineur. »* |
| `accord_do_6.nools` | `tierce` | `Do` | Vert (`CTAT--correct`) | Vert (`CTAT--correct`) |
| `accord_do_6.nools` | `quinte` | `Mi` | Vert (`CTAT--correct`) | Vert (`CTAT--correct`) |
| `accord_do_6.nools` | `qualite` | `mineur` | Vert (`CTAT--correct`) | Vert (`CTAT-combobox CTAT--correct`) |
| `accord_do_6.nools` | `nom` | `Am` | Vert (`CTAT--correct`) | Vert (`CTAT--correct`) |
| `transposition_do_re.nools` | `acc1` | `Ré` | Vert (`CTAT--correct`) | Vert (`CTAT--correct`) |
| `transposition_do_re.nools` | `acc2` | `Lam` | Rouge + message erreur ciblé | Rouge (`CTAT--incorrect`) + *« C'est l'accord de départ, en Do. Il faut le même degré (6) mais dans la gamme de Ré. »* |
| `transposition_do_re.nools` | `acc2` | `Sim` | Vert (`CTAT--correct`) | Vert (`CTAT--correct`) |
| `transposition_do_re.nools` | `acc3` | `Sol` | Vert (`CTAT--correct`) | Vert (`CTAT--correct`) |
| `transposition_do_re.nools` | `acc4` | `La` | Vert (`CTAT--correct`) | Vert (`CTAT--correct`) |
| `accord_do_1.nools` *(comportement observé)* | `qualite` | `mineur` puis `diminué` | Rouge + message sur chaque erreur | 1ʳᵉ erreur (`mineur`) : rouge + message de `BugMauvaiseQualite`. 2ᵉ erreur (`diminué`) : rouge, mais **`#HintWindow` vide** (l'activation `BugMauvaiseQualite` a déjà été consommée au pas précédent car `Case` n'a pas été modifié). |

### Captures de la console (`printFacts()` et `printAgenda()`)

#### 1) `gamme_do.nools` après `deg2 = "Ré"` et `deg3 = "Mi"`

`printFacts()` :
```text
got 10 fact(s):
id: 1, type: probleme, values: {"type":"gamme","tonique":"Do","degre":0,"cible":""}
id: 2, type: case, values: {"nom":"deg1","genre":"deg","rang":1,"degre":1,"demiTon":false,"faite":true}
id: 3, type: case, values: {"nom":"deg2","genre":"deg","rang":2,"degre":2,"demiTon":false,"faite":true}
id: 4, type: case, values: {"nom":"deg3","genre":"deg","rang":3,"degre":3,"demiTon":false,"faite":true}
id: 5, type: case, values: {"nom":"deg4","genre":"deg","rang":4,"degre":4,"demiTon":true,"faite":false}
id: 6, type: case, values: {"nom":"deg5","genre":"deg","rang":5,"degre":5,"demiTon":false,"faite":false}
id: 7, type: case, values: {"nom":"deg6","genre":"deg","rang":6,"degre":6,"demiTon":false,"faite":false}
id: 8, type: case, values: {"nom":"deg7","genre":"deg","rang":7,"degre":7,"demiTon":false,"faite":false}
id: _student_input_0, type: studentvalues, values: {"selection":"deg2","action":"UpdateTextField","input":"Ré","tutored":true}
id: _student_input_1, type: studentvalues, values: {"selection":"deg3","action":"UpdateTextField","input":"Mi","tutored":true}
```

`printAgenda()` :
```text
["BugGammeAlterationOubliee:0:1:5","BugGammeEnharmonie:0:1:5","BugGammeAlterationOubliee:0:1:6","BugGammeEnharmonie:0:1:6","BugGammeAlterationOubliee:0:1:7","BugGammeEnharmonie:0:1:7","BugGammeAlterationOubliee:0:1:8","BugGammeEnharmonie:0:1:8","BugTonAuLieuDuDemiTon:0:1:5","BugDemiTonAuLieuDuTon:0:1:6","BugDemiTonAuLieuDuTon:0:1:7","BugDemiTonAuLieuDuTon:0:1:8","GammeNoteApresTonEnAvance:0:1:6:5","GammeNoteApresTonEnAvance:0:1:7:5","GammeNoteApresTonEnAvance:0:1:7:6","GammeNoteApresTonEnAvance:0:1:8:5","GammeNoteApresTonEnAvance:0:1:8:6","GammeNoteApresTonEnAvance:0:1:8:7","GammeNoteApresDemiTon:0:1:5:125"]
```

#### 2) `accord_do_6.nools` après complétion des 5 cases

`printFacts()` :
```text
got 12 fact(s):
id: 1, type: probleme, values: {"type":"accord","tonique":"Do","degre":6,"cible":""}
id: 2, type: case, values: {"nom":"debut","genre":"acc","rang":0,"degre":6,"demiTon":false,"faite":true}
id: 3, type: case, values: {"nom":"fond","genre":"acc","rang":1,"degre":6,"demiTon":false,"faite":true}
id: 4, type: case, values: {"nom":"tierce","genre":"acc","rang":2,"degre":6,"demiTon":false,"faite":true}
id: 5, type: case, values: {"nom":"quinte","genre":"acc","rang":3,"degre":6,"demiTon":false,"faite":true}
id: 6, type: case, values: {"nom":"qualite","genre":"acc","rang":4,"degre":6,"demiTon":false,"faite":true}
id: 7, type: case, values: {"nom":"nom","genre":"acc","rang":5,"degre":6,"demiTon":false,"faite":true}
id: _student_input_0, type: studentvalues, values: {"selection":"fond","action":"UpdateTextField","input":"La","tutored":true}
id: _student_input_1, type: studentvalues, values: {"selection":"tierce","action":"UpdateTextField","input":"Do","tutored":true}
id: _student_input_2, type: studentvalues, values: {"selection":"quinte","action":"UpdateTextField","input":"Mi","tutored":true}
id: _student_input_3, type: studentvalues, values: {"selection":"qualite","action":"UpdateComboBox","input":"mineur","tutored":true}
id: _student_input_4, type: studentvalues, values: {"selection":"nom","action":"UpdateTextField","input":"Am","tutored":true}
```

`printAgenda()` :
```text
["Termine:0:1:170"]
```

#### 3) `transposition_do_re.nools` après complétion des 4 accords

`printFacts()` :
```text
got 10 fact(s):
id: 1, type: probleme, values: {"type":"transposition","tonique":"Do","degre":0,"cible":"Ré"}
id: 2, type: case, values: {"nom":"debut","genre":"tr","rang":0,"degre":0,"demiTon":false,"faite":true}
id: 3, type: case, values: {"nom":"acc1","genre":"tr","rang":1,"degre":1,"demiTon":false,"faite":true}
id: 4, type: case, values: {"nom":"acc2","genre":"tr","rang":2,"degre":6,"demiTon":false,"faite":true}
id: 5, type: case, values: {"nom":"acc3","genre":"tr","rang":3,"degre":4,"demiTon":false,"faite":true}
id: 6, type: case, values: {"nom":"acc4","genre":"tr","rang":4,"degre":5,"demiTon":false,"faite":true}
id: _student_input_0, type: studentvalues, values: {"selection":"acc1","action":"UpdateTextField","input":"Ré","tutored":true}
id: _student_input_1, type: studentvalues, values: {"selection":"acc2","action":"UpdateTextField","input":"Sim","tutored":true}
id: _student_input_2, type: studentvalues, values: {"selection":"acc3","action":"UpdateTextField","input":"Sol","tutored":true}
id: _student_input_3, type: studentvalues, values: {"selection":"acc4","action":"UpdateTextField","input":"La","tutored":true}
```

`printAgenda()` :
```text
["Termine:0:1:170"]
```

---

## 2. Personne B · Module Expert · Ajouter des problèmes

### Modifications effectuées
- Fichier modifié : `outils/generer_problemes.py`
  - `GAMMES` : ajout de `"Mi"` et `"Réb"` (`"La"` étant déjà présent).
  - `ACCORDS` : ajout de `("La", 4)`, `("Mi", 5)`, `("Mib", 3)`.
- Commande exécutée : `python outils/generer_problemes.py` → `29 problèmes générés` (`HTML/problemes.json` régénéré).

### Liste des nouveaux problèmes générés et testés (page d'accueil + chargement des cases + bouton Hint)

| Fichier généré | Consigne affichée sur `index.html` | Cases chargées | 1ᵉʳ indice obtenu avec le bouton **Hint** |
|---|---|---|---|
| `CognitiveModel/gamme_mi.nools` | Construis la gamme de Mi majeur. Le degré 1 (Mi) est donné. | `deg2`..`deg7` actifs | *« Degré 2 : regarde la formule de la gamme majeure, T-T-½-T-T-T-½. Quelle distance sépare le degré 1 du degré 2 ? »* |
| `CognitiveModel/gamme_reb.nools` | Construis la gamme de Réb majeur. Le degré 1 (Réb) est donné. | `deg2`..`deg7` actifs | *« Degré 2 : regarde la formule de la gamme majeure, T-T-½-T-T-T-½. Quelle distance sépare le degré 1 du degré 2 ? »* |
| `CognitiveModel/accord_la_4.nools` | Construis l'accord du degré 4 (IV) dans la tonalité de La majeur. | `fond`, `tierce`, `quinte`, `qualite`, `nom` | *« Commence par la fondamentale : quelle est la note du degré 4 dans la gamme de La majeur ? »* |
| `CognitiveModel/accord_mi_5.nools` | Construis l'accord du degré 5 (V) dans la tonalité de Mi majeur. | `fond`, `tierce`, `quinte`, `qualite`, `nom` | *« Commence par la fondamentale : quelle est la note du degré 5 dans la gamme de Mi majeur ? »* |
| `CognitiveModel/accord_mib_3.nools` | Construis l'accord du degré 3 (iii) dans la tonalité de Mib majeur. | `fond`, `tierce`, `quinte`, `qualite`, `nom` | *« Commence par la fondamentale : quelle est la note du degré 3 dans la gamme de Mib majeur ? »* |

*(Déjà présent dans `GAMMES` : `gamme_la.nools`, également visible sur l'accueil.)*

---

## 3. Personne C · Module Interface · Une liste déroulante CTAT

### Modification de `HTML/accord.html`
- Remplacement de la case Qualité par :
  ```html
  <div class="case"><label>Qualité</label><div id="qualite" class="CTATComboBox" data-ctat-labels=",majeur,mineur,diminué" tabindex="4"></div></div>
  ```
- `id="qualite"` est conservé à l'identique. Une option vide initiale (virgule de tête dans `data-ctat-labels`) garantit qu'un événement `change` se déclenche quel que soit le choix (`majeur`, `mineur`, `diminué`).
- `HTML/piano.css` complété pour inclure `.CTATComboBox` dans la règle de dimensionnement des champs.
- `CognitiveModel/regles.nools` non modifié conformément à la règle d'or (*« Nathan adaptera la règle »*).

### Action SAI et valeurs envoyées (vérifiées dans `HTML/lib/ctat.min.js` et en console)
- **Action envoyée par `CTATComboBox`** : **`UpdateComboBox`**
- **Valeurs envoyées (`input`)** : **`"majeur"`**, **`"mineur"`**, **`"diminué"`**

### Extrait de capture console (avec `setTracerLogFlags("sai_check", "fire", "backtrack")` sur `accord_do_1.nools`)

Choix `"mineur"` :
```text
[fire]: Firing activation: BugMauvaiseQualite:0:1:6
[sai_check]: check SAI against: {"selection":"qualite","action":"UpdateTextField","input":"majeur"}
[sai_check]: student input: {"selection":"qualite","action":"UpdateComboBox","input":"mineur","tutored":true}
[sai_check]: Match, was a buggy step
```

Choix `"diminué"` :
```text
[sai_check]: student input: {"selection":"qualite","action":"UpdateComboBox","input":"diminué","tutored":true}
```

Choix `"majeur"` :
```text
[fire]: Firing activation: AccordQualiteEnAvance:0:1:6:5
[sai_check]: check SAI against: {"selection":"qualite","action":"UpdateTextField","input":"majeur"}
[sai_check]: student input: {"selection":"qualite","action":"UpdateComboBox","input":"majeur","tutored":true}
[sai_check]: Match, was not a buggy step
```

> **Remarque pour Nathan** : Dans `CognitiveModel/regles.nools`, `AccordQualite`, `AccordQualiteEnAvance` et `BugMauvaiseQualite` utilisent un comparateur personnalisé (`memeCase(s, t) && ...`) qui ignore `action`, donc le `CTATComboBox` est déjà accepté/diagnostiqué. Par propreté, `action: "UpdateTextField"` pourra être remplacé par `action: "UpdateComboBox"` dans ces 3 règles.

---

## 4. Personne D · Module Apprenant · Observer le suivi des compétences

### Observations sur 3 problèmes (`CTATSkillWindow` `#skills`)

1. **`gamme_do.nools`** (initial : `30%` sur les 2 compétences) :
   - `#deg2 = "Ré"` (bonne réponse) → la barre **Gamme : ton** passe de **`30%` à `66%`** ; *Gamme : demi-ton* reste à `30%`.
   - `#deg3 = "Mib"` (erreur) → la barre **Gamme : ton** baisse de **`66%` à `50.8085%`**.
   - Clic sur **Hint** juste après l'erreur sur `#deg3` → la barre reste à **`50.8085%`** (inchangée).
   - `#deg3 = "Mi"` (bonne réponse après erreur) → la barre reste à **`50.8085%`** (inchangée).
   - `#deg4 = "Fa"` (bonne réponse) → la barre **Gamme : demi-ton** passe de **`30%` à `66%`**.
   - *Test complémentaire sur problème neuf* : clic sur **Hint** en **1ʳᵉ action** sur `#deg2` (avant toute tentative) → la barre **Gamme : ton** baisse de **`30%` à `26.7692%`**.

2. **`accord_do_1.nools`** (initial : `30%` sur les 5 compétences) :
   - `#fond = "Do"` (bonne réponse) → **Fondamentale du degré** passe de **`30%` à `66%`**.
   - `#tierce = "Mi"` (bonne réponse) → **Tierce** passe de **`30%` à `66%`**.
   - `#quinte = "Fa"` (erreur) → **Quinte** baisse de **`30%` à `26.7692%`**.
   - Clic sur **Hint** puis `#quinte = "Sol"` (bonne réponse) → **Quinte** reste à **`26.7692%`**.

3. **`transposition_do_sol.nools`** (initial : `30%` sur la compétence unique) :
   - `#acc1 = "Sol"` (bonne réponse) → **Transposition par degrés** passe de **`30%` à `66%`**.
   - `#acc2 = "Fa"` (erreur) → **Transposition par degrés** baisse de **`66%` à `50.8085%`**.
   - Clic sur **Hint** puis `#acc2 = "Do"` (bonne réponse) → reste à **`50.8085%`**.

### Fonctionnement du Knowledge Tracing bayésien (BKT) dans CTAT
Vérifié dans `HTML/lib/ctat.min.js` (`CTATExampleTracerSkill`) :
- Chaque compétence est modélisée par une probabilité de maîtrise $P(L)$ (affichée par la largeur de la barre ; seuil de passage au vert : $0{,}95$).
- Paramètres par défaut appliqués ici :
  - $P(L_0) = 0{,}30$ (maîtrise initiale),
  - $P(G) = 0{,}20$ (*guess* : réussir par hasard sans maîtriser),
  - $P(S) = 0{,}30$ (*slip* : erreur d'inattention malgré la maîtrise),
  - $P(T) = 0{,}15$ (*learn* : probabilité d'apprendre la compétence sur une opportunité).
- **Règle importante de CTAT** : seule la **1ʳᵉ transaction** sur une case/étape met à jour BKT :
  - `CORRECT` en 1ʳᵉ tentative : $P(L \mid \text{ok}) = \frac{P(L)(1 - P(S))}{P(L)(1 - P(S)) + P(G)(1 - P(L))}$, puis $P(L') = P(L \mid \text{ok}) + P(T)(1 - P(L \mid \text{ok}))$ (ex. $0{,}30 \to 0{,}66$).
  - `INCORRECT` **ou** `HINT` en 1ʳᵉ tentative : $P(L \mid \text{err}) = \frac{P(L)P(S)}{P(L)P(S) + (1 - P(L))(1 - P(G))}$, puis $P(L') = P(L \mid \text{err}) + P(T)(1 - P(L \mid \text{err}))$ (ex. $0{,}30 \to 0{,}2677$, ou $0{,}66 \to 0{,}5081$).
  - Les indices ou tentatives suivants sur la **même** case ne modifient plus la barre.

### Nouveaux libellés (`label`) proposés et appliqués dans `CognitiveModel/competences_*.nools`

| `skillName` | Ancien `label` | Nouveau `label` (appliqué et vérifié sans troncature) |
|---|---|---|
| `gamme_ton` | `Gamme : ton` | `Note à +1 ton (gamme)` |
| `gamme_demi_ton` | `Gamme : demi-ton` | `Demi-ton (degrés 3 → 4)` |
| `accord_fondamentale` | `Fondamentale du degré` | `Note de départ (degré)` |
| `accord_tierce` | `Tierce` | `Tierce (sauter 1 note)` |
| `accord_quinte` | `Quinte` | `Quinte (sauter 1 note)` |
| `accord_qualite` | `Qualité de l'accord` | `Majeur, mineur ou dim.` |
| `accord_nom` | `Nom de l'accord` | `Symbole accord (ex. Lam)` |
| `transposition` | `Transposition par degrés` | `Transposer un accord` |

---

## 5. Étape 3 · Fiche de test pour élèves pilotes (à remplir en conditions réelles)

> L'étape 3 doit être réalisée par de vrais débutants (non simulable par tests automatisés). Voici la fiche prête à utiliser :

| Problème testé | Temps passé | Étape / case de blocage | Indice incompris ou trop vague | Remarque / amélioration interface |
|---|---|---|---|---|
| ex. `gamme_sol.nools` | | | | |
| ex. `accord_do_6.nools` | | | | |
| ex. `transposition_do_re.nools` | | | | |
