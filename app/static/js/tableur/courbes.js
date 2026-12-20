// @ts-check
// Courbes automatiques. Une partie tient sa valeur, ou glisse en ligne droite de sa première valeur (à son début)
// à sa dernière (à sa fin), les autres réparties entre les deux ; d'une partie à l'autre, la valeur saute. Une
// partie vide prolonge la valeur d'avant (celle d'après au début d'un son). Un son sans valeur posée prend la
// valeur neutre du paramètre.

import { ONDES, PARAMS, fentes, valeurA } from "./modele.js";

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

/** Les lectures du son : ses plages d'onde, celles d'un sample recoupées au début de chaque partie posée de la ligne
 *  start (un saut dans le sample). depart : la colonne du sample (1 = son début) où chaque lecture commence ; la
 *  partie start qui couvre le début d'une plage, sinon 1. Partagé par le son (audio.js) et le dessin des cases. */
export function lectures(piste, son) {
  const ps = piste.lignes.start ? parties(piste.lignes.start, son) : [];
  const valeur = (f, t) => valeurA(f.v, (t - f.debut) / (f.fin - f.debut));
  const out = [];
  for (const seg of segmentsOnde(piste, son)) {
    const sample = !ONDES.some((o) => o.id === seg.onde);
    const couvre = ps.findLast((f) => f.debut <= seg.debut + 1e-9 && f.fin > seg.debut + 1e-9);
    let debut = seg.debut;
    let depart = sample && couvre ? valeur(couvre, seg.debut) : 1;
    for (const f of sample ? ps : []) {
      if (f.debut <= seg.debut + 1e-9 || f.debut >= seg.fin - 1e-9) continue;
      out.push({ ...seg, debut, fin: f.debut, depart });
      debut = f.debut;
      depart = valeur(f, f.debut);
    }
    out.push({ ...seg, debut, fin: seg.fin, depart });
  }
  return out;
}
