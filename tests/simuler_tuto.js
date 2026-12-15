// Teste le mini-tuteur du tutoriel (dossier tuto/) avec le vrai moteur Nools.
// Usage : node tests/simuler_tuto.js
const path = require("path");
const {scenario, utiliserDossier} = require("./simuler");
utiliserDossier(path.join(__dirname, "..", "tuto"));

(async () => {
    await scenario("Tuto : 47 + 38, chemin avec erreurs typiques", "addition_1.nools", [
        {indice: true},
        {sel: "unites", val: "15", attendu: "ERREUR"},
        {sel: "unites", val: "5", attendu: "CORRECT"},
        {sel: "dizaines", val: "7", attendu: "ERREUR"},
        {indice: true},
        {sel: "retenue", val: "2", attendu: "FAUX"},
        {sel: "retenue", val: "1", attendu: "CORRECT"},
        {sel: "done", val: "-1", attendu: "FAUX"},
        {sel: "dizaines", val: " 8", attendu: "CORRECT"},
        {indice: true},
        {sel: "done", val: "-1", attendu: "CORRECT"},
    ]);
    await scenario("Tuto : 26 + 59, cases dans le désordre", "addition_2.nools", [
        {sel: "dizaines", val: "8", attendu: "CORRECT"},
        {sel: "retenue", val: "5", attendu: "FAUX"},
        {sel: "unites", val: "1", attendu: "FAUX"},
        {sel: "retenue", val: "1", attendu: "CORRECT"},
        {sel: "unites", val: "5", attendu: "CORRECT"},
        {sel: "done", val: "-1", attendu: "CORRECT"},
    ]);
    console.log("\nTutoriel : " + (process.exitCode ? "PROBLÈME" : "OK"));
})();
