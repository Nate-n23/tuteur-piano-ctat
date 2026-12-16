// Captures d'écran du tuteur pour le rapport.
//
// Prérequis : le serveur tourne dans un autre terminal (./lancer.sh) et CTAT a déjà été
// chargé une fois avec internet (HTML/lib/ rempli). Puis, à la racine du dépôt :
//   npm install
//   npx playwright install chromium
//   node outils/captures.js
// Les images sont écrites dans captures/ (une ligne par image dans le terminal).
// Si une étape affiche « ÉCHEC » ou si une image ne montre pas la réponse attendue,
// inspecter (F12) les composants CTAT #fond, #hint et #done, puis adapter ecrire() ou cliquer().
const { chromium } = require("playwright");
const fs = require("fs");

const BASE = process.env.BASE || "http://localhost:8000/HTML/";
const DOSSIER = "captures";
const PAUSE = 900;   // laisse au tuteur le temps de répondre

const pause = (page, ms = PAUSE) => page.waitForTimeout(ms);

// Écrit une réponse dans une case CTAT (id = sélection) et valide avec Entrée.
async function ecrire(page, id, texte) {
  const champ = page.locator(`#${id} input, #${id} textarea`).first();
  const cible = (await champ.count()) ? champ : page.locator(`#${id}`);
  await cible.click();
  await page.keyboard.press("Control+A");
  await page.keyboard.type(texte);
  await page.keyboard.press("Enter");
  await pause(page);
}

async function choisirQualite(page, qualite) {
  await page.locator("#qualite select").selectOption({ label: qualite });
  await pause(page);
}

async function attendreMessage(page, texte) {
  await page.waitForFunction((attendu) => {
    const zone = document.querySelector("#HintWindow");
    return zone && zone.innerText.includes(attendu);
  }, texte);
}

async function cliquer(page, id) {
  const bouton = page.locator(`#${id} button, #${id} input, #${id}`).first();
  await bouton.click();
  await pause(page);
}

async function ouvrirExercice(page, interfaceHtml, fichier) {
  await page.goto(`${BASE}${interfaceHtml}?question_file=../CognitiveModel/${fichier}`, { waitUntil: "domcontentloaded" });
  await page.locator(".CTATTextInput input, .CTATComboBox select").first().waitFor();
  await page.waitForFunction(() => {
    const consigne = document.querySelector("#consigne-texte");
    return consigne && !consigne.textContent.includes("Chargement");
  }, null, { timeout: 20000 });
  await pause(page, 1000);
}

const echecsEtapes = [];

// Continue les captures pour diagnostic, mais une étape échouée rend le script non réussi.
async function etape(nom, action) {
  try { await action(); }
  catch (e) {
    const message = `${nom} (${e.message.split("\n")[0]})`;
    echecsEtapes.push(message);
    console.error(`  ÉCHEC : ${message}`);
  }
}

async function capture(page, nom, options = {}) {
  await page.screenshot({ path: `${DOSSIER}/${nom}.png`, ...options });
  console.log(`  ${DOSSIER}/${nom}.png`);
}

