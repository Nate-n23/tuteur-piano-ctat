// Tests UI réels : le tutoriel CTAT tourne dans Chromium via le serveur local.
// Prérequis : npm install, npx playwright install chromium, puis npm test.
const assert = require("assert");
const http = require("http");
const net = require("net");
const path = require("path");
const { spawn } = require("child_process");
const { chromium } = require("playwright");

const RACINE = path.join(__dirname, "..");

function portDisponible() {
  return new Promise((resolve, reject) => {
    const serveur = net.createServer();
    serveur.once("error", reject);
    serveur.listen(0, "127.0.0.1", () => {
      const port = serveur.address().port;
      serveur.close(error => error ? reject(error) : resolve(port));
    });
  });
}

function attendre(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function verifierServeur(url) {
  return new Promise((resolve, reject) => {
    const requete = http.get(url, reponse => {
      reponse.resume();
      resolve(reponse.statusCode);
    });
    requete.setTimeout(1000, () => requete.destroy(new Error("Délai serveur dépassé")));
    requete.once("error", reject);
  });
}

async function attendreDemarrage(serveur, url, sortieServeur, erreurDemarrage) {
  const limite = Date.now() + 15000;
  let derniereErreur;
  while (Date.now() < limite) {
    if (serveur.exitCode !== null) {
      throw new Error("Le serveur s'est arrêté : " + sortieServeur());
    }
    if (erreurDemarrage()) throw erreurDemarrage();
    try {
      if (await verifierServeur(url) === 200) return;
    } catch (erreur) {
      derniereErreur = erreur;
    }
    await attendre(100);
  }
  throw new Error("Le serveur n'a pas démarré : " + (derniereErreur || sortieServeur()));
}

async function attendreMessage(page, texte) {
  await page.waitForFunction(attendu => {
    const zone = document.querySelector("#HintWindow");
    return zone && zone.innerText.includes(attendu);
  }, texte);
}

(async () => {
  const port = await portDisponible();
  const base = `http://127.0.0.1:${port}`;
  const python = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
  const serveur = spawn(python, ["serveur.py", String(port)], {
    cwd: RACINE,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"]
  });
  let sortie = "";
  let erreurDemarrage;
  serveur.stdout.on("data", donnees => { sortie += donnees.toString(); });
  serveur.stderr.on("data", donnees => { sortie += donnees.toString(); });
  serveur.once("error", erreur => { erreurDemarrage = erreur; });
  let navigateur;
  try {
    await attendreDemarrage(serveur, base + "/HTML/accord.html", () => sortie, () => erreurDemarrage);
    navigateur = await chromium.launch();
    const page = await navigateur.newPage();
    const erreursPage = [];
    page.on("pageerror", erreur => erreursPage.push(erreur.message));

    await page.goto(base + "/HTML/accord.html?question_file=../CognitiveModel/accord_sol_6.nools");
    await page.locator("#qualite select").waitFor();
    await page.locator("#qualite select").selectOption({ label: "majeur" });
    await attendreMessage(page, "La qualité « majeur »");
    const premierMessage = await page.locator("#HintWindow").innerText();
    await page.locator("#qualite select").selectOption({ label: "diminué" });
    await attendreMessage(page, "La qualité « diminué »");
    const secondMessage = await page.locator("#HintWindow").innerText();
    assert.notStrictEqual(secondMessage, premierMessage, "la seconde erreur doit actualiser le message");

    await page.goto(base + "/HTML/gamme.html?question_file=../CognitiveModel/gamme_fa.nools");
    await page.getByRole("group", { name: "Clavier de piano, deux octaves" }).waitFor();
    const touches = page.locator("#clavier button");
    assert.strictEqual(await touches.count(), 24, "le clavier expose les 24 touches comme boutons");
    const premiereTouche = touches.first();
    await premiereTouche.focus();
    await page.keyboard.press("ArrowRight");
    assert.strictEqual(await touches.nth(1).evaluate(touche => touche === document.activeElement), true,
      "la flèche droite déplace le focus d'une touche");
    const toucheSib = page.getByRole("button", { name: "La dièse / Si bémol, octave 4" });
    const degre4 = page.locator("#deg4 input");
    await degre4.click();
    await toucheSib.click();
    assert.strictEqual(await degre4.inputValue(), "", "le clavier ne saisit rien en mode lecture seule");
    await page.getByRole("button", { name: "Saisie clavier : désactivée" }).click();
    assert.match(await page.locator("#saisie-clavier-statut").innerText(), /Degré 4/,
      "la case active est annoncée");
    await toucheSib.focus();
    await page.keyboard.press("Enter");
    assert.strictEqual(await degre4.inputValue(), "Sib", "le clavier saisit la bonne orthographe enharmonique");
    assert.deepStrictEqual(erreursPage, [], "aucune erreur JavaScript dans les pages testées");

    console.log("Tests UI Playwright réussis (qualité répétée, clavier accessible et saisie optionnelle).");
  } catch (erreur) {
    console.error(erreur);
    if (sortie) console.error("Sortie du serveur :\n" + sortie);
    process.exitCode = 1;
  } finally {
    if (navigateur) await navigateur.close();
    if (serveur.pid && serveur.exitCode === null) {
      await new Promise(resolve => {
        serveur.once("exit", resolve);
        serveur.kill();
      });
    }
  }
})();
