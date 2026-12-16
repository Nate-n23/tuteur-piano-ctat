// Tests de la théorie musicale du modèle expert :  node tests/test_theorie.js
const T = require("./charger_theorie.js");
let ok = 0, ko = 0;
function eq(obtenu, attendu, msg) {
    const a = JSON.stringify(obtenu), b = JSON.stringify(attendu);
    if (a === b) { ok++; } else { ko++; console.log("ÉCHEC", msg, "| obtenu", a, "| attendu", b); }
}
const g = t => T.gammeMajeure(t).map(T.nomNote).join(" ");

// Gammes majeures des tonalités d'église et quelques autres
eq(g("Do"),  "Do Ré Mi Fa Sol La Si", "Do");
eq(g("Sol"), "Sol La Si Do Ré Mi Fa#", "Sol");
eq(g("Ré"),  "Ré Mi Fa# Sol La Si Do#", "Ré");
eq(g("La"),  "La Si Do# Ré Mi Fa# Sol#", "La");
eq(g("Mi"),  "Mi Fa# Sol# La Si Do# Ré#", "Mi");
eq(g("Fa"),  "Fa Sol La Sib Do Ré Mi", "Fa");
eq(g("Sib"), "Sib Do Ré Mib Fa Sol La", "Sib");
eq(g("Mib"), "Mib Fa Sol Lab Sib Do Ré", "Mib");
eq(g("Lab"), "Lab Sib Do Réb Mib Fa Sol", "Lab");

// Lecture des notes
eq(T.nomNote(T.lireNote("fa dièse")), "Fa#", "fa dièse");
eq(T.nomNote(T.lireNote("Si♭")), "Sib", "Si♭");
eq(T.nomNote(T.lireNote("si b")), "Sib", "si b");
eq(T.nomNote(T.lireNote("Bb")), "Sib", "Bb");
eq(T.nomNote(T.lireNote("F#")), "Fa#", "F#");
eq(T.nomNote(T.lireNote("re")), "Ré", "re");
eq(T.lireNote("bonjour"), null, "texte invalide");

// Demi-tons
eq([2, 3, 4, 5, 6, 7].map(T.estDemiTon), [false, false, true, false, false, false], "demi-ton entre 3 et 4");

// Accords des degrés en Do et en Sol
eq([1, 2, 3, 4, 5, 6, 7].map(d => T.nomAccordDuDegre("Do", d)), ["Do", "Rém", "Mim", "Fa", "Sol", "Lam", "Sidim"], "accords de Do");
eq([1, 2, 3, 4, 5, 6, 7].map(d => T.nomAccordDuDegre("Sol", d)), ["Sol", "Lam", "Sim", "Do", "Ré", "Mim", "Fa#dim"], "accords de Sol");
eq(T.accordDuDegre("Fa", 4).map(T.nomNote), ["Sib", "Ré", "Fa"], "IV en Fa");

// Lecture des accords
eq(T.memeAccord("Lam", "Lam"), true, "Lam");
eq(T.memeAccord("La m", "Lam"), true, "La m");
eq(T.memeAccord("La mineur", "Lam"), true, "La mineur");
eq(T.memeAccord("Am", "Lam"), true, "Am");
eq(T.memeAccord("La", "Lam"), false, "La ≠ Lam");
eq(T.memeAccord("Sib", "Sib"), true, "Sib majeur");
eq(T.memeAccord("Si°", "Sidim"), true, "Si°");
eq(T.memeAccord("Bdim", "Sidim"), true, "Bdim");
eq(T.memeAccord("Fa#dim", "Fa#dim"), true, "Fa#dim");
eq(T.memeAccord("Mim", "Mim"), true, "Mim");
eq(T.memeAccord("Mi m", "Mim"), true, "Mi m");

// Qualités
eq(T.memeQualite("mineur", "mineur"), true, "mineur");
eq(T.memeQualite("m", "mineur"), true, "m");
eq(T.memeQualite("M", "majeur"), true, "M");
eq(T.memeQualite("Diminué", "diminué"), true, "Diminué");

// Détecteurs d'erreurs
eq(T.enharmonieFausse("La#", "Sib"), true, "La# au lieu de Sib");
eq(T.alterationFausse("Fa", "Fa#"), true, "Fa au lieu de Fa#");
eq(T.alterationFausse("Fa#", "Fa#"), false, "Fa# correct");

// Messages d'orientation (aucune ne doit contenir la réponse attendue)
const contient = (m, mot) => new RegExp("(^|[^A-Za-zéû])" + mot + "([^A-Za-z#béû]|$)").test(m);
eq(T.alterationsTexte("Do"), "aucune altération (que des touches blanches)", "altérations de Do");
eq(T.alterationsTexte("Sib"), "2 altérations : Sib et Mib", "altérations de Sib");
eq(T.degreDansGamme("Sol", T.lireNote("Fa#")), 7, "Fa# degré 7 de Sol");
eq(T.degreDansGamme("Sol", T.lireNote("Fa")), 0, "Fa hors de Sol");
eq(/reconnais/.test(T.orientationGamme("Fa", 4, "x")), true, "saisie illisible");
eq(/lettre suivante/.test(T.orientationGamme("Fa", 4, "Do")), true, "gamme : mauvaise lettre");
eq(/partie de l'accord, mais ce n'est pas la tierce/.test(T.orientationNoteAccord("Do", 6, 1, "Mi")), true, "quinte écrite dans la tierce");
eq(/pas dans la gamme de Sol/.test(T.orientationNoteAccord("Sol", 6, 0, "Fa")), true, "fondamentale hors gamme");
eq(/degré 5, pas le degré 6/.test(T.orientationNoteAccord("Do", 6, 0, "Sol")), true, "fondamentale : autre degré");
eq(/bonne touche/.test(T.orientationNoteAccord("Fa", 4, 0, "La#")), true, "fondamentale enharmonique");
eq(/degré 2, pas le degré 6/.test(T.orientationNomAccord("Ré", 6, "Mim", true)), true, "transposition : autre degré");
eq(/pas dans la gamme de Ré/.test(T.orientationNomAccord("Ré", 6, "Fa", true)), true, "transposition : hors gamme");
eq(/sa tierce ou sa quinte/.test(T.orientationNomAccord("Do", 6, "Do", false)), true, "nom commencé par la tierce");
eq(contient(T.orientationNoteAccord("Do", 6, 0, "Sol"), "La"), false, "le message ne donne pas la réponse");

console.log(`${ok} tests réussis, ${ko} échecs`);
process.exit(ko ? 1 : 0);
