// @ts-check
// Panneau latéral : la piste sous le curseur, son oscilloscope, les paramètres du son, puis ses réglages.

import { parties } from "./courbes.js";
import { PALETTE, PARAMS, estGroupe, sonA, texteValeur } from "./modele.js";
import { membresDe } from "./groupes.js";
import { assombrir, couleurPiste } from "./rendu.js";
import { dureePas } from "./audio.js";
import { avecTouches } from "./touches.js";

function el(tag, cls = "", attrs = {}, texte = "") {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (texte) e.append(avecTouches(texte));
  return e;
}

function resume(piste, param, son) {
  const def = PARAMS[param];
  const vals = parties(piste.lignes[param], son).flatMap((p) => [p.v].flat());
  if (!vals.length) return `${texteValeur(param, def.defaut)}, neutre`;
  const uniques = vals.filter((v, i) => i === 0 || v !== vals[i - 1]);
  const textes = uniques.map((v) => texteValeur(param, v));
  if (textes.length > 4) textes.splice(2, textes.length - 3, "…");
  return textes.join(def.genre === "onde" ? " puis " : " → ");
}

// ——— oscilloscope ———

// Un seul canvas, déplacé d'un redessin du panneau à l'autre : il garde son image.
const oscillo = el("canvas", "oscillo", { "aria-hidden": "true" });
const donnees = new Float32Array(2048);
let echelle = 4;

/** La forme d'onde que sort la piste en ce moment (sa sonde, audio.js), à la couleur de la piste ; un trait plat
 *  à l'arrêt. */
export function dessinerOscillo(analyseur, piste) {
  const dpr = window.devicePixelRatio || 1;
  const w = oscillo.clientWidth;
  const h = oscillo.clientHeight;
  if (!w) return;
  if (oscillo.width !== Math.round(w * dpr)) {
    oscillo.width = Math.round(w * dpr);
    oscillo.height = Math.round(h * dpr);
  }
  const ctx = oscillo.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  echelle = tracerOnde(ctx, analyseur, 0, 0, w, h, couleurPiste(piste), echelle);
}

/** Trace sur le rectangle (x, y, w, h) ce qu'entend l'analyseur (un trait plat sans lui), déclenché sur un passage
 *  par zéro montant pour que la forme tienne en place. Renvoie le gain automatique, à repasser à l'image suivante :
 *  lissé, il montre un son faible aussi bien qu'un son fort. Partagé avec la vidéo. */
export function tracerOnde(ctx, analyseur, x, y, w, h, couleur, echelle) {
  const n = donnees.length / 2;
  let debut = 0;
  if (analyseur) {
    analyseur.getFloatTimeDomainData(donnees);
    for (let i = 1; i < n; i++) if (donnees[i - 1] < 0 && donnees[i] >= 0) { debut = i; break; }
    let crete = 0;
    for (let i = debut; i < debut + n; i++) crete = Math.max(crete, Math.abs(donnees[i]));
    echelle += (0.85 / Math.max(crete, 0.02) - echelle) * 0.15;
  } else donnees.fill(0);
  ctx.strokeStyle = assombrir(couleur, 0.75);
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const px = x + (i / (n - 1)) * w;
    const py = y + h / 2 - donnees[debut + i] * echelle * (h / 2);
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.stroke();
  return echelle;
}

/** @param {HTMLElement} zoneSon @param {HTMLElement} zonePiste */
export function dessinerPanneau(zoneSon, zonePiste, projet, r, t, majPiste) {
  const { piste, param } = r;
  const son = sonA(piste, t);
  zoneSon.style.setProperty("--teinte", `var(--piste-${piste.couleur})`);
  zonePiste.style.setProperty("--teinte", `var(--piste-${piste.couleur})`);
  const titre = el("h2");
  titre.append(el("span", "pastille"), document.createTextNode(piste.nom));
  zoneSon.replaceChildren(titre, oscillo);
  dessinerOscillo(null, piste); // redessiné à chaque image pendant la lecture (commandes.js)
  const groupe = estGroupe(piste);
  if (groupe) zoneSon.append(el("p", "son-duree", {}, `Groupe : ${membresDe(projet, piste).map((p) => p.nom).join(", ")}`));
  if (!son && groupe) {
    zoneSon.append(el("p", "vide-son", {}, "Aucun effet pour l'instant. Alt+P en ajoute un : il s'applique à tout ce que jouent ses pistes."));
  } else if (!son) {
    zoneSon.append(
      el("p", "vide-son", {}, `Pas de son à cet endroit. Alt+↑ sur la ligne onde de ${piste.nom}, ou une note écrite : le son se crée.`),
    );
  } else {
    const ms = Math.round((son.fin - son.debut) * dureePas(projet) * 1000);
    const cols = son.fin - son.debut > 1 ? `colonnes ${son.debut + 1} à ${son.fin}` : `colonne ${son.debut + 1}`;
    if (!groupe) zoneSon.append(el("p", "son-duree", {}, `Son ${cols}, ${ms} ms`));
    const liste = el("div", "params");
    for (const p of piste.params) {
      const def = PARAMS[p];
      const ligne = el("div", `param${p === param ? " actif" : ""}`);
      const nom = el("span", "param-nom", {}, def.nom);
      ligne.append(nom, el("span", "param-valeur", {}, resume(piste, p, son)));
      liste.append(ligne);
    }
    zoneSon.append(liste);
  }
  // les réglages de piste ne sont pas redessinés pendant qu'on s'en sert (champ, curseur)
  if (zonePiste.contains(document.activeElement) && zonePiste.dataset.piste === piste.id && !majPiste) return;
  zonePiste.dataset.piste = piste.id;
  zonePiste.replaceChildren(reglages(projet, piste));
}

function reglages(projet, piste) {
  const ip = projet.pistes.indexOf(piste);
  const quoi = estGroupe(piste) ? "du groupe" : "de la piste";
  const zone = el("div", "reglages");
  const nom = el("label", "champ", {}, `Nom ${quoi}`);
  nom.append(el("input", "", { type: "text", value: piste.nom, maxlength: 24, "data-action": "nom", "data-ip": ip }));

  const nuancier = el("fieldset", "nuancier");
  nuancier.append(el("legend", "", {}, "Couleur Alt+C"));
  for (let c = 0; c < PALETTE; c++) {
    const l = el("label");
    l.style.background = `var(--piste-${c})`;
    const radio = el("input", "", { type: "radio", name: "couleur", value: c, "data-action": "couleur", "data-ip": ip,
      "aria-label": `Couleur ${c + 1}` });
    if (c === piste.couleur) radio.setAttribute("checked", "");
    l.append(radio);
    nuancier.append(l);
  }

  const boutons = el("div", "boutons");
  boutons.append(
    el("button", "bouton", { type: "button", "data-action": "ajout-param", "data-ip": ip },
      estGroupe(piste) ? "Ajouter un effet Alt+P" : "Ajouter un paramètre Alt+P"),
    estGroupe(piste)
      ? el("button", "bouton", { type: "button", "data-action": "supprimer-piste", "data-ip": ip }, "Défaire le groupe Alt+X")
      : el("button", "bouton danger", { type: "button", "data-action": "supprimer-piste", "data-ip": ip }, "Supprimer la piste Alt+X"),
  );
  zone.append(nom, nuancier, boutons);
  return zone;
}
