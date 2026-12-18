// @ts-check
// Courbes automatiques. Une partie tient sa valeur, ou glisse en ligne droite de sa première valeur (à son début)
// à sa dernière (à sa fin), les autres réparties entre les deux ; d'une partie à l'autre, la valeur saute. Une
// partie vide prolonge la valeur d'avant (celle d'après au début d'un son). Un son sans valeur posée prend la
// valeur neutre du paramètre.

import { PARAMS, fentes, valeurA } from "./modele.js";

/** Parties posées d'une ligne qui touchent le son, avec leurs vrais bords (une pente ne dépend pas du son). */
export const parties = (ligne, son) => fentes(ligne).filter((f) => f.v !== null && f.fin > son.debut && f.debut < son.fin);

/** Fonction t (colonnes) → valeur du paramètre pendant le son. */
export function evaluateur(piste, param, son) {
  const ligne = piste.lignes[param];
  const ps = ligne ? parties(ligne, son) : [];
  if (!ps.length) return () => PARAMS[param].defaut;
  return (t) => {
    let f = ps[0];
    for (const p of ps) if (p.debut <= t + 1e-9) f = p;
    return valeurA(f.v, (t - f.debut) / (f.fin - f.debut));
  };
}

/** Plages d'onde constante pendant le son : [{ debut, fin, onde }]. */
export function segmentsOnde(piste, son) {
  const f = evaluateur(piste, "onde", son);
  const bords = new Set([son.debut, son.fin]);
  for (const p of parties(piste.lignes.onde, son)) bords.add(Math.max(p.debut, son.debut));
  const liste = [...bords].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < liste.length - 1; i++) {
    const onde = f(liste[i]);
    const prec = out[out.length - 1];
    if (prec && prec.onde === onde) prec.fin = liste[i + 1];
    else out.push({ debut: liste[i], fin: liste[i + 1], onde });
  }
  return out;
}
