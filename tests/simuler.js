// Banc d'essai : exécute le vrai modèle Nools hors de CTAT, avec un petit
// traceur qui imite checkSAI / backtrack / Hint / setSuccessOrBugMsg.
// Usage : node tests/simuler.js
// Limite : ce n'est pas le traceur de CTAT ; il sert à vérifier la syntaxe
// des fichiers .nools et la logique des règles avant de passer dans CTAT.
const nools = require("nools");
const fs = require("fs"), path = require("path");
let DOSSIER = path.join(__dirname, "..", "CognitiveModel");   // changé par simuler_tuto.js
const REGLES = process.env.REGLES || "regles.nools";   // pour comparer deux versions du modèle

function lireAvecImports(fichier, vus = new Set()) {
    if (vus.has(fichier)) return "";
    vus.add(fichier);
    const chemin = (fichier === "regles.nools") ? path.resolve(DOSSIER, REGLES) : path.join(DOSSIER, fichier);
    let src = fs.readFileSync(chemin, "utf8");
    return src.replace(/^\s*import\("([^"]+)"\);\s*$/gm, (_, f) => lireAvecImports(f, vus));
}

function charger(probleme) {
    let src = lireAvecImports(probleme);
    // CTAT utilise modify(fait, "champ", valeur) ; nools utilise modify(fait)
    src = src.replace(/modify\((\w+),\s*"(\w+)",\s*([^)]+)\);/g, "$1.$2 = $3; modify($1);");
    // Comme dans CTAT : un pas n'est conservé que si la règle appelle halt() ;
    // sinon le traceur restaure l'état précédent quand l'agenda se vide.
    src = src.replace(/\bhalt\(\);/g, "__halt(); halt();");
    const ctx = {};
    const scope = {
        checkSAI(pred, cmp, buggy) {
            const hints = ctx.hintsEnCours; ctx.hintsEnCours = [];
            if (ctx.resultat) return false;
            const s = ctx.eleve;
            if (ctx.mode === "indice") {
                // comme CTAT : on retient la première chaîne qui produit des indices
                if (!buggy && hints.length) ctx.resultat = {prediction: pred, indices: hints.map(h => h.msg)};
                return false;
            }
            // Comme dans CTAT : un comparateur fourni décide SEUL (sélection, action et entrée) ;
            // sans comparateur, comparaison standard des trois champs.
            const ok = (a, b) => b === "don't_care" || String(a) === String(b);
            const egal = cmp ? cmp(s, pred)
                             : (ok(s.selection, pred.selection) && ok(s.action, pred.action) && ok(s.input, pred.input));
            if (egal) { ctx.resultat = {correct: !buggy, message: null, case: pred.selection}; return true; }
            return false;
        },
        backtrack() {},
        __halt() { ctx.arrete = true; },
        setProblemAttribute() {},
        setSuccessOrBugMsg(m) { if (ctx.resultat) ctx.resultat.message = m; },
        console
    };
    const flow = nools.compile(src, {name: probleme + Math.random(), scope});
    return {flow, ctx};
}

async function cycle(probleme, faites, mode, eleve) {
    const {flow, ctx} = charger(probleme);
    const Hint = flow.getDefined("Hint"), Case = flow.getDefined("Case");
    const session = flow.getSession();
    ctx.hintsEnCours = [];
    session.on("assert", f => { if (f instanceof Hint) ctx.hintsEnCours.push(f); });
    await session.match();                       // bootstrap (s'arrête sur halt)
    session.getFacts(Case).forEach(c => { if (faites.includes(c.nom)) { c.faite = true; session.modify(c); } });
    ctx.mode = mode; ctx.eleve = eleve; ctx.resultat = null; ctx.arrete = false;
    await session.match();
    if (ctx.resultat && mode === "pas") ctx.resultat.conserve = ctx.arrete;
    session.dispose();
    return ctx.resultat;
}

