// Couverture des erreurs : pour chaque problème et chaque case, on essaie toutes les
// saisies fausses plausibles et on compte celles qui ne reçoivent AUCUN message
// (case rouge sans explication). Usage : node tests/couverture_erreurs.js [--detail]
//   REGLES=ancien.nools node tests/couverture_erreurs.js   pour mesurer un autre modèle
// Chaque saisie est testée dans deux états : cases précédentes déjà justes (ordre normal)
// et aucune case remplie (élève qui commence par cette case).
const nools = require("nools");
const fs = require("fs"), path = require("path");
const T = require("./charger_theorie");
const DOSSIER = path.join(__dirname, "..", "CognitiveModel");
const REGLES = process.env.REGLES || "regles.nools";
const DETAIL = process.argv.includes("--detail");

function lireAvecImports(fichier, vus = new Set()) {
    if (vus.has(fichier)) return "";
    vus.add(fichier);
    const chemin = fichier === "regles.nools" ? path.resolve(DOSSIER, REGLES) : path.join(DOSSIER, fichier);
    return fs.readFileSync(chemin, "utf8").replace(/^\s*import\("([^"]+)"\);\s*$/gm, (_, f) => lireAvecImports(f, vus));
}

function compiler(probleme) {
    let src = lireAvecImports(probleme);
    src = src.replace(/modify\((\w+),\s*"(\w+)",\s*([^)]+)\);/g, "$1.$2 = $3; modify($1);");
    const ctx = {};
    const scope = {
        checkSAI(pred, cmp, buggy) {
            if (ctx.resultat) return false;
            const s = ctx.eleve;
            const ok = (a, b) => b === "don't_care" || String(a) === String(b);
            const egal = cmp ? cmp(s, pred) : (ok(s.selection, pred.selection) && ok(s.action, pred.action) && ok(s.input, pred.input));
            if (egal) { ctx.resultat = {correct: !buggy, message: null}; return true; }
            return false;
        },
        backtrack() {}, setProblemAttribute() {},
        setSuccessOrBugMsg(m) { if (ctx.resultat) ctx.resultat.message = m; },
        console
    };
    const flow = nools.compile(src, {name: probleme + Math.random(), scope});
    return {flow, ctx, globals: Object.fromEntries([...src.matchAll(/^global\s+(\w+)\s*=\s*(.+?);\s*$/gm)].map(m => {
        try { return [m[1], JSON.parse(m[2])]; } catch (e) { return [m[1], m[2]]; }
    }))};
}

async function essai(c, faites, eleve) {
    const Case = c.flow.getDefined("Case");
    const session = c.flow.getSession();
    await session.match();
    session.getFacts(Case).forEach(f => { if (faites.includes(f.nom)) { f.faite = true; session.modify(f); } });
    c.ctx.eleve = eleve; c.ctx.resultat = null;
    await session.match();
    session.dispose();
    return c.ctx.resultat;
}

// toutes les notes écrites avec une lettre et au plus une altération (21), plus des saisies illisibles
const NOTES = [];
T.lettres().forEach(l => ["bb", "b", "", "#", "##"].forEach(a => { if (a.length < 2) NOTES.push(l + a); }));
const ILLISIBLES = ["x", "12", "do ré"];
const ACCORDS = [];
NOTES.forEach(n => ["", "m", "dim"].forEach(q => ACCORDS.push(n + q)));

function cases(g) {
    if (g.TYPE === "gamme") return [2, 3, 4, 5, 6, 7].map(k => ({id: "deg" + k, juste: T.nomNote(T.noteDuDegre(g.TONIQUE, k)), genre: "note"}));
    if (g.TYPE === "accord") {
        const a = T.accordDuDegre(g.TONIQUE, g.DEGRE);
        return [{id: "fond", juste: T.nomNote(a[0]), genre: "note"}, {id: "tierce", juste: T.nomNote(a[1]), genre: "note"},
                {id: "quinte", juste: T.nomNote(a[2]), genre: "note"},
                {id: "qualite", juste: T.qualiteDuDegre(g.TONIQUE, g.DEGRE), genre: "qualite"},
                {id: "nom", juste: T.nomAccordDuDegre(g.TONIQUE, g.DEGRE), genre: "accord"}];
    }
    return String(g.PROGRESSION).split("-").map((d, i) => ({id: "acc" + (i + 1), juste: T.nomAccordDuDegre(g.CIBLE, parseInt(d, 10)), genre: "accord"}));
}
function faux(cs) {
    if (cs.genre === "note") return NOTES.filter(n => !T.memeNote(n, cs.juste)).concat(ILLISIBLES);
    if (cs.genre === "qualite") return ["", "majeur", "mineur", "diminué"].filter(q => !T.memeQualite(q, cs.juste));
    return ACCORDS.filter(n => !T.memeAccord(n, cs.juste)).concat(ILLISIBLES);
}

(async () => {
    const fichiers = fs.readdirSync(DOSSIER).filter(f => /^(gamme|accord|transposition)_/.test(f)).sort();
    let total = 0, sans = 0, fauxPositifs = 0;
    const parType = {};
    for (const f of fichiers) {
        const c = compiler(f);
        const liste = cases(c.globals);
        for (let i = 0; i < liste.length; i++) {
            const cs = liste[i];
            const action = cs.genre === "qualite" ? "UpdateComboBox" : "UpdateTextField";
            for (const etat of [liste.slice(0, i).map(x => x.id), []]) {
                for (const v of faux(cs)) {
                    const r = await essai(c, etat, {selection: cs.id, action, input: v});
                    const cle = c.globals.TYPE + " · " + cs.id.replace(/\d+$/, "");
                    parType[cle] = parType[cle] || {total: 0, sans: 0};
                    parType[cle].total++; total++;
                    if (r && r.correct) { fauxPositifs++; console.log("!!! accepté à tort :", f, cs.id, v); }
                    else if (!r || !r.message) {
                        parType[cle].sans++; sans++;
                        if (DETAIL) console.log("  sans message :", f, cs.id, "=", JSON.stringify(v), etat.length ? "(ordre normal)" : "(case remplie en premier)");
                    }
                }
            }
        }
        // bouton Done cliqué alors qu'il reste des cases
        const r = await essai(c, [], {selection: "done", action: "ButtonPressed", input: "-1"});
        parType["Done trop tôt"] = parType["Done trop tôt"] || {total: 0, sans: 0};
        parType["Done trop tôt"].total++; total++;
        if (!r || !r.message || r.correct) { parType["Done trop tôt"].sans++; sans++; }
    }
    console.log("\nModèle : " + REGLES + " · " + fichiers.length + " problèmes");
    Object.keys(parType).sort().forEach(k => {
        const p = parType[k];
        console.log("  " + k.padEnd(24) + String(p.sans).padStart(5) + " / " + String(p.total).padEnd(5) + " sans message (" + Math.round(100 * p.sans / p.total) + " %)");
    });
    console.log("Total : " + sans + " saisies fausses sans message sur " + total + " (" + (100 * sans / total).toFixed(1) + " %)" +
                (fauxPositifs ? " · " + fauxPositifs + " ACCEPTÉES À TORT" : ""));
    if (fauxPositifs || (process.env.EXIGER_ZERO && sans)) process.exitCode = 1;
})().catch(e => { console.error(e); process.exit(1); });
