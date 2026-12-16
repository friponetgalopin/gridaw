// @ts-check
// Curseur et sélection, comme dans un tableur. Une position = { r, t } : r est l'index de la ligne visible, t un
// instant en colonnes (le milieu de la partie visée). Le pas de déplacement est la partie : une case splittée en
// deux se traverse en deux flèches.

import { fenteA, fentes, ligneVide, visibles } from "./modele.js";

/** Lignes visibles, de haut en bas : la ligne note de chaque piste, puis ses paramètres si elle est dépliée.
 *  La ligne de tête d'un groupe n'a pas de cases à elle : une ligne vide, recréée à chaque fois. */
export function rangs(projet) {
  const out = [];
  projet.pistes.forEach((piste, ip) => {
    for (const param of visibles(projet, piste)) {
      out.push({ piste, ip, param, ligne: param === "resume" ? ligneVide(projet.pas, param) : piste.lignes[param] });
    }
  });
  return out;
}

export const centre = (f) => (f.debut + f.fin) / 2;
const borne = (x, n) => Math.max(0, Math.min(n - 1, x));

/** Rectangle sélectionné : lignes r0…r1, instants lo…hi (bords des parties de l'ancre et du curseur). */
export function selection(rs, ancre, curseur) {
  const fa = fenteA(rs[ancre.r].ligne, ancre.t);
  const fc = fenteA(rs[curseur.r].ligne, curseur.t);
  return {
    r0: Math.min(ancre.r, curseur.r),
    r1: Math.max(ancre.r, curseur.r),
    lo: Math.min(fa.debut, fc.debut),
    hi: Math.max(fa.fin, fc.fin),
    seule: ancre.r === curseur.r && fa.debut === fc.debut && fa.fin === fc.fin,
  };
}

/** Colonnes entières qui couvrent la sélection. */
export const colonnes = (sel) => [Math.floor(sel.lo + 1e-9), Math.ceil(sel.hi - 1e-9)];

/** Parties sélectionnées d'une ligne : celles dont le milieu tombe dans la sélection. */
export const fentesDans = (ligne, sel) => fentes(ligne).filter((f) => centre(f) > sel.lo && centre(f) < sel.hi);

/** Excel : Ctrl+flèche va au bout du bloc plein, ou au prochain plein, ou au bord. */
function saut(pleins, i, d) {
  const n = pleins.length;
  let j = i + d;
  if (j < 0 || j >= n) return i;
  if (pleins[i] && pleins[j]) {
    while (j + d >= 0 && j + d < n && pleins[j + d]) j += d;
    return j;
  }
  while (j >= 0 && j < n && !pleins[j]) j += d;
  return borne(j, n);
}

/** Nouvelle position après une flèche ; avecSaut = Ctrl. */
export function bouger(rs, pos, dx, dy, avecSaut) {
  if (dx) {
    const fs = fentes(rs[pos.r].ligne);
    const i = fs.findIndex((f) => pos.t >= f.debut - 1e-9 && pos.t < f.fin - 1e-9);
    const j = avecSaut ? saut(fs.map((f) => f.v !== null), i, dx) : borne(i + dx, fs.length);
    return { r: pos.r, t: centre(fs[j]) };
  }
  // comme Excel depuis une cellule fusionnée : on descend depuis sa première colonne
  const ici = fenteA(rs[pos.r].ligne, pos.t);
  const t = ici.fin - ici.debut > 1 ? Math.floor(ici.debut) + 0.5 : pos.t;
  const pleins = rs.map((x) => fenteA(x.ligne, t).v !== null);
  const r = avecSaut ? saut(pleins, pos.r, dy) : borne(pos.r + dy, rs.length);
  return { r, t };
}

export const debutLigne = (rs, r) => ({ r, t: centre(fentes(rs[r].ligne)[0]) });
export const finLigne = (rs, r) => {
  const fs = fentes(rs[r].ligne);
  return { r, t: centre(fs[fs.length - 1]) };
};

/** Tab : partie suivante ; de la dernière, retour à la première (Maj+Tab : l'inverse). */
export function tabuler(rs, pos, d) {
  const suivant = bouger(rs, pos, d, 0, false);
  if (fenteA(rs[pos.r].ligne, suivant.t).debut !== fenteA(rs[pos.r].ligne, pos.t).debut) return suivant;
  return d > 0 ? debutLigne(rs, pos.r) : finLigne(rs, pos.r);
}
