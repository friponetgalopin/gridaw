// @ts-check
// Copier, couper, coller. Le presse-papiers interne garde la structure (splits, fusions) ; le presse-papiers du
// système reçoit le même contenu en texte tabulé, qui se colle tel quel dans Excel ou un autre tableur. Un texte
// tabulé venu d'ailleurs se colle aussi dans la feuille.

import { PARAMS, ajouterParam, extraire, fenteA, lireValeur, remplacer, texteValeur } from "./modele.js";
import { lignesSel, sonsPourNotes } from "./edition.js";
import { colonnes } from "./selection.js";

const genre = (param) => PARAMS[param].genre;
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;

function texteLigne(ligne, param, c0, c1) {
  const parDebut = new Map();
  let debut = 0;
  for (const k of ligne.cases) {
    parDebut.set(debut, k);
    debut += k.l;
  }
  const cols = [];
  for (let c = c0; c < c1; c++) {
    const k = parDebut.get(c);
    cols.push(k && k.p.some((x) => x.v !== null) ? k.p.map((x) => texteValeur(param, x.v)).join(" | ") : "");
  }
  return cols.join("\t");
}

/** Copie les cases entières sous la sélection : { texte, bloc: { largeur, lignes: [{ ip, param, cases }] } }. */
export function copier(x) {
  let [c0, c1] = colonnes(x.sel);
  if (x.sel.seule) {
    const f = fenteA(x.rs[x.curseur.r].ligne, x.curseur.t);
    [c0, c1] = [f.caseDebut, f.caseFin];
  }
  const lignes = lignesSel(x).map((r) => ({ ip: r.ip, param: r.param, cases: extraire(r.ligne, c0, c1) }));
  const texte = lignesSel(x)
    .map((r) => texteLigne(r.ligne, r.param, c0, c1))
    .join("\n");
  return { texte, bloc: { largeur: c1 - c0, lignes } };
}

const figeEntre = (piste, param, c0, c1) =>
  piste.verrous.some((v) => v.params.includes(param) && v.debut < c1 && v.fin > c0);

/** Colle le bloc au curseur. Une sélection plus large, multiple du bloc, est remplie en répétant le bloc.
 *  unParam (Ctrl+Maj+V) : seulement la ligne du bloc qui correspond à la ligne du curseur. */
export function coller(x, presse, unParam) {
  const { bloc } = presse;
  const cible = x.rs[x.curseur.r];
  const [s0, s1] = colonnes(x.sel);
  const c = x.sel.seule ? fenteA(cible.ligne, x.curseur.t).caseDebut : s0;
  const large = x.sel.seule ? bloc.largeur : s1 - s0;
  const fois = large > bloc.largeur && large % bloc.largeur === 0 ? large / bloc.largeur : 1;
  let n = 0;
  let figees = 0;
  const placer = (piste, param, cases) => {
    for (let k = 0; k < fois; k++) {
      const debut = c + k * bloc.largeur;
      if (debut >= x.projet.pas) break;
      if (figeEntre(piste, param, debut, debut + bloc.largeur)) figees++;
      else {
        remplacer(piste.lignes[param], debut, cases, x.projet.pas);
        if (param === "note") sonsPourNotes(piste, cases, debut, x.projet.pas);
      }
    }
    n++;
  };

  let lignes = bloc.lignes;
  if (unParam) {
    const l = lignes.find((y) => y.param === cible.param) ?? lignes.find((y) => genre(y.param) === genre(cible.param));
    if (!l) return `Rien de copié pour la ligne ${PARAMS[cible.param].nom}.`;
    lignes = [l];
  }
  if (lignes.length === 1) {
    const cibles = unParam || x.sel.seule ? [cible] : lignesSel(x);
    for (const r of cibles) if (genre(r.param) === genre(lignes[0].param)) placer(r.piste, r.param, lignes[0].cases);
    if (!n) return `Une ligne ${PARAMS[lignes[0].param].nom} ne se colle pas sur une ligne ${PARAMS[cible.param].nom}.`;
  } else {
    // plusieurs lignes : piste par piste à partir de celle du curseur, paramètre par paramètre
    const ips = [...new Set(lignes.map((y) => y.ip))];
    ips.forEach((ip, k) => {
      const piste = x.projet.pistes[cible.ip + k];
      if (!piste) return;
      for (const y of lignes.filter((z) => z.ip === ip)) {
        if (!piste.params.includes(y.param)) ajouterParam(x.projet, piste, y.param);
        placer(piste, y.param, y.cases);
      }
    });
  }
  const taille = `${pluriel(lignes.length, "ligne")} × ${pluriel(bloc.largeur * fois, "colonne")}`;
  return `Collé : ${taille}${figees ? `, ${figees} zone${figees > 1 ? "s" : ""} figée${figees > 1 ? "s" : ""} laissée${figees > 1 ? "s" : ""}` : ""}.`;
}

/** Colle un texte tabulé (venu d'un tableur) à partir du curseur, une colonne par cellule. */
export function collerTexte(x, texte) {
  const lignes = texte.replace(/\r/g, "").replace(/\n+$/, "").split("\n");
  const c = fenteA(x.rs[x.curseur.r].ligne, x.curseur.t).caseDebut;
  let illisibles = 0;
  let n = 0;
  lignes.forEach((t, i) => {
    const r = x.rs[x.curseur.r + i];
    if (!r) return;
    const cellules = t.split("\t").slice(0, x.projet.pas - c);
    if (figeEntre(r.piste, r.param, c, c + cellules.length)) return;
    const cases = cellules.map((cellule) => {
      const p = cellule.split("|").map((morceau) => {
        if (!morceau.trim()) return { v: null, w: 1 };
        const lu = lireValeur(r.param, morceau, x.projet.samples.map((s) => s.nom));
        if ("erreur" in lu) illisibles++;
        return { v: "erreur" in lu ? null : lu.v, w: 1 };
      });
      return { l: 1, p };
    });
    remplacer(r.ligne, c, cases, x.projet.pas);
    if (r.param === "note") sonsPourNotes(r.piste, cases, c, x.projet.pas);
    n++;
  });
  if (!n) return "Rien collé : la zone est figée ou hors de la feuille.";
  return `Collé depuis le presse-papiers : ${pluriel(n, "ligne")}${illisibles ? `, ${pluriel(illisibles, "valeur")} illisible${illisibles > 1 ? "s" : ""} laissée${illisibles > 1 ? "s" : ""} vide${illisibles > 1 ? "s" : ""}` : ""}.`;
}
