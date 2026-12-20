// @ts-check
// Les fichiers, tous dans le navigateur, rien ne part vers le serveur : importer un son (MP3, WAV…) comme sample, et
// le fichier .gdw, qui emporte la feuille avec le son de chaque sample. Un .gdw est du JSON :
//   { "gridaw": 1, "projet": <le projet, comme dans le lien>, "sons": { <clé du sample>: { "type", "donnees" } } }
// où donnees est l'audio en base64 (WAV pour un sample calculé, le fichier d'origine pour un son importé).

import { tampons } from "./audio.js";
import { allerSurPose } from "./commandes.js";
import { app, dire, muter, tuto } from "./main.js";
import { fenteA } from "./modele.js";
import { valider } from "./partage.js";
import { charger, decoderSon, nouvelleCle, poserSon } from "./samples.js";
import { garder, lire, wav } from "./stockage.js";

const MAX_SON = 30e6; // octets d'un son importé
const MAX_DUREE = 300; // secondes : décodé, un son prend environ 21 Mo par minute en mémoire
const MAX_GDW = 300e6;

const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const champSon = /** @type {HTMLInputElement} */ ($("fichier-son"));
const champGdw = /** @type {HTMLInputElement} */ ($("fichier-gdw"));

/** Base64 par FileReader (rapide sur des Mo, sans dépasser la pile comme String.fromCharCode(...octets)). */
const versTexte = (octets) =>
  new Promise((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).slice(String(r.result).indexOf(",") + 1));
    r.onerror = () => ko(r.error);
    r.readAsDataURL(new Blob([octets]));
  });
function depuisTexte(texte) {
  const brut = atob(texte);
  const octets = new Uint8Array(brut.length);
  for (let i = 0; i < brut.length; i++) octets[i] = brut.charCodeAt(i);
  return octets.buffer;
}

export async function importerSon(fichier) {
  if (fichier.size > MAX_SON) return dire(`${fichier.name} fait plus de 30 Mo : importe un extrait plus court.`, true);
  const octets = await fichier.arrayBuffer();
  let buf;
  try {
    buf = await decoderSon(octets);
  } catch {
    return dire(`${fichier.name} ne se lit pas comme un son. Formats lus : MP3, WAV, OGG, M4A, FLAC.`, true);
  }
  if (buf.duration > MAX_DUREE) return dire(`${fichier.name} dure plus de 5 minutes : importe un extrait plus court.`, true);
  const cle = nouvelleCle();
  // au début de la case sous le curseur
  const debut = Math.min(app.projet.pas - 1, Math.floor(fenteA(app.rs[app.curseur.r].ligne, app.curseur.t).debut));
  const avant = app.projet.samples.length;
  muter((x) => poserSon(x.projet, fichier.name, cle, buf, debut));
  if (app.projet.samples.length === avant) return;
  garder(cle, fichier.type || "audio/mpeg", octets);
  allerSurPose(debut);
}

/** Ctrl+S : télécharge la feuille et ses sons dans un fichier .gdw. */
export async function enregistrer() {
  const projet = structuredClone(app.projet);
  const sons = {};
  const absents = [];
  for (const s of projet.samples) {
    const garde = (await lire(s.cle)) ?? (tampons.has(s.cle) ? { type: "audio/wav", octets: wav(tampons.get(s.cle)) } : null);
    if (garde) sons[s.cle] = { type: garde.type, donnees: await versTexte(garde.octets) };
    else if (s.fichier) absents.push(s.nom);
  }
  const nom = `gridaw-${new Date().toISOString().slice(0, 10)}.gdw`;
  const lien = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(new Blob([JSON.stringify({ gridaw: 1, projet, sons })], { type: "application/json" })),
    download: nom,
  });
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 1000);
  const n = Object.keys(sons).length;
  const avec = n ? ` avec ${n} son${n > 1 ? "s" : ""}` : "";
  const manque = absents.length ? ` Sans ${absents.join(", ")} : ce navigateur ne les a pas.` : "";
  dire(`${nom} enregistré${avec} (dossier des téléchargements). Ctrl+O le rouvre.${manque}`, absents.length > 0);
}

/** Ctrl+O : ouvre un .gdw à la place de la feuille (Ctrl+Z la rend). Ses sons sont gardés dans ce navigateur. */
export async function ouvrir(fichier) {
  if (fichier.size > MAX_GDW) return dire(`${fichier.name} fait plus de 300 Mo : il ne s'ouvre pas ici.`, true);
  let brut;
  let projet;
  try {
    brut = JSON.parse(await fichier.text());
    if (brut?.gridaw !== 1) throw new Error("pas un .gdw");
    projet = valider(brut.projet);
  } catch {
    return dire(`${fichier.name} n'est pas un fichier gridaw lisible. Ta feuille n'a pas bougé.`, true);
  }
  const sons = brut.sons && typeof brut.sons === "object" ? brut.sons : {};
  const illisibles = [];
  for (const s of projet.samples) {
    const son = sons[s.cle];
    if (!son || typeof son.donnees !== "string" || typeof son.type !== "string" || !/^audio\/[\w.+-]{1,40}$/.test(son.type)) continue;
    try {
      const octets = depuisTexte(son.donnees);
      await charger(s.cle, octets);
      garder(s.cle, son.type, octets);
    } catch {
      illisibles.push(s.nom); // un sample calculé se recalcule depuis ses pistes ; un son importé reste muet
    }
  }
  if (tuto.ouvert) tuto.fermer();
  const abime = illisibles.length ? ` Sons illisibles : ${illisibles.join(", ")}.` : "";
  muter(() => {
    app.projet = projet;
    return `${fichier.name} ouvert. Ctrl+Z pour retrouver ta feuille d'avant.${abime}`;
  });
  $("feuille").focus();
}

for (const [champ, faire] of [
  [champSon, importerSon],
  [champGdw, ouvrir],
]) {
  champ.addEventListener("change", () => {
    const fichier = champ.files?.[0];
    champ.value = ""; // le même fichier peut être rechoisi
    if (fichier) faire(fichier);
  });
}
$("ouvrir").addEventListener("click", () => champGdw.click());
$("enregistrer").addEventListener("click", enregistrer);
$("importer").addEventListener("click", () => champSon.click());