(async () => {
  let navigateur;
  const erreurs = [];
  try {
    fs.mkdirSync(DOSSIER, { recursive: true });
    navigateur = await chromium.launch();
    const page = await navigateur.newPage({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 2 });
    page.setDefaultTimeout(8000);
    page.on("pageerror", (e) => erreurs.push(e.message));

  // 1. Accueil et leçons
  await page.goto(BASE + "index.html"); await pause(page);
  await capture(page, "01_accueil", { fullPage: true });
  await page.goto(BASE + "lecon_gamme.html"); await pause(page);
  await etape("écouter la gamme de Sol", () => page.getByText("Écouter la gamme de Sol").click());
  await pause(page, 600);
  await capture(page, "02_lecon_gamme");
  await page.goto(BASE + "lecon_accords.html"); await pause(page);
  await capture(page, "03_lecon_accords", { fullPage: true });

  // 2. Gamme de Sol : erreur typique, puis indices
  await ouvrirExercice(page, "gamme.html", "gamme_sol.nools");
  await etape("réponses de la gamme", async () => {
    await ecrire(page, "deg2", "La"); await ecrire(page, "deg3", "Si"); await ecrire(page, "deg7", "Fa");
    await attendreMessage(page, "un demi-ton seulement");
  });
  await capture(page, "04_gamme_erreur_typique");
  await etape("bouton Hint", async () => { await cliquer(page, "hint"); await cliquer(page, "hint"); });
  await capture(page, "05_gamme_indices");

  // 3. Accord du degré 6 en Sol : erreurs, corrections, fin
  await ouvrirExercice(page, "accord.html", "accord_sol_6.nools");
  await etape("fondamentale et tierce", async () => { await ecrire(page, "fond", "Mi"); await ecrire(page, "tierce", "Fa#"); });
  await capture(page, "06_accord_erreur_tierce");
  await etape("qualité", async () => {
    await choisirQualite(page, "majeur");
    await attendreMessage(page, "La qualité « majeur »");
  });
  await capture(page, "07_accord_erreur_qualite");
  await etape("corrections", async () => {
    await ecrire(page, "tierce", "Sol"); await ecrire(page, "quinte", "Si");
    await choisirQualite(page, "mineur"); await ecrire(page, "nom", "Em");
  });
  await etape("bouton Done", () => cliquer(page, "done"));
  await pause(page, 1200);
  await capture(page, "08_accord_termine");
  await etape("fenêtre des compétences", async () => {
    await page.locator("#skills").screenshot({ path: `${DOSSIER}/10_competences.png` });
    console.log(`  ${DOSSIER}/10_competences.png`);
  });

  // 4. Transposition : accord de départ recopié (erreur typique)
  await ouvrirExercice(page, "transposition.html", "transposition_do_sol.nools");
  await etape("réponses de la transposition", async () => { await ecrire(page, "acc1", "Sol"); await ecrire(page, "acc2", "Fa"); });
  await capture(page, "09_transposition_erreur");

  // 5. Ajouts pour débutants : leçon 0, « Je vérifie », message d'orientation
  await page.goto(BASE + "lecon_bases.html"); await pause(page);
  await capture(page, "11_lecon_bases");
  await page.goto(BASE + "lecon_gamme.html"); await pause(page);
  await etape("Je vérifie", async () => {
    const q = page.locator(".question").nth(2);
    await q.scrollIntoViewIfNeeded();
    await q.locator("input").fill("La#"); await q.locator("button", { hasText: "Vérifier" }).click();
    await page.locator(".question").nth(3).locator("input").fill("Fa#");
    await page.locator(".question").nth(3).locator("input").press("Enter");
  });
  await capture(page, "12_je_verifie");
  await ouvrirExercice(page, "accord.html", "accord_sol_6.nools");
  await etape("erreur hors des erreurs typiques", async () => {
    await ecrire(page, "fond", "Mi"); await ecrire(page, "quinte", "Fa");
    await attendreMessage(page, "pas dans la gamme");
  });
  await capture(page, "13_orientation");

    if (erreurs.length) console.error("Erreurs JavaScript dans les pages :\n  " + erreurs.join("\n  "));
    if (erreurs.length || echecsEtapes.length) {
      if (echecsEtapes.length) console.error("Étapes en échec :\n  " + echecsEtapes.join("\n  "));
      process.exitCode = 1;
    }
    console.log("Terminé. Vérifie chaque image ; en cas d'échec, voir le commentaire en tête du fichier.");
  } catch (erreur) {
    console.error("Échec du scénario de captures :", erreur);
    if (erreurs.length) console.error("Erreurs JavaScript dans les pages :\n  " + erreurs.join("\n  "));
    process.exitCode = 1;
  } finally {
    if (navigateur) await navigateur.close();
  }
})();
