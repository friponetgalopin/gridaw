// @ts-check
// Opérations sur les pistes et leurs paramètres. Renvoient le message de la barre d'état.

import { ORDRE, PALETTE, PARAMS, ajouterParam, nouvellePiste } from "./modele.js";

export const MAX_PISTES = 16;

/** Une nouvelle piste s'ajoute toujours en bas de la feuille. */
export function ajouterPiste(projet) {
  if (projet.pistes.length >= MAX_PISTES) return { message: `${MAX_PISTES} pistes au plus : supprime-en une d'abord.` };
  const piste = nouvellePiste(projet);
  projet.pistes.push(piste);
  return { piste, message: `${piste.nom} créée. Écris une note dans sa première case.` };
}

export function supprimerPiste(projet, piste) {
  if (projet.pistes.length === 1) return "Une feuille garde au moins une piste.";
  projet.pistes.splice(projet.pistes.indexOf(piste), 1);
  return `${piste.nom} supprimée. Ctrl+Z pour la retrouver.`;
}

export function supprimerParam(piste, param) {
  if (PARAMS[param].obligatoire) return `La ligne ${PARAMS[param].nom} est obligatoire.`;
  piste.params = piste.params.filter((p) => p !== param);
  delete piste.lignes[param];
  for (const v of piste.verrous) v.params = v.params.filter((p) => p !== param);
  piste.verrous = piste.verrous.filter((v) => v.params.length);
  return `Ligne ${PARAMS[param].nom} retirée de ${piste.nom}. Ctrl+Z pour la retrouver.`;
}

export const manquants = (piste) => ORDRE.filter((p) => !piste.params.includes(p));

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
  return piste.muet ? `${piste.nom} coupée.` : `${piste.nom} rétablie.`;
}

export function basculerSolo(projet, piste) {
  piste.solo = !piste.solo;
  const isolees = projet.pistes.filter((p) => p.solo).length;
  if (!isolees) return "Plus aucune piste isolée : tout s'entend.";
  return piste.solo ? `${piste.nom} isolée : on n'entend qu'elle${isolees > 1 ? " et les autres isolées" : ""}.` : `${piste.nom} n'est plus isolée.`;
}

export function deplier(piste, ouverte) {
  piste.ouverte = ouverte;
  return ouverte ? `${piste.nom} dépliée.` : `${piste.nom} repliée : seule la note reste visible.`;
}
