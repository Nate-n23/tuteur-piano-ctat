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
  function jouer(midi, debut, duree) {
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
    var el = touches[midi];
    if (el) {
      setTimeout(function () { el.classList.add("jouee"); }, (debut || 0) * 1000);
      setTimeout(function () { el.classList.remove("jouee"); }, ((debut || 0) + 0.35) * 1000);
    }
  }

  // ---------- clavier ----------
  function dessinerClavier(zone) {
    var noms = ["Do", "Do#", "Ré", "Ré#", "Mi", "Fa", "Fa#", "Sol", "Sol#", "La", "La#", "Si"];
    var blanches = [0, 2, 4, 5, 7, 9, 11], larg = 100 / 14;
    var iBlanche = 0;
    for (var k = 0; k < 24; k++) {
      var midi = CLAVIER_DEBUT + k, pc = k % 12, el = document.createElement("div");
      if (blanches.indexOf(pc) >= 0) {
        el.className = "blanche"; el.style.left = (iBlanche * larg) + "%"; el.style.width = larg + "%";
        el.textContent = pc === 0 ? "Do" + (4 + Math.floor(k / 12)) : "";
        iBlanche++;
      } else {
        el.className = "noire"; el.style.left = (iBlanche * larg - larg * 0.3) + "%"; el.style.width = (larg * 0.6) + "%";
      }
      el.title = noms[pc];
      (function (m) { el.addEventListener("mousedown", function () { jouer(m); }); })(midi);
      zone.appendChild(el); touches[midi] = el;
    }
  }
  function allumer(midis) {
    Object.keys(touches).forEach(function (m) { touches[m].classList.remove("allumee"); });
    midis.forEach(function (m) { if (touches[m]) touches[m].classList.add("allumee"); });
  }

  // ---------- lecture des réponses de l'élève ----------
  function valeur(id) {
    var el = document.getElementById(id);
    if (!el) return "";
    var champ = el.matches("input,textarea") ? el : el.querySelector("input,textarea");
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
    jouerGrille: function (accords) {
      if (!T) return;
      accords.forEach(function (nom, i) {
        var a = T.lireAccord(nom);
        if (a) versMidi(triade(a)).forEach(function (m) { jouer(m - (m >= 72 ? 12 : 0), i * 1.1, 1.0); });
      });
    }
  };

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
  function exerciceTermine() {
    var s = document.getElementById("nav-suivant");
    if (s) s.classList.add("pret");
    var prog = document.getElementById("nav-progression");
    if (prog && prog.textContent.indexOf("✓") < 0) prog.textContent += " · terminé ✓";
  }

  // Sans CTAT (aperçu hors ligne), on place de simples champs pour pouvoir essayer l'interface
  function modeApercu() {
    if (window.CTATTutor || window.CTAT || document.querySelector(".CTATTextInput input")) return;
    document.body.classList.add("apercu");
    document.querySelectorAll(".CTATTextInput").forEach(function (d) {
      if (!d.querySelector("input")) { var i = document.createElement("input"); i.className = "champ"; d.appendChild(i); }
    });
    document.querySelectorAll(".CTATHintWindow").forEach(function (d) { d.textContent = "Les indices du tuteur s'affichent ici (CTAT)."; });
    document.querySelectorAll(".CTATSkillWindow").forEach(function (d) { d.textContent = "Barres de compétences (CTAT)."; });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var z = document.getElementById("clavier");
    if (z) dessinerClavier(z);
    var b = document.getElementById("ecouter");
    if (b) b.addEventListener("click", ecouter);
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
    Promise.all([pTheorie, pProbleme]).then(function () { afficherProbleme(); rafraichir(); })
      .catch(function (e) { console.warn("piano.js : consigne non chargée", e); });
  });
})();
