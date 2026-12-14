// Charge les fonctions de theorie.nools dans Node pour les tester
const fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "CognitiveModel", "theorie.nools"), "utf8");
const noms = [...src.matchAll(/^function\s+(\w+)/gm)].map(m => m[1]);
module.exports = new Function(src + "\nreturn {" + noms.join(",") + "};")();
