// @ts-check
// La boucle d'exemple, écrite comme on la taperait : une chaîne par ligne, une cellule par mot.
// « . » vide, « C3|C1 » deux parties, « A1:3 » une case fusionnée sur trois colonnes.

import { ajouterParam, lireValeur, nouvellePiste } from "./modele.js";
import { nouveauGroupe } from "./groupes.js";

function ligne(param, texte) {
  return texte
    .trim()
    .split(/\s+/)
    .map((mot) => {
      const [valeurs, l = "1"] = mot.split(":");
      const p = valeurs.split("|").map((v) => {
        const lu = v === "." ? { v: null } : lireValeur(param, v);
        return { v: "v" in lu ? lu.v : null, w: 1 };
      });
      return { l: Number(l), p: p.map((x) => ({ ...x, w: 1 / p.length })) };
    });
}

function piste(projet, nom, lignes, modes = {}) {
  const p = nouvellePiste(projet, nom);
  projet.pistes.push(p);
  for (const [param, texte] of Object.entries(lignes)) {
    ajouterParam(projet, p, param);
    p.lignes[param].cases = ligne(param, texte);
    if (modes[param]) p.lignes[param].mode = modes[param];
  }
  p.ouverte = false;
  return p;
}

/** Même rythme que la ligne note, avec une seule valeur : « . E5 A5:2 » → « . v v:2 ». */
const motif = (notes, v) =>
  notes
    .trim()
    .split(/\s+/)
    .map((mot) => (mot.startsWith(".") ? mot : mot.replace(/^[^:]+/, v)))
    .join(" ");

export function boucleExemple() {
  const projet = { v: 4, tempo: 112, pas: 16, temps: 4, pistes: [], samples: [] };
  const kick = "G3|C1 . . . G3|C1 . . . G3|C1 . . . G3|C1 . . .";
  piste(projet, "Kick", { note: kick, onde: motif(kick, "sin"), volume: motif(kick, "100|0") }, { note: "glisse" }).ouverte = true;
  const snare = ". . . . E4 . . . . . . . E4 . . .";
  piste(projet, "Snare", {
    note: snare,
    onde: motif(snare, "sin|bru"),
    volume: motif(snare, "90|0"),
    reverb: motif(snare, "30"),
  });
  const charleston = ". . C7 . . . C7 . . . C7 . . . C7 C7";
  piste(projet, "Charleston", {
    note: charleston,
    onde: motif(charleston, "bru"),
    volume: ". . 50|0 . . . 50|0 . . . 50|0 . . . 50|0 25|0",
    passehaut: motif(charleston, "75"),
    pan: motif(charleston, "30"),
  });

  const basse = "A1:3 . A1:2 C2:2 G1:3 . E1:2 G1:2";
  piste(projet, "Basse", {
    note: basse,
    onde: motif(basse, "sci"),
    volume: motif(basse, "75"),
    filtre: "15|65:3 . 15|50:2 25|70:2 15|65:3 . 15|50:2 25|70:2",
    resonance: motif(basse, "45"),
  });
  const lead = ". . E5 . G5 . A5:2 . . . . C6|B5:2 G5:2";
  const lignesLead = { note: lead, onde: motif(lead, "car"), volume: motif(lead, "45"), filtre: motif(lead, "55") };
  for (const [param, v] of [["echo", "45"], ["reverb", "20"], ["pan", "-25"]]) lignesLead[param] = motif(lead, v);
  piste(projet, "Lead", lignesLead, { note: "glisse" });
  // la batterie passe ensemble dans un filtre qui s'ouvre sur toute la boucle (créé en dernier : sa couleur)
  const batterie = nouveauGroupe(projet, 3, "Batterie");
  projet.pistes.unshift(batterie);
  ajouterParam(projet, batterie, "filtre");
  batterie.lignes.filtre.cases = ligne("filtre", "45 . . . . . . . . . . . . . . 100");
  return projet;
}