async function scenario(titre, probleme, pas) {
    console.log("\n=== " + titre + " (" + probleme + ")");
    const faites = [];
    for (const p of pas) {
        if (p.indice) {
            const r = await cycle(probleme, faites, "indice", {});
            console.log("  [indice] case attendue :", r && r.prediction.selection, "→", r && r.prediction.input);
            (r ? r.indices : []).forEach((h, i) => console.log("     " + (i + 1) + ". " + h));
            continue;
        }
        const action = p.sel === "done" ? "ButtonPressed" : (p.sel === "qualite" ? "UpdateComboBox" : "UpdateTextField");
        const r = await cycle(probleme, faites, "pas", {selection: p.sel, action, input: p.val});
        let verdict = !r ? "FAUX (aucune règle)" : r.correct ? (r.conserve ? "CORRECT" : "CORRECT-MAIS-ÉTAT-PERDU") : "ERREUR RECONNUE";
        console.log(`  ${p.sel} = ${p.val} → ${verdict}${r && r.message ? " : " + r.message : ""}`);
        if (r && r.case !== p.sel) { console.log("  !!! la règle visait la case " + r.case + ", pas " + p.sel); process.exitCode = 1; }
        if (r && r.correct && r.conserve) faites.push(r.case);
        if (p.attendu && p.attendu !== verdict.split(" ")[0]) { console.log("  !!! attendu : " + p.attendu); process.exitCode = 1; }
    }
}

async function verifierErreursRepetees() {
    const {flow, ctx} = charger("accord_sol_6.nools");
    const Case = flow.getDefined("Case");
    const session = flow.getSession();
    ctx.hintsEnCours = [];
    await session.match();
    const qualite = session.getFacts(Case).find(c => c.nom === "qualite");
    ctx.mode = "pas";
    for (const input of ["majeur", "diminué"]) {
        ctx.eleve = {selection: "qualite", action: "UpdateComboBox", input};
        ctx.resultat = null;
        ctx.arrete = false;
        await session.match();
        if (!ctx.resultat || ctx.resultat.correct || !ctx.resultat.message.includes(input)) {
            throw new Error("La qualité erronée « " + input + " » n'a pas reçu de message.");
        }
    }
    if (qualite.erreurs !== 2) throw new Error("La case qualité n'a pas été réactivée après chaque erreur.");
    session.dispose();
    console.log("Réponses erronées répétées sur une même case : OK");
}

module.exports = {scenario, utiliserDossier: d => { DOSSIER = d; }};

