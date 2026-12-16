/* piano.js : partie « interface » du tuteur, hors traçage.
   - affiche la consigne du problème (lue dans le fichier .nools passé en question_file)
   - dessine un clavier de 2 octaves qui joue les notes au clic
   - allume sur le clavier les notes que l'élève a écrites, et les fait entendre
   Les réponses restent vérifiées par CTAT (composants CTATTextInput + modèle Nools). */
(function () {
  "use strict";
  var T = null;            // fonctions de théorie (CognitiveModel/theorie.nools)
  var P = {};              // globals du problème
  var CLAVIER_DEBUT = 60;  // Do4 (MIDI)
  var touches = {};        // midi -> élément
  var audio = null;
  var caseClavierActive = null;
  var saisieClavierActive = false;

  function param(nom) {
    var m = new RegExp("[?&]" + nom + "=([^&]+)").exec(location.search);
    return m ? decodeURIComponent(m[1]) : null;
  }
  function charger(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(url); return r.text(); }); }

  function lireGlobals(src) {
    var g = {}, re = /^global\s+(\w+)\s*=\s*(.+?);\s*$/gm, m;
    while ((m = re.exec(src))) {
      try { g[m[1]] = JSON.parse(m[2]); } catch (e) { g[m[1]] = m[2]; }
    }
    return g;
  }

  // ---------- son ----------
  function frequence(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
  function jouer(midi, debut, duree, discret) {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    var t0 = audio.currentTime + (debut || 0), d = duree || 0.9;
    [1, 2, 3].forEach(function (h, i) {
      var o = audio.createOscillator(), g = audio.createGain();
      o.type = i === 0 ? "triangle" : "sine";
      o.frequency.value = frequence(midi) * h;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime([0.32, 0.08, 0.03][i], t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      o.connect(g); g.connect(audio.destination); o.start(t0); o.stop(t0 + d + 0.05);
    });
    var el = discret ? null : touches[midi];
    if (el) {
      setTimeout(function () { el.classList.add("jouee"); }, (debut || 0) * 1000);
      setTimeout(function () { el.classList.remove("jouee"); }, ((debut || 0) + 0.35) * 1000);
    }
  }

  // ---------- clavier ----------
  function dessinerClavier(zone) {
    var noms = ["Do", "Do#", "Ré", "Ré#", "Mi", "Fa", "Fa#", "Sol", "Sol#", "La", "La#", "Si"];
    var nomsAccessibles = ["Do", "Do dièse / Ré bémol", "Ré", "Ré dièse / Mi bémol", "Mi", "Fa",
      "Fa dièse / Sol bémol", "Sol", "Sol dièse / La bémol", "La", "La dièse / Si bémol", "Si"];
    var blanches = [0, 2, 4, 5, 7, 9, 11], larg = 100 / 14;
    var iBlanche = 0;
    zone.setAttribute("role", "group");
    zone.setAttribute("aria-label", "Clavier de piano, deux octaves");
    for (var k = 0; k < 24; k++) {
      var midi = CLAVIER_DEBUT + k, pc = k % 12, el = document.createElement("button");
      el.type = "button";
      el.tabIndex = k === 0 ? 0 : -1;
      if (blanches.indexOf(pc) >= 0) {
        el.className = "blanche"; el.style.left = (iBlanche * larg) + "%"; el.style.width = larg + "%";
        el.textContent = pc === 0 ? "Do" + (4 + Math.floor(k / 12)) : "";
        iBlanche++;
      } else {
        el.className = "noire"; el.style.left = (iBlanche * larg - larg * 0.3) + "%"; el.style.width = (larg * 0.6) + "%";
      }
      el.title = noms[pc];
      el.setAttribute("aria-label", nomsAccessibles[pc] + ", octave " + (4 + Math.floor(k / 12)));
      (function (m, touche) {
        touche.addEventListener("focus", function () {
          Array.prototype.forEach.call(zone.querySelectorAll("button"), function (t) { t.tabIndex = -1; });
          touche.tabIndex = 0;
        });
        touche.addEventListener("keydown", function (event) {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          var touchesClavier = zone.querySelectorAll("button");
          var index = Array.prototype.indexOf.call(touchesClavier, touche);
          var pas = event.key === "ArrowRight" ? 1 : -1;
          touchesClavier[(index + pas + touchesClavier.length) % touchesClavier.length].focus();
        });
        touche.addEventListener("click", function () {
          jouer(m);
          remplirCaseDepuisClavier(m);
        });
      })(midi, el);
      zone.appendChild(el); touches[midi] = el;
    }
  }
  // « Remplir avec le piano » : un clic sur une touche écrit la note dans la case choisie et la
  // fait vérifier. Une touche noire s'écrit toujours avec un dièse : le tuteur vérifie donc le nom
  // (Sib et non La# dans la gamme de Fa), et l'élève corrige au clavier si la gamme demande un bémol.
  function remplirCaseDepuisClavier(midi) {
    if (!saisieClavierActive || !caseClavierActive) return;
    var racine = document.getElementById(caseClavierActive);
    if (!racine) return;
    var champ = racine.matches("input,textarea") ? racine : racine.querySelector("input,textarea");
    if (!champ || champ.disabled) return;
    var noms = ["Do", "Do#", "Ré", "Ré#", "Mi", "Fa", "Fa#", "Sol", "Sol#", "La", "La#", "Si"];
    champ.focus();
    champ.value = noms[(midi - CLAVIER_DEBUT) % 12];
    champ.dispatchEvent(new Event("input", {bubbles: true}));
    champ.dispatchEvent(new Event("change", {bubbles: true}));
    champ.dispatchEvent(new KeyboardEvent("keydown", {key: "Enter", code: "Enter", bubbles: true}));
    champ.dispatchEvent(new KeyboardEvent("keyup", {key: "Enter", code: "Enter", bubbles: true}));
  }
  var AIDE_ECRIRE = "Écris la note dans la case, puis appuie sur Entrée. Le piano sert alors à écouter.";
  function initialiserSaisieClavier() {
    var piano = document.getElementById("saisie-clavier");
    if (!piano) return;
    var ecrire = document.getElementById("mode-ecrire");
    var statut = document.getElementById("saisie-clavier-statut");
    if (!statut) {
      statut = document.createElement("p");
      statut.id = "saisie-clavier-statut"; statut.className = "mode-aide"; statut.setAttribute("aria-live", "polite");
      piano.parentNode.insertAdjacentElement("afterend", statut);
    }
    var etiquette = null;   // nom de la case choisie (« Degré 4 », « Tierce »), null si ce n'est pas une case de note
    function afficherAide() {
      if (!saisieClavierActive) { statut.textContent = AIDE_ECRIRE; return; }
      if (caseClavierActive) {
        statut.textContent = "Case choisie : " + etiquette + ". Clique sur une touche : la note s'écrit dans la case et le tuteur la vérifie. "
          + "Une touche noire s'écrit avec # ; pour un bémol (b), écris-le toi-même.";
      } else if (etiquette === null) {
        statut.textContent = "Clique d'abord sur une case de note, puis sur une touche du piano.";
      } else {
        statut.textContent = "Le piano ne remplit que les cases de notes. Pour « " + etiquette + " », écris ou choisis ta réponse.";
      }
    }
    function choisirCase(event) {
      var racine = event.target.closest && event.target.closest(".CTATTextInput, .CTATComboBox");
      if (!racine) return;
      var precedente = caseClavierActive && document.getElementById(caseClavierActive);
      if (precedente) precedente.classList.remove("clavier-active");
      caseClavierActive = /^(deg[2-7]|fond|tierce|quinte)$/.test(racine.id) ? racine.id : null;
      var lab = racine.closest(".case") && racine.closest(".case").querySelector("label");
      etiquette = lab ? lab.textContent.trim() : racine.id;
      if (caseClavierActive) racine.classList.add("clavier-active");
      afficherAide();
    }
    function regler(actif) {
      saisieClavierActive = actif;
      document.body.classList.toggle("saisie-clavier-on", actif);
      piano.setAttribute("aria-pressed", String(actif));
      if (ecrire) ecrire.setAttribute("aria-pressed", String(!actif));
      afficherAide();
    }
    document.addEventListener("focusin", choisirCase);
    document.addEventListener("click", choisirCase);
    piano.addEventListener("click", function () { regler(true); });
    if (ecrire) ecrire.addEventListener("click", function () { regler(false); });
    regler(false);
  }
  function allumer(midis) {
    Object.keys(touches).forEach(function (m) { touches[m].classList.remove("allumee"); });
    midis.forEach(function (m) { if (touches[m]) touches[m].classList.add("allumee"); });
  }

  // ---------- lecture des réponses de l'élève ----------
  function valeur(id) {
    var el = document.getElementById(id);
    if (!el) return "";
    var champ = el.matches("input,textarea,select") ? el : el.querySelector("input,textarea,select");
    return champ ? champ.value : (el.textContent || "");
  }
  // notes écrites -> hauteurs MIDI montantes à partir de l'octave 4
  function versMidi(notes) {
    var res = [], prec = null;
    notes.forEach(function (n) {
      if (!n) { prec = prec; return; }
      var m = 60 + T.hauteur(n);
      if (prec !== null) { while (m <= prec) m += 12; }
      res.push(m); prec = m;
    });
    return res;
  }
  function notesEcrites() {
    if (P.TYPE === "gamme") {
      var ns = [T.lireNote(P.TONIQUE)];
      for (var k = 2; k <= 7; k++) ns.push(T.lireNote(valeur("deg" + k)));
      return ns;
    }
    if (P.TYPE === "accord") return ["fond", "tierce", "quinte"].map(function (id) { return T.lireNote(valeur(id)); });
    return [];
  }
  function rafraichir() { if (T && P.TYPE) allumer(versMidi(notesEcrites())); }

  function ecouter() {
    if (!T) return;
    if (P.TYPE === "gamme") {
      versMidi(notesEcrites()).forEach(function (m, i) { jouer(m, i * 0.42, 0.6); });
    } else if (P.TYPE === "accord") {
      var ms = versMidi(notesEcrites());
      ms.forEach(function (m, i) { jouer(m, i * 0.3, 0.8); });
      ms.forEach(function (m) { jouer(m, ms.length * 0.3 + 0.2, 1.4); });
    } else if (P.TYPE === "transposition") {
      var degres = String(P.PROGRESSION).split("-");
      window.Piano.jouerGrille(degres.map(function (d, i) { return valeur("acc" + (i + 1)); }));
    }
  }

  // ---------- écouter la bonne réponse ----------
  // Avant la fin de l'exercice, on n'allume pas les touches : le son seul ne souffle pas
  // le nom des notes. Une fois l'exercice terminé, les touches s'allument aussi.
  var termine = false;
  function ecouterBonneReponse() {
    if (!T || !P.TYPE) return;
    var discret = !termine, ms;
    if (P.TYPE === "gamme") {
      ms = versMidi(T.gammeMajeure(P.TONIQUE).concat([T.lireNote(P.TONIQUE)]));
      ms.forEach(function (m, i) { jouer(m, i * 0.42, 0.6, discret); });
    } else if (P.TYPE === "accord") {
      ms = versMidi(T.accordDuDegre(P.TONIQUE, parseInt(P.DEGRE, 10)));
      ms.forEach(function (m, i) { jouer(m, i * 0.3, 0.8, discret); });
      ms.forEach(function (m) { jouer(m, ms.length * 0.3 + 0.2, 1.4, discret); });
    } else if (P.TYPE === "transposition") {
      jouerGrilleInterne(String(P.PROGRESSION).split("-").map(function (d) {
        return T.nomAccordDuDegre(P.CIBLE, parseInt(d, 10));
      }), discret);
    }
    if (!discret && ms) allumer(ms);
  }

  // ---------- fonctions d'écoute utilisables par les autres pages (pages « Comprendre ») ----------
  //   Piano.jouerNotes(["Do","Ré","Mi"])            joue les notes l'une après l'autre
  //   Piano.jouerNotes(["Do","Mi","Sol"], "accord")  joue les notes ensemble
  //   Piano.jouerGrille(["Do","Lam","Fa","Sol"])     joue une suite d'accords
  function triade(a) {
    return [a.fond,
            T.transposerNote(a.fond, a.qualite === "majeur" || a.qualite === "augmenté" ? 4 : 3, 2),
            T.transposerNote(a.fond, a.qualite === "diminué" ? 6 : (a.qualite === "augmenté" ? 8 : 7), 4)];
  }
  window.Piano = {
    montrer: function (noms) {
      if (T) allumer(versMidi(noms.map(function (n) { return T.lireNote(n); })));
    },
    jouerNotes: function (noms, mode) {
      if (!T) return;
      var ms = versMidi(noms.map(function (n) { return T.lireNote(n); }));
      allumer(ms);
      if (mode === "accord") { ms.forEach(function (m) { jouer(m, 0, 1.4); }); }
      else { ms.forEach(function (m, i) { jouer(m, i * 0.42, 0.6); }); }
    },
    jouerGrille: function (accords) { jouerGrilleInterne(accords, false); }
  };
  function jouerGrilleInterne(accords, discret) {
    if (!T) return;
    accords.forEach(function (nom, i) {
      var a = T.lireAccord(nom);
      if (a) versMidi(triade(a)).forEach(function (m) { jouer(m - (m >= 72 ? 12 : 0), i * 1.1, 1.0, discret); });
    });
  }

  // ---------- consigne ----------
  function afficherProbleme() {
    var c = document.getElementById("consigne-texte");
    if (c) c.textContent = P.CONSIGNE || "";
    var t = document.getElementById("tonique-donnee");
    if (t) t.textContent = P.TONIQUE || "";
    var s = document.getElementById("source");
    if (s && P.TYPE === "transposition") {
      var degres = String(P.PROGRESSION).split("-");
      s.innerHTML = "En <b>" + P.TONIQUE + "</b> : " + degres.map(function (d) {
        return T.nomAccordDuDegre(P.TONIQUE, parseInt(d, 10)) + " <small>(" + d + ")</small>";
      }).join(" – ") + "<br>En <b>" + P.CIBLE + "</b> : ?";
      degres.forEach(function (d, i) {
        var l = document.getElementById("lab-acc" + (i + 1));
        if (l) l.textContent = "Accord " + (i + 1) + " · degré " + d;
      });
    }
  }

  // ---------- lexique : définitions affichées au survol (ou au toucher) des mots techniques ----------
  // Un seul endroit pour les définitions : les infobulles des leçons et des consignes,
  // et le tableau « Les mots à retenir » de la leçon 0 (élément #lexique-liste).
  var LEXIQUE = [
    {mot: "note", motif: "notes?", def: "Un son d'une hauteur précise. Il y en a 7 : Do, Ré, Mi, Fa, Sol, La, Si, qui se répètent du grave à l'aigu."},
    {mot: "octave", motif: "octaves?", def: "La distance entre une note et la même note plus aiguë : 12 touches (7 blanches et 5 noires)."},
    {mot: "demi-ton", motif: "demi-tons?", def: "La plus petite distance sur le clavier : d'une touche à sa voisine immédiate, noire ou blanche."},
    {mot: "ton", motif: "tons?", def: "Deux demi-tons : on saute une touche (noire ou blanche)."},
    {mot: "dièse (#)", motif: "dièses?", def: "Monte une note d'un demi-ton. Fa# est la touche juste à droite de Fa."},
    {mot: "bémol (b)", motif: "bémols?", def: "Descend une note d'un demi-ton. Sib est la touche juste à gauche de Si."},
    {mot: "altération", motif: "altérations?", def: "Un dièse ou un bémol ajouté à une note."},
    {mot: "gamme", motif: "gammes?", def: "Une suite de notes jouées en montant, d'une note de départ jusqu'à la même note une octave plus haut, avec des écarts fixés par une formule."},
    {mot: "gamme majeure", motif: "gammes? majeures?", def: "La gamme de formule T-T-½-T-T-T-½. C'est la plus utilisée et la base de tout ce tuteur."},
    {mot: "tonique", motif: "toniques?", def: "La première note d'une gamme (degré 1). Elle donne son nom à la gamme : Sol est la tonique de Sol majeur."},
    {mot: "tonalité", motif: "tonalités?", def: "La gamme dans laquelle on joue un morceau. « En Sol majeur » : avec les notes de la gamme de Sol majeur."},
    {mot: "degré", motif: "degrés?", def: "Le numéro d'une note dans sa gamme, de 1 (la tonique) à 7. On l'écrit aussi en chiffres romains : I, II… VII."},
    {mot: "chiffres romains", motif: "chiffres romains", def: "I à VII désignent les degrés 1 à 7. En minuscules (ii, vi) : l'accord est mineur ; avec ° (vii°) : il est diminué."},
    {mot: "accord", motif: "accords?", def: "Plusieurs notes jouées ensemble. Ici, 3 notes : la fondamentale, la tierce et la quinte."},
    {mot: "fondamentale", motif: "fondamentales?", def: "La note de base d'un accord. Elle lui donne son nom : la fondamentale de Lam est La."},
    {mot: "tierce", motif: "tierces?", def: "La 3e note en comptant dans la gamme à partir de la fondamentale (on saute une note)."},
    {mot: "quinte", motif: "quintes?", def: "La 5e note en comptant dans la gamme à partir de la fondamentale."},
    {mot: "qualité", motif: "qualités?", def: "Le type d'un accord : majeur, mineur ou diminué. Elle s'entend : clair, sombre ou tendu."},
    {mot: "majeur", motif: "majeurs?", def: "Accord dont la tierce est à 4 demi-tons de la fondamentale : il sonne clair. Gamme majeure : voir « gamme majeure »."},
    {mot: "mineur", motif: "mineurs?", def: "Accord dont la tierce est à 3 demi-tons de la fondamentale : il sonne plus sombre. On ajoute « m » à son nom (Lam)."},
    {mot: "diminué", motif: "diminués?", def: "Accord mineur dont la quinte est raccourcie d'un demi-ton : il sonne tendu. On ajoute « dim » à son nom (Si dim)."},
    {mot: "transposer", motif: "transpos(?:er|ition)", def: "Rejouer la même musique dans une autre tonalité, plus haut ou plus bas."},
    {mot: "grille", motif: "grilles?", def: "La suite des accords d'un morceau, par exemple 1 – 6 – 4 – 5."},
    {mot: "enharmonie", motif: "enharmoni(?:e|ques?)", def: "Deux noms pour la même touche, comme Fa# et Solb."}
  ];
  var LETTRE = "A-Za-zÀ-ÖØ-öø-ÿ";
  function annoter(elements) {
    if (!elements || !elements.length) return;
    var deja = annoter.deja || (annoter.deja = {});
    // les expressions longues d'abord (« gamme majeure » avant « gamme »)
    var entrees = LEXIQUE.slice().sort(function (a, b) { return b.motif.length - a.motif.length; });
    Array.prototype.forEach.call(elements, function (el) {
      if (el.closest && el.closest(".question, button, a, .terme, h1, h2, summary")) return;
      entrees.forEach(function (e) {
        if (deja[e.mot]) return;
        var re = new RegExp("(^|[^" + LETTRE + "-])(" + e.motif + ")(?![" + LETTRE + "-])", "i");
        var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false), n;
        while ((n = w.nextNode())) {
          if (n.parentNode.closest(".terme, button, a")) continue;
          var m = re.exec(n.nodeValue);
          if (!m) continue;
          var debut = m.index + m[1].length;
          var suite = n.splitText(debut);
          suite.splitText(m[2].length);
          var span = document.createElement("span");
          span.className = "terme"; span.tabIndex = 0;
          span.setAttribute("data-def", e.def);
          span.setAttribute("aria-label", m[2] + " : " + e.def);
          suite.parentNode.replaceChild(span, suite);
          span.textContent = m[2];
          deja[e.mot] = true;
          break;
        }
      });
    });
  }
  function afficherLexique() {
    var zone = document.getElementById("lexique-liste");
    if (!zone) return;
    zone.innerHTML = "<dl>" + LEXIQUE.map(function (e) {
      return "<dt>" + e.mot + "</dt><dd>" + e.def + "</dd>";
    }).join("") + "</dl>";
  }

  // ---------- « Je vérifie » : l'élève écrit sa réponse avant de voir le corrigé ----------
  //   <div class="question" data-type="note|notes|accord|nombre|choix|mots" data-reponse="Sib"
  //        data-options="a|b|c" (choix) data-ecoute="Fa,Sol,La,Sib" data-ecoute-mode="accord|grille">
  //     <p class="q">Question ?</p><div class="corrige">Explication</div></div>
  function juger(type, saisie, rep) {
    var s = String(saisie || "").trim();
    if (!s) return {ok: false, msg: "Écris ta réponse dans la case, puis clique sur « Vérifier »."};
    if (type === "nombre") {
      var x = /-?\d+/.exec(s);
      if (!x) return {ok: false, msg: "Réponds par un nombre."};
      return {ok: parseInt(x[0], 10) === parseInt(rep, 10), msg: "Ce n'est pas ce nombre. Relis la partie de la leçon juste au-dessus."};
    }
    if (type === "choix" || type === "mots" || !T) {
      var norm = function (t) { return (T ? T.sansAccents(t) : t.toLowerCase()).replace(/\s+/g, " ").trim(); };
      var ok = rep.split("|").some(function (r) { return norm(r) === norm(s); });
      return {ok: ok, msg: "Ce n'est pas la bonne réponse. Relis la partie de la leçon juste au-dessus."};
    }
    if (type === "note") {
      if (T.memeNote(s, rep)) return {ok: true};
      if (T.lireNote(s) === null) return {ok: false, msg: T.messageNoteIllisible(s)};
      if (T.enharmonieFausse(s, rep)) return {ok: false, msg: "C'est la bonne touche, mais pas le bon nom : une touche noire a deux noms (par exemple La# et Sib). Relis la question, et dans une gamme, la règle des lettres."};
      if (T.alterationFausse(s, rep)) return {ok: false, msg: "La lettre est bonne, mais vérifie le dièse ou le bémol."};
      return {ok: false, msg: "Ce n'est pas cette note. Compte sur le clavier ou relis l'exemple au-dessus."};
    }
    if (type === "notes") {
      var lues = s.split(/[\s,;–—\-]+/).filter(Boolean).map(T.lireNote);
      var att = rep.split(/[\s,;–—\-]+/).filter(Boolean).map(T.lireNote);
      if (lues.some(function (n) { return n === null; })) return {ok: false, msg: "Écris des noms de notes séparés par des espaces, par exemple : Do Mi Sol."};
      if (lues.length !== att.length) return {ok: false, msg: "Il faut " + att.length + " notes."};
      var cle = function (n) { return n.l + ":" + n.a; }, hau = function (n) { return T.hauteur(n); };
      var a1 = lues.map(cle).sort().join(), a2 = att.map(cle).sort().join();
      if (a1 === a2) return {ok: true};
      if (lues.map(hau).sort().join() === att.map(hau).sort().join()) return {ok: false, msg: "Ce sont les bonnes touches, mais une note n'a pas le bon nom (dièse ou bémol ?)."};
      return {ok: false, msg: "Au moins une note ne va pas. Reprends la méthode : on part de la fondamentale et on saute une note de la gamme à chaque fois."};
    }
    if (type === "accord") {
      if (T.memeAccord(s, rep)) return {ok: true};
      var e = T.lireAccord(s), b = T.lireAccord(rep);
      if (e === null) return {ok: false, msg: T.messageAccordIllisible(s)};
      if (e.fond.l === b.fond.l && e.fond.a === b.fond.a) return {ok: false, msg: "La fondamentale est bonne : vérifie la qualité (rien pour majeur, « m » pour mineur, « dim » pour diminué)."};
      return {ok: false, msg: "Ce n'est pas cet accord. Cherche d'abord sa fondamentale."};
    }
    return {ok: s === rep, msg: "Ce n'est pas la bonne réponse."};
  }
  function initQuestions() {
    Array.prototype.forEach.call(document.querySelectorAll(".question"), function (q, idx) {
      var type = q.getAttribute("data-type") || "mots", rep = q.getAttribute("data-reponse") || "";
      var corrige = q.querySelector(".corrige");
      if (corrige) corrige.hidden = true;
      var zone = document.createElement("div"); zone.className = "zone-reponse";
      var champ = null, choisi = null;
      if (type === "choix") {
        var groupe = document.createElement("div"); groupe.className = "choix"; groupe.setAttribute("role", "radiogroup");
        (q.getAttribute("data-options") || "").split("|").forEach(function (o) {
          var bt = document.createElement("button"); bt.type = "button"; bt.textContent = o; bt.setAttribute("role", "radio");
          bt.setAttribute("aria-checked", "false");
          bt.addEventListener("click", function () {
            Array.prototype.forEach.call(groupe.children, function (c) { c.setAttribute("aria-checked", "false"); });
            bt.setAttribute("aria-checked", "true"); choisi = o; verifier();
          });
          groupe.appendChild(bt);
        });
        zone.appendChild(groupe);
      } else {
        champ = document.createElement("input");
        champ.type = "text"; champ.className = "champ-reponse"; champ.autocomplete = "off";
        champ.id = "q" + idx; champ.setAttribute("aria-label", "Ta réponse");
        champ.placeholder = {note: "ex. Fa# ou Sib", notes: "ex. Do Mi Sol", accord: "ex. Lam ou Sol", nombre: "un nombre"}[type] || "ta réponse";
        champ.addEventListener("keydown", function (ev) { if (ev.key === "Enter") verifier(); });
        zone.appendChild(champ);
        var bv = document.createElement("button"); bv.type = "button"; bv.className = "bouton-petit"; bv.textContent = "Vérifier";
        bv.addEventListener("click", verifier); zone.appendChild(bv);
      }
      var voir = document.createElement("button"); voir.type = "button"; voir.className = "bouton-lien"; voir.textContent = "Voir le corrigé";
      zone.appendChild(voir);
      var ecoute = null;
      if (q.getAttribute("data-ecoute")) {
        ecoute = document.createElement("button"); ecoute.type = "button"; ecoute.className = "bouton-petit"; ecoute.hidden = true;
        ecoute.textContent = "▶ Écouter la réponse";
        ecoute.addEventListener("click", function () {
          var notes = q.getAttribute("data-ecoute").split(","), mode = q.getAttribute("data-ecoute-mode");
          if (mode === "grille") window.Piano.jouerGrille(notes); else window.Piano.jouerNotes(notes, mode);
        });
        zone.appendChild(ecoute);
      }
      var retour = document.createElement("div"); retour.className = "retour"; retour.setAttribute("aria-live", "polite");
      q.insertBefore(zone, corrige || null);
      q.insertBefore(retour, corrige || null);
      var essais = 0;
      function montrerCorrige() {
        if (corrige) corrige.hidden = false;
        if (ecoute) ecoute.hidden = false;
        voir.hidden = true;
      }
      voir.addEventListener("click", montrerCorrige);
      function verifier() {
        var r = juger(type, champ ? champ.value : choisi, rep);
        // aide propre à la question, pour les réponses sans diagnostic précis (choix, nombre, mots)
        if (!r.ok && q.getAttribute("data-aide") && /^(choix|nombre|mots)$/.test(type) && String(champ ? champ.value : choisi || "").trim()) r.msg = q.getAttribute("data-aide");
        essais++;
        q.classList.toggle("juste", r.ok); q.classList.toggle("faux", !r.ok);
        retour.textContent = r.ok ? "✔ Juste !" : "✘ Pas encore. " + r.msg + (essais >= 2 ? " Tu peux aussi regarder le corrigé." : "");
        if (r.ok) montrerCorrige();
      }
    });
  }

  // ---------- bouton Hint : un nouveau clic montre l'indice suivant ----------
  // CTAT envoie une nouvelle demande d'indice à chaque clic sur Hint et réaffiche le 1er indice ;
  // pour voir les suivants, il faut cliquer sur « Next » dans la fenêtre des indices. Tant que
  // l'élève n'a rien fait d'autre depuis sa demande, un nouveau clic sur Hint avance donc d'un
  // indice (ou reste sur le dernier). Après une saisie ou Done, Hint redemande des indices à CTAT.
  var indicesEnCours = false;
  function initIndices() {
    if (!document.querySelector(".CTATHintButton")) return;
    document.addEventListener("click", function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      if (t.closest(".CTATHintButton")) {
        var w = document.querySelector(".CTATHintWindow");
        var suivant = w && w.classList.contains("CTATHintWindow--hint") && w.querySelector(".CTATHintWindow--next");
        if (indicesEnCours && suivant) {
          ev.stopImmediatePropagation(); ev.preventDefault();
          if (!suivant.disabled) suivant.click();
          return;
        }
        indicesEnCours = true;
      } else if (t.closest(".CTATDoneButton")) {
        indicesEnCours = false;
      }
    }, true);
    var autreAction = function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest(".CTATTextInput, .CTATComboBox")) indicesEnCours = false;
    };
    document.addEventListener("change", autreAction, true);
    document.addEventListener("keydown", function (ev) { if (ev.key === "Enter") autreAction(ev); }, true);
  }

  // ---------- navigation entre exercices ----------
  var LECONS = {"gamme.html": "lecon_gamme.html", "accord.html": "lecon_accords.html", "transposition.html": "lecon_transposition.html"};
  function navigation(q) {
    var page = location.pathname.split("/").pop();
    var l = document.getElementById("nav-lecon");
    if (l && LECONS[page]) l.href = LECONS[page];
    if (!q) return;
    var fichier = q.split("/").pop();
    fetch("problemes.json").then(function (r) { return r.json(); }).then(function (liste) {
      var meme = liste.filter(function (p) { return p.interface === page; });
      var i = meme.map(function (p) { return p.fichier; }).indexOf(fichier);
      var prog = document.getElementById("nav-progression");
      if (prog && i >= 0) prog.textContent = "Exercice " + (i + 1) + " sur " + meme.length;
      var suiv = document.getElementById("nav-suivant");
      if (!suiv) return;
      if (i >= 0 && i + 1 < meme.length) {
        suiv.href = page + "?question_file=../CognitiveModel/" + meme[i + 1].fichier;
        suiv.textContent = "Exercice suivant →";
      } else {
        suiv.href = "index.html";
        suiv.textContent = "Parcours terminé ✓ Retour à l'accueil";
      }
    }).catch(function () {});
  }

  // ---------- fin d'exercice : CTAT affiche un message en anglais, on le remplace ----------
  // On parcourt toute la page (y compris zones de texte, iframes et shadow DOM), car on ne sait
  // pas où le composant CTATHintWindow place son texte, ni s'il remplace son élément.
  var FIN_FR = "Bravo, exercice terminé ! Clique sur « Exercice suivant » en haut de la page.";
  var FIN_EN = /congratulations|you are done/i;
  function remplacerFin(racine, etat) {
    var w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, null, false), n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) {
        if (FIN_EN.test(n.nodeValue)) { n.nodeValue = etat.vu ? "" : FIN_FR; etat.vu = true; }
        continue;
      }
      if (n.tagName === "TEXTAREA" && FIN_EN.test(n.value)) { n.value = FIN_FR; etat.vu = true; }
      if (n.shadowRoot) remplacerFin(n.shadowRoot, etat);
      if (n.tagName === "IFRAME") { try { if (n.contentDocument && n.contentDocument.body) remplacerFin(n.contentDocument.body, etat); } catch (e) {} }
    }
    return etat.vu;
  }
  function surveillerFin() {
    setInterval(function () {
      if (document.body && remplacerFin(document.body, {vu: false})) exerciceTermine();
    }, 300);
  }
  function enregistrerFini() {
    var q = param("question_file");
    if (!q) return;
    var fichier = q.split("/").pop();
    try {
      var finis = JSON.parse(localStorage.getItem("piano_tuteur_finis") || "[]");
      if (finis.indexOf(fichier) < 0) {
        finis.push(fichier);
        localStorage.setItem("piano_tuteur_finis", JSON.stringify(finis));
      }
    } catch (e) {}
  }
  function exerciceTermine() {
    termine = true;
    enregistrerFini();
    var s = document.getElementById("nav-suivant");
    if (s) s.classList.add("pret");
    var prog = document.getElementById("nav-progression");
    if (prog && prog.textContent.indexOf("✓") < 0) prog.textContent += " · terminé ✓";
  }

  // Sans CTAT (aperçu hors ligne), on place de simples champs pour pouvoir essayer l'interface
  function modeApercu() {
    if (window.CTATTutor || window.CTAT || document.querySelector(".CTATTextInput input, .CTATComboBox select")) return;
    document.body.classList.add("apercu");
    document.querySelectorAll(".CTATTextInput").forEach(function (d) {
      if (!d.querySelector("input")) { var i = document.createElement("input"); i.className = "champ"; d.appendChild(i); }
    });
    document.querySelectorAll(".CTATComboBox").forEach(function (d) {
      if (d.querySelector("select")) return;
      var s = document.createElement("select");
      s.className = "champ";
      (d.getAttribute("data-ctat-labels") || "").split(",").forEach(function (lib) {
        var o = document.createElement("option"); o.value = lib; o.textContent = lib; s.appendChild(o);
      });
      d.appendChild(s);
    });
    document.querySelectorAll(".CTATHintWindow").forEach(function (d) { d.textContent = "Les indices du tuteur s'affichent ici (CTAT)."; });
    document.querySelectorAll(".CTATSkillWindow").forEach(function (d) { d.textContent = "Barres de compétences (CTAT)."; });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var z = document.getElementById("clavier");
    if (z) dessinerClavier(z);
    initialiserSaisieClavier();
    var b = document.getElementById("ecouter");
    if (b) b.addEventListener("click", ecouter);
    var bm = document.getElementById("ecouter-modele");
    if (bm) bm.addEventListener("click", ecouterBonneReponse);
    initQuestions();
    initIndices();
    afficherLexique();
    annoter(document.querySelectorAll(".chapeau, .lecon section > p, .lecon section > ul > li, .lecon section > ol > li, .consigne .aide"));
    document.addEventListener("input", rafraichir, true);
    document.addEventListener("change", rafraichir, true);
    document.addEventListener("focusout", rafraichir, true);
    setTimeout(modeApercu, 1500);
    surveillerFin();

    var q = param("question_file");
    navigation(q);
    var base = "../CognitiveModel/";
    var pTheorie = charger(base + "theorie.nools").then(function (src) {
      var noms = (src.match(/^function\s+\w+/gm) || []).map(function (s) { return s.replace(/^function\s+/, ""); });
      T = new Function(src + "\nreturn {" + noms.join(",") + "};")();
    });
    var pProbleme = q ? charger(q).then(function (src) { P = lireGlobals(src); }) : Promise.resolve();
    Promise.all([pTheorie, pProbleme]).then(function () {
      afficherProbleme(); rafraichir();
      annoter(document.querySelectorAll("#consigne-texte"));
    })
      .catch(function (e) { console.warn("piano.js : consigne non chargée", e); });
  });
})();
