// @ts-check
// Panneau latéral : tous les paramètres du son sous le curseur d'un coup d'œil, puis les réglages de sa piste.

import { points } from "./courbes.js";
import { PALETTE, PARAMS, estGroupe, ligneTete, sonA, texteValeur } from "./modele.js";
import { membresDe } from "./groupes.js";
import { dessinerApercu } from "./rendu.js";
import { dureePas } from "./audio.js";

function el(tag, cls = "", attrs = {}, texte = "") {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (texte) e.textContent = texte;
  return e;
}

function resume(piste, param, son) {
  const def = PARAMS[param];
  const vals = points(piste.lignes[param], son).map((p) => p.v);
  if (!vals.length) return `${texteValeur(param, def.defaut)}, neutre`;
  const uniques = vals.filter((v, i) => i === 0 || v !== vals[i - 1]);
  const textes = uniques.map((v) => texteValeur(param, v));
  if (textes.length > 4) textes.splice(2, textes.length - 3, "…");
  return textes.join(def.genre === "onde" ? " puis " : " → ");
}

/** @param {HTMLElement} zoneSon @param {HTMLElement} zonePiste */
export function dessinerPanneau(zoneSon, zonePiste, projet, r, t, majPiste) {
  const { piste, param } = r;
  const son = sonA(piste, t);
  zoneSon.style.setProperty("--teinte", `var(--piste-${piste.couleur})`);
  zonePiste.style.setProperty("--teinte", `var(--piste-${piste.couleur})`);
  const titre = el("h2");
  titre.append(el("span", "pastille"), document.createTextNode(piste.nom));
  zoneSon.replaceChildren(titre);
  const groupe = estGroupe(piste);
  if (groupe) zoneSon.append(el("p", "son-duree", {}, `Groupe : ${membresDe(projet, piste).map((p) => p.nom).join(", ")}`));
  if (!son && groupe) {
    zoneSon.append(el("p", "vide-son", {}, "Aucun effet pour l'instant. Alt+P en ajoute un : il s'applique à tout ce que jouent ses pistes."));
  } else if (!son) {
    zoneSon.append(
      el("p", "vide-son", {}, ligneTete(piste) === "note"
        ? `Pas de son à cet endroit. Écris une note dans la ligne note de ${piste.nom} pour en créer un.`
        : `Pas de son à cet endroit. Écris une onde dans la ligne onde de ${piste.nom} pour en créer un : il joue en C3.`),
    );
  } else {
    const ms = Math.round((son.fin - son.debut) * dureePas(projet) * 1000);
    const cols = son.fin - son.debut > 1 ? `colonnes ${son.debut + 1} à ${son.fin}` : `colonne ${son.debut + 1}`;
    if (!groupe) zoneSon.append(el("p", "son-duree", {}, `Son ${cols}, ${ms} ms`));
    const liste = el("div", "params");
    const apercus = [];
    for (const p of piste.params) {
      const def = PARAMS[p];
      const ligne = el("div", `param${p === param ? " actif" : ""}`);
      const nom = el("span", "param-nom", {}, def.nom);
      if (def.genre !== "onde") {
        nom.append(el("span", "param-mode", {}, piste.lignes[p].mode === "glisse" ? " glissé" : " escalier"));
      }
      ligne.append(nom, el("span", "param-valeur", {}, resume(piste, p, son)));
      if (def.genre !== "onde") {
        const c = el("canvas", "param-courbe", { "aria-hidden": "true" });
        ligne.append(c);
        apercus.push([c, p]);
      }
      liste.append(ligne);
    }
    zoneSon.append(liste);
    for (const [c, p] of apercus) dessinerApercu(c, projet, piste, p, son);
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
  nuancier.append(el("legend", "", {}, "Couleur (Alt+C)"));
  for (let c = 0; c < PALETTE; c++) {
    const l = el("label");
    l.style.background = `var(--piste-${c})`;
    const radio = el("input", "", { type: "radio", name: "couleur", value: c, "data-action": "couleur", "data-ip": ip,
      "aria-label": `Couleur ${c + 1}` });
    if (c === piste.couleur) radio.setAttribute("checked", "");
    l.append(radio);
    nuancier.append(l);
  }

  const volume = el("label", "champ", {}, `Volume ${quoi} : ${piste.volume}`);
  volume.append(el("input", "", { type: "range", min: 0, max: 100, value: piste.volume, "data-action": "volume", "data-ip": ip }));

  const boutons = el("div", "boutons");
  boutons.append(
    el("button", "bouton", { type: "button", "data-action": "muet", "data-ip": ip, "aria-pressed": piste.muet }, "Couper"),
    el("button", "bouton", { type: "button", "data-action": "solo", "data-ip": ip, "aria-pressed": piste.solo }, "Isoler"),
    el("button", "bouton", { type: "button", "data-action": "ajout-param", "data-ip": ip },
      estGroupe(piste) ? "Ajouter un effet" : "Ajouter un paramètre"),
    // la ligne note porte le nom de la piste, sans bouton × : on la retire d'ici (sans elle, l'onde découpe les sons)
    piste.params.includes("note")
      ? el("button", "bouton", { type: "button", "data-action": "retirer", "data-ip": ip, "data-param": "note" }, "Retirer la ligne note")
      : "",
    estGroupe(piste)
      ? el("button", "bouton", { type: "button", "data-action": "supprimer-piste", "data-ip": ip }, "Défaire le groupe")
      : el("button", "bouton danger", { type: "button", "data-action": "supprimer-piste", "data-ip": ip }, "Supprimer la piste"),
  );
  zone.append(nom, nuancier, volume, boutons);
  return zone;
}