if (require.main === module) (async () => {
    await verifierErreursRepetees();
    await scenario("Gamme de Fa : chemin correct avec erreurs typiques", "gamme_fa.nools", [
        {sel: "deg2", val: "sol", attendu: "CORRECT"},
        {indice: true},
        {sel: "deg3", val: "La", attendu: "CORRECT"},
        {sel: "deg4", val: "Si", attendu: "ERREUR"},
        {sel: "deg4", val: "La#", attendu: "ERREUR"},
        {indice: true},
        {sel: "deg4", val: "Si♭", attendu: "CORRECT"},
        {sel: "deg5", val: "Do#", attendu: "ERREUR"},
        {sel: "deg5", val: "Do", attendu: "CORRECT"},
        {sel: "deg7", val: "Mi", attendu: "CORRECT"},
        {indice: true},
        {sel: "deg6", val: "Ré", attendu: "CORRECT"},
        {indice: true},
        {sel: "done", val: "-1", attendu: "CORRECT"},
    ]);
    await scenario("Gamme de Ré : altérations", "gamme_re.nools", [
        {sel: "deg2", val: "Mi", attendu: "CORRECT"},
        {sel: "deg3", val: "Fa", attendu: "ERREUR"},
        {sel: "deg3", val: "Fa dièse", attendu: "CORRECT"},
        {sel: "deg4", val: "Sol#", attendu: "ERREUR"},
    ]);
    await scenario("Accord du degré 6 en Do", "accord_do_6.nools", [
        {indice: true},
        {sel: "fond", val: "Si", attendu: "ERREUR"},
        {sel: "fond", val: "La", attendu: "CORRECT"},
        {sel: "tierce", val: "Do#", attendu: "ERREUR"},
        {sel: "tierce", val: "Si", attendu: "ERREUR"},
        {sel: "tierce", val: "Do", attendu: "CORRECT"},
        {sel: "quinte", val: "Mi", attendu: "CORRECT"},
        {sel: "qualite", val: "majeur", attendu: "ERREUR"},
        {indice: true},
        {sel: "qualite", val: "mineur", attendu: "CORRECT"},
        {sel: "nom", val: "La", attendu: "ERREUR"},
        {sel: "nom", val: "Am", attendu: "CORRECT"},
        {sel: "done", val: "-1", attendu: "CORRECT"},
    ]);
    await scenario("Accord du degré 6 en Do : le test de Nathan (cases dans le désordre)", "accord_do_6.nools", [
        {sel: "fond", val: "la", attendu: "CORRECT"},
        {sel: "tierce", val: "do#", attendu: "ERREUR"},
        {sel: "quinte", val: "mi", attendu: "CORRECT"},
        {sel: "qualite", val: "majeur", attendu: "ERREUR"},
        {sel: "nom", val: "A", attendu: "ERREUR"},
        {indice: true},
        {sel: "tierce", val: "do", attendu: "CORRECT"},
        {sel: "qualite", val: "mineur", attendu: "CORRECT"},
        {sel: "nom", val: "Am", attendu: "CORRECT"},
        {sel: "done", val: "-1", attendu: "CORRECT"},
    ]);
    await scenario("Gamme de Sol : capture de Nathan (fa en degré 4)", "gamme_sol.nools", [
        {sel: "deg4", val: "fa", attendu: "ERREUR"},
        {sel: "deg4", val: "do", attendu: "CORRECT"},
        {sel: "deg7", val: "fa", attendu: "ERREUR"},
        {sel: "deg7", val: "fa#", attendu: "CORRECT"},
    ]);
    await scenario("Accord du degré 6 en Sol : capture de Nathan", "accord_sol_6.nools", [
        {sel: "quinte", val: "mi", attendu: "ERREUR"},
        {sel: "fond", val: "mi", attendu: "CORRECT"},
        {sel: "tierce", val: "do#", attendu: "ERREUR"},
        {sel: "quinte", val: "mi", attendu: "ERREUR"},
        {sel: "qualite", val: "majeur", attendu: "ERREUR"},
        {sel: "nom", val: "Am", attendu: "ERREUR"},
        {sel: "nom", val: "E", attendu: "ERREUR"},
        {indice: true},
        {sel: "tierce", val: "sol", attendu: "CORRECT"},
        {sel: "quinte", val: "si", attendu: "CORRECT"},
        {sel: "qualite", val: "mineur", attendu: "CORRECT"},
        {sel: "nom", val: "Em", attendu: "CORRECT"},
        {sel: "done", val: "-1", attendu: "CORRECT"},
    ]);
    await scenario("Accord du degré 6 en Do : degré voisin écrit dans une autre case", "accord_do_6.nools", [
        {sel: "tierce", val: "sol", attendu: "ERREUR"},
        {sel: "fond", val: "sol", attendu: "ERREUR"},
        {sel: "fond", val: "la", attendu: "CORRECT"},
    ]);
    await scenario("Gamme de Do dans le désordre", "gamme_do.nools", [
        {sel: "deg5", val: "Sol", attendu: "CORRECT"},
        {sel: "deg3", val: "Mi", attendu: "CORRECT"},
        {indice: true},
        {sel: "deg2", val: "Ré", attendu: "CORRECT"},
        {sel: "deg4", val: "Fa#", attendu: "ERREUR"},
        {sel: "deg4", val: "Fa", attendu: "CORRECT"},
        {sel: "deg7", val: "Si", attendu: "CORRECT"},
        {sel: "deg6", val: "La", attendu: "CORRECT"},
        {sel: "done", val: "-1", attendu: "CORRECT"},
    ]);
    await scenario("Accord du degré 7 en Do (diminué)", "accord_do_7.nools", [
        {sel: "fond", val: "Si", attendu: "CORRECT"},
        {sel: "tierce", val: "Ré", attendu: "CORRECT"},
        {sel: "quinte", val: "Fa#", attendu: "ERREUR"},
        {sel: "quinte", val: "Fa", attendu: "CORRECT"},
        {sel: "qualite", val: "dim", attendu: "CORRECT"},
        {sel: "nom", val: "Si°", attendu: "CORRECT"},
    ]);
    await scenario("Transposition 1-6-4-5 de Do vers Ré", "transposition_do_re.nools", [
        {indice: true},
        {sel: "acc1", val: "Ré", attendu: "CORRECT"},
        {sel: "acc2", val: "Lam", attendu: "ERREUR"},
        {sel: "acc2", val: "Si", attendu: "ERREUR"},
        {sel: "acc2", val: "Sim", attendu: "CORRECT"},
        {sel: "acc3", val: "Sol", attendu: "CORRECT"},
        {sel: "acc4", val: "A", attendu: "CORRECT"},
        {sel: "done", val: "-1", attendu: "CORRECT"},
    ]);
    await scenario("Gamme de Mi majeur (nouveau problème)", "gamme_mi.nools", [
        {sel: "deg2", val: "Fa#", attendu: "CORRECT"},
        {sel: "deg3", val: "Sol#", attendu: "CORRECT"},
        {sel: "deg4", val: "La", attendu: "CORRECT"},
        {sel: "deg5", val: "Si", attendu: "CORRECT"},
        {sel: "deg6", val: "Do#", attendu: "CORRECT"},
        {sel: "deg7", val: "Ré#", attendu: "CORRECT"},
        {sel: "done", val: "-1", attendu: "CORRECT"},
    ]);
    await scenario("Gamme de Réb majeur (nouveau problème)", "gamme_reb.nools", [
        {sel: "deg2", val: "Mib", attendu: "CORRECT"},
        {sel: "deg3", val: "Fa", attendu: "CORRECT"},
        {sel: "deg4", val: "Sol", attendu: "ERREUR"},
        {sel: "deg4", val: "Fa#", attendu: "ERREUR"},
        {sel: "deg4", val: "Solb", attendu: "CORRECT"},
        {sel: "deg5", val: "Lab", attendu: "CORRECT"},
        {sel: "deg6", val: "Sib", attendu: "CORRECT"},
        {sel: "deg7", val: "Do", attendu: "CORRECT"},
        {sel: "done", val: "-1", attendu: "CORRECT"},
    ]);
    await scenario("Accord du degré 3 en Mib (nouveau problème)", "accord_mib_3.nools", [
        {sel: "fond", val: "Sol", attendu: "CORRECT"},
        {sel: "tierce", val: "Sib", attendu: "CORRECT"},
        {sel: "quinte", val: "Ré", attendu: "CORRECT"},
        {sel: "qualite", val: "mineur", attendu: "CORRECT"},
        {sel: "nom", val: "Gm", attendu: "CORRECT"},
        {sel: "done", val: "-1", attendu: "CORRECT"},
    ]);
    await scenario("Orientation : erreurs hors des erreurs typiques et Done trop tôt", "transposition_do_re.nools", [
        {sel: "done", val: "-1", attendu: "ERREUR"},
        {sel: "acc1", val: "bonjour", attendu: "ERREUR"},
        {sel: "acc1", val: "Ré", attendu: "CORRECT"},
        {sel: "acc2", val: "Mim", attendu: "ERREUR"},
        {sel: "acc2", val: "Fa", attendu: "ERREUR"},
        {sel: "acc2", val: "Sim", attendu: "CORRECT"},
    ]);
    // tous les problèmes se chargent et donnent un premier indice
    const fichiers = fs.readdirSync(DOSSIER).filter(f => /^(gamme|accord|transposition)_/.test(f));
    for (const f of fichiers) {
        const r = await cycle(f, [], "indice", {});
        if (!r) { console.log("!!! pas d'indice pour", f); process.exitCode = 1; }
    }
    console.log(`\nChargement des ${fichiers.length} problèmes : ` + (process.exitCode ? "PROBLÈME" : "OK"));
})().catch(e => { console.error(e); process.exit(1); });
