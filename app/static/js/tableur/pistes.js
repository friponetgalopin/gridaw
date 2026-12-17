// @ts-check
// Opérations sur les pistes et leurs paramètres. Renvoient le message de la barre d'état.

import { EFFETS_GROUPE, ORDRE, PALETTE, PARAMS, ajouterParam, estGroupe, nouvellePiste } from "./modele.js";
import { ancetres, groupeDe, membresDe, nouveauGroupe } from "./groupes.js";

export const MAX_PISTES = 16;
export const MAX_GROUPES = 16;

/** Une nouvelle piste s'ajoute toujours en bas de la feuille. */
export function ajouterPiste(projet) {
  if (projet.pistes.filter((p) => !estGroupe(p)).length >= MAX_PISTES) return { message: `${MAX_PISTES} pistes au plus : supprime-en une d'abord.` };
  const piste = nouvellePiste(projet);
  projet.pistes.push(piste);
  return { piste, message: `${piste.nom} créée. Tape une onde dans sa ligne (s, t, c, d, b) ; Alt+P lui ajoute une note, un volume, un effet.` };
}

export function supprimerPiste(projet, piste) {
  if (estGroupe(piste)) return degrouper(projet, piste);
  if (projet.pistes.filter((p) => !estGroupe(p)).length === 1) return "Une feuille garde au moins une piste.";
  const haut = ancetres(projet, piste);
  projet.pistes.splice(projet.pistes.indexOf(piste), 1);
  for (const g of haut) g.membres--;
  // un groupe vidé disparaît, et ses propres groupes perdent une entrée de plus
  for (let k = 0; k < haut.length && haut[k].membres === 0; k++) {
    projet.pistes.splice(projet.pistes.indexOf(haut[k]), 1);
    for (const g of haut.slice(k + 1)) g.membres--;
  }
  return `${piste.nom} supprimée. Ctrl+Z pour la retrouver.`;
}

/** Alt+G : groupe ce que touchent les lignes sélectionnées (pistes et groupes entiers) à l'intérieur de leur
 *  plus petit groupe commun ; le nouveau groupe prend aussi ce qui se trouve entre eux. */
export function grouper(projet, lignes) {
  if (projet.pistes.filter(estGroupe).length >= MAX_GROUPES) return `${MAX_GROUPES} groupes au plus : défais-en un d'abord.`;
  const touchees = [...new Set(lignes.map((l) => l.piste))];
  const chaines = touchees.map((p) => ancetres(projet, p));
  const parent = chaines[0].find((g) => chaines.every((c) => c.includes(g))) ?? null;
  // chaque entrée touchée remonte jusqu'à l'enfant direct du parent commun qui la contient
  const enfants = touchees.map((p) => [p, ...ancetres(projet, p)].find((x) => groupeDe(projet, x) === parent));
  const debut = Math.min(...enfants.map((x) => projet.pistes.indexOf(x)));
  const fin = Math.max(...enfants.map((x) => projet.pistes.indexOf(x) + (estGroupe(x) ? x.membres : 0)));
  const groupe = nouveauGroupe(projet, fin - debut + 1);
  for (const g of ancetres(projet, projet.pistes[debut])) g.membres++;
  projet.pistes.splice(debut, 0, groupe); // le groupe précède ce qu'il contient
  const noms = membresDe(projet, groupe).map((p) => p.nom).join(", ");
  const dans = parent ? `, dans ${parent.nom}` : "";
  return `${groupe.nom} créé avec ${noms}${dans}. Alt+P lui ajoute un effet, appliqué à tout ce qu'il contient.`;
}

/** Alt+Maj+G : retire le groupe ; ce qu'il contient reste, à sa place. */
export function degrouper(projet, groupe) {
  for (const g of ancetres(projet, groupe)) g.membres--;
  projet.pistes.splice(projet.pistes.indexOf(groupe), 1);
  return `${groupe.nom} défait : son contenu reste, ses effets partent. Ctrl+Z pour le retrouver.`;
}

export function supprimerParam(piste, param) {
  if (PARAMS[param].obligatoire) return `La ligne ${PARAMS[param].nom} est obligatoire.`;
  piste.params = piste.params.filter((p) => p !== param);
  delete piste.lignes[param];
  for (const v of piste.verrous) v.params = v.params.filter((p) => p !== param);
  piste.verrous = piste.verrous.filter((v) => v.params.length);
  if (param === "note") return `Ligne note retirée de ${piste.nom} : ses sons jouent en C3. Ctrl+Z pour la retrouver.`;
  return `Ligne ${PARAMS[param].nom} retirée de ${piste.nom}. Ctrl+Z pour la retrouver.`;
}

export const manquants = (piste) => (estGroupe(piste) ? EFFETS_GROUPE : ORDRE).filter((p) => !piste.params.includes(p));

export function ajouter(projet, piste, param) {
  ajouterParam(projet, piste, param);
  piste.ouverte = true;
  return `Ligne ${PARAMS[param].nom} ajoutée : ${PARAMS[param].defaut} tant que ses cases sont vides.`;
}

export function couleurSuivante(piste) {
  piste.couleur = (piste.couleur + 1) % PALETTE;
  return `${piste.nom} : couleur ${piste.couleur + 1} sur ${PALETTE}.`;
}

export function basculerMuet(piste) {
  piste.muet = !piste.muet;
  if (estGroupe(piste)) return piste.muet ? `${piste.nom} coupé, avec ses pistes.` : `${piste.nom} rétabli.`;
  return piste.muet ? `${piste.nom} coupée.` : `${piste.nom} rétablie.`;
}

export function basculerSolo(projet, piste) {
  piste.solo = !piste.solo;
  const isolees = projet.pistes.filter((p) => p.solo).length;
  if (!isolees) return "Plus aucune piste isolée : tout s'entend.";
  if (estGroupe(piste)) return piste.solo ? `${piste.nom} isolé : on n'entend que ses pistes.` : `${piste.nom} n'est plus isolé.`;
  return piste.solo ? `${piste.nom} isolée : on n'entend qu'elle${isolees > 1 ? " et les autres isolées" : ""}.` : `${piste.nom} n'est plus isolée.`;
}

export function deplier(piste, ouverte) {
  piste.ouverte = ouverte;
  if (estGroupe(piste)) return ouverte ? `${piste.nom} déplié.` : `${piste.nom} replié : ses pistes et ses effets sont cachés.`;
  return ouverte ? `${piste.nom} dépliée.` : `${piste.nom} repliée : seule l'onde reste visible.`;
}
