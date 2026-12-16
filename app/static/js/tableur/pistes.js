// @ts-check
// Opérations sur les pistes et leurs paramètres. Renvoient le message de la barre d'état.

import {
  EFFETS_GROUPE,
  ORDRE,
  PALETTE,
  PARAMS,
  ajouterParam,
  estGroupe,
  groupeDe,
  membresDe,
  nouveauGroupe,
  nouvellePiste,
} from "./modele.js";

export const MAX_PISTES = 16;

/** Une nouvelle piste s'ajoute toujours en bas de la feuille. */
export function ajouterPiste(projet) {
  if (projet.pistes.filter((p) => !estGroupe(p)).length >= MAX_PISTES) return { message: `${MAX_PISTES} pistes au plus : supprime-en une d'abord.` };
  const piste = nouvellePiste(projet);
  projet.pistes.push(piste);
  return { piste, message: `${piste.nom} créée. Écris une note dans sa première case.` };
}

export function supprimerPiste(projet, piste) {
  if (estGroupe(piste)) return degrouper(projet, piste);
  if (projet.pistes.filter((p) => !estGroupe(p)).length === 1) return "Une feuille garde au moins une piste.";
  const groupe = groupeDe(projet, piste);
  projet.pistes.splice(projet.pistes.indexOf(piste), 1);
  if (groupe && !--groupe.membres) projet.pistes.splice(projet.pistes.indexOf(groupe), 1);
  return `${piste.nom} supprimée. Ctrl+Z pour la retrouver.`;
}

/** Alt+G : groupe les pistes des lignes sélectionnées ; sur un groupe ou l'une de ses pistes, le défait. */
export function grouper(projet, lignes) {
  for (const { piste } of lignes) {
    const groupe = estGroupe(piste) ? piste : groupeDe(projet, piste);
    if (groupe) return degrouper(projet, groupe);
  }
  const ips = lignes.map((l) => l.ip);
  const [a, b] = [Math.min(...ips), Math.max(...ips)];
  const groupe = nouveauGroupe(projet, b - a + 1);
  projet.pistes.splice(a, 0, groupe); // le groupe précède ses pistes
  const noms = membresDe(projet, groupe).map((p) => p.nom).join(", ");
  return `${groupe.nom} créé avec ${noms}. Alt+P lui ajoute un effet, appliqué à tout ce que jouent ses pistes.`;
}

export function degrouper(projet, groupe) {
  projet.pistes.splice(projet.pistes.indexOf(groupe), 1);
  return `${groupe.nom} défait : ses pistes restent, ses effets partent. Ctrl+Z pour le retrouver.`;
}

export function supprimerParam(piste, param) {
  if (PARAMS[param].obligatoire) return `La ligne ${PARAMS[param].nom} est obligatoire.`;
  piste.params = piste.params.filter((p) => p !== param);
  delete piste.lignes[param];
  for (const v of piste.verrous) v.params = v.params.filter((p) => p !== param);
  piste.verrous = piste.verrous.filter((v) => v.params.length);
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
  return ouverte ? `${piste.nom} dépliée.` : `${piste.nom} repliée : seule la note reste visible.`;
}
