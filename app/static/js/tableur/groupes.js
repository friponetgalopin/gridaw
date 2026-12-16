// @ts-check
// Les groupes. Un groupe est une entrée de projet.pistes, sans note ni onde, placée avant ce qu'il contient :
// `membres` = le nombre d'entrées qui le suivent et en font partie, groupes compris. Ses effets s'appliquent au
// mélange de son contenu (bus.js).

import { estGroupe, ligneTete, nouvellePiste } from "./modele.js";

/** Un nouveau groupe, à placer juste avant les `membres` entrées qu'il contient. */
export function nouveauGroupe(projet, membres, nom) {
  const g = nouvellePiste(projet, nom || `Groupe ${projet.pistes.filter(estGroupe).length + 1}`);
  return { ...g, volume: 100, params: [], lignes: {}, membres };
}

/** Un groupe précède son contenu dans projet.pistes : `membres` = le nombre d'entrées qui le suivent et en font
 *  partie, groupes inclus. Le groupe d'une entrée est le plus proche de ceux qui la couvrent. */
export function descendants(projet, groupe) {
  const j = projet.pistes.indexOf(groupe);
  return projet.pistes.slice(j + 1, j + 1 + groupe.membres);
}

/** Les enfants directs : pistes et groupes dont c'est le groupe. */
export const membresDe = (projet, groupe) => descendants(projet, groupe).filter((p) => groupeDe(projet, p) === groupe);

export function groupeDe(projet, piste) {
  const i = projet.pistes.indexOf(piste);
  for (let j = i - 1; j >= 0; j--) {
    const g = projet.pistes[j];
    if (estGroupe(g) && j + g.membres >= i) return g;
  }
  return null;
}

/** Ses groupes, du plus proche au plus large. */
export function ancetres(projet, piste) {
  const out = [];
  for (let g = groupeDe(projet, piste); g; g = groupeDe(projet, g)) out.push(g);
  return out;
}

/** S'entend-elle ? Coupée, ou un de ses groupes coupé : non. Une isolation fait entendre ce qui est dedans et
 *  laisse passer les groupes qui le contiennent. */
export function audible(projet, piste) {
  const haut = ancetres(projet, piste);
  if (piste.muet || haut.some((g) => g.muet)) return false;
  if (!projet.pistes.some((p) => p.solo)) return true;
  if (piste.solo || haut.some((g) => g.solo)) return true;
  return estGroupe(piste) && descendants(projet, piste).some((p) => p.solo);
}

/** Les lignes affichées, dans l'ordre, avec leur branche d'arbre (comme `tree -F`) : un groupe, puis ses pistes,
 *  puis ses effets ; une piste, sa ligne de tête puis ses autres lignes si elle est dépliée. */
export function arbre(projet) {
  const out = [];
  const ligne = (piste, ip, param, branche) => out.push({ piste, ip, param, branche });
  const noeud = (ip, avant, dernier, racine) => {
    const piste = projet.pistes[ip];
    const branche = racine ? "" : avant + (dernier ? "└─ " : "├─ ");
    const suite = racine ? "" : avant + (dernier ? "   " : "│  ");
    const tete = ligneTete(piste);
    ligne(piste, ip, tete, branche);
    if (!piste.ouverte) return;
    const enfants = estGroupe(piste) ? membresDe(projet, piste).map((m) => projet.pistes.indexOf(m)) : [];
    const params = piste.params.filter((p) => p !== tete);
    const n = enfants.length + params.length;
    enfants.forEach((e, k) => noeud(e, suite, k === n - 1, false));
    params.forEach((p, k) => ligne(piste, ip, p, suite + (enfants.length + k === n - 1 ? "└─ " : "├─ ")));
  };
  projet.pistes.forEach((piste, ip) => groupeDe(projet, piste) === null && noeud(ip, "", true, true));
  return out;
}
