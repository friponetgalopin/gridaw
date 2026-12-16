// @ts-check
// Courbes automatiques. Chaque partie posée donne un point au milieu de sa partie ; la courbe relie les points
// d'un même son et ne franchit jamais ses bords. En « glissé », raccord en cosinus entre deux points (départ et
// arrivée en douceur) ; en « escalier », chaque valeur tient sur toute sa partie. Un son sans valeur posée prend
// la valeur neutre du paramètre.

import { PARAMS, fentes } from "./modele.js";

/** Points d'une ligne pendant un son : { t (milieu), a (début de partie), v }, bornés au son. */
export function points(ligne, son) {
  const out = [];
  for (const f of fentes(ligne)) {
    if (f.v === null || f.fin <= son.debut || f.debut >= son.fin) continue;
    const a = Math.max(f.debut, son.debut);
    const b = Math.min(f.fin, son.fin);
    out.push({ t: (a + b) / 2, a, v: f.v });
  }
  return out;
}

/** Fonction t (colonnes) → valeur du paramètre pendant le son. */
export function evaluateur(piste, param, son) {
  const ligne = piste.lignes[param];
  const def = PARAMS[param];
  const pts = ligne ? points(ligne, son) : [];
  if (!pts.length) {
    const v = def.genre === "note" ? null : def.defaut;
    return () => v;
  }
  const escalier = !ligne || ligne.mode === "escalier" || def.genre === "onde";
  return (t) => {
    if (escalier) {
      let v = pts[0].v;
      for (const p of pts) if (p.a <= t + 1e-9) v = p.v;
      return v;
    }
    if (t <= pts[0].t) return pts[0].v;
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      if (t <= p1.t) {
        const x = (t - p0.t) / (p1.t - p0.t);
        return p0.v + (p1.v - p0.v) * (1 - Math.cos(Math.PI * x)) / 2;
      }
    }
    return pts[pts.length - 1].v;
  };
}

/** n valeurs régulièrement réparties sur la durée du son (bords compris). */
export function echantillonner(piste, param, son, n) {
  const f = evaluateur(piste, param, son);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = f(son.debut + ((son.fin - son.debut) * i) / (n - 1));
  return out;
}

/** Plages d'onde constante pendant le son : [{ debut, fin, onde }]. */
export function segmentsOnde(piste, son) {
  const f = evaluateur(piste, "onde", son);
  const bords = new Set([son.debut, son.fin]);
  for (const p of points(piste.lignes.onde, son)) bords.add(p.a);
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
