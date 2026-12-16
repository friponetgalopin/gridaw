// @ts-check
// Modèle de la feuille, sans DOM. Une piste a une ligne par paramètre ; une ligne est une suite de cases qui
// couvre toute la boucle (somme des longueurs = nombre de colonnes) ; une case se splitte en parties pondérées.
// Une case non vide de la ligne « note » est un son : ses bords bornent toutes les courbes de la piste.

/** @typedef {{ v: any, w: number }} Partie */
/** @typedef {{ l: number, p: Partie[] }} Case */
/** @typedef {{ mode: "glisse" | "escalier", cases: Case[] }} Ligne */
/** @typedef {{ params: string[], debut: number, fin: number }} Verrou */
/** @typedef {{ id: string, nom: string, couleur: number, volume: number, muet: boolean, solo: boolean,
 *   ouverte: boolean, params: string[], lignes: Record<string, Ligne>, verrous: Verrou[] }} Piste */
/** @typedef {{ v: number, tempo: number, pas: number, temps: number, pistes: Piste[] }} Projet */

export const MAX_PARTIES = 8;
export const MAX_COLONNES = 512;
export const PALETTE = 8; // nombre de couleurs de piste (définies dans les tokens CSS)

export const ONDES = [
  { id: "sin", nom: "sinus", touche: "s" },
  { id: "tri", nom: "triangle", touche: "t" },
  { id: "car", nom: "carré", touche: "c" },
  { id: "sci", nom: "dent de scie", touche: "d" },
  { id: "bru", nom: "bruit", touche: "b" },
];

// genre : note (entier MIDI), onde (identifiant), nombre (borné). defaut : valeur neutre d'une case vide.
// pas : ce que fait Alt+↑/↓ ; pasMaj : avec Maj (l'octave pour une note, l'unité pour un nombre).
export const PARAMS = {
  note: { nom: "note", genre: "note", obligatoire: true, defaut: null, min: 12, max: 119, pas: 1, pasMaj: 12 },
  onde: { nom: "onde", genre: "onde", obligatoire: true, defaut: "tri" },
  volume: { nom: "volume", genre: "nombre", obligatoire: true, defaut: 40, min: 0, max: 100, pas: 10, pasMaj: 1 },
  filtre: { nom: "filtre", genre: "nombre", defaut: 100, min: 0, max: 100, pas: 10, pasMaj: 1 },
  passehaut: { nom: "passe-haut", genre: "nombre", defaut: 0, min: 0, max: 100, pas: 10, pasMaj: 1 },
  resonance: { nom: "résonance", genre: "nombre", defaut: 0, min: 0, max: 100, pas: 10, pasMaj: 1 },
  pan: { nom: "panoramique", genre: "nombre", defaut: 0, min: -100, max: 100, pas: 10, pasMaj: 1 },
  distorsion: { nom: "distorsion", genre: "nombre", defaut: 0, min: 0, max: 100, pas: 10, pasMaj: 1 },
  reverb: { nom: "réverb", genre: "nombre", defaut: 0, min: 0, max: 100, pas: 10, pasMaj: 1 },
  echo: { nom: "écho", genre: "nombre", defaut: 0, min: 0, max: 100, pas: 10, pasMaj: 1 },
  // ligne de tête d'un groupe : elle montre ce que jouent ses pistes et ne s'écrit pas
  resume: { nom: "pistes", genre: "resume" },
};
export const ORDRE = Object.keys(PARAMS).filter((p) => p !== "resume");
export const OBLIGATOIRES = ORDRE.filter((p) => PARAMS[p].obligatoire);
/** Ce qu'un groupe peut ajouter : les effets, appliqués au mélange de ses pistes. */
export const EFFETS_GROUPE = ORDRE.filter((p) => !["note", "onde", "volume"].includes(p));

// ——— notes ———

const NOMS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const LETTRES = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const SOLFEGE = { do: 0, re: 2, ré: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11 };

/** « A2 », « c#4 », « Eb3 », « sol2 » → numéro MIDI ; null si ce n'est pas une note. */
export function lireNote(texte) {
  const t = texte.trim().toLowerCase().replace("♯", "#").replace("♭", "b");
  const m = t.match(/^([a-g]|do|ré|re|mi|fa|sol|la|si)(#|b)?(\d)$/);
  if (!m) return null;
  const base = m[1].length === 1 ? LETTRES[m[1]] : SOLFEGE[m[1]];
  const midi = (Number(m[3]) + 1) * 12 + base + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  return midi >= PARAMS.note.min && midi <= PARAMS.note.max ? midi : null;
}

export const nomNote = (midi) => NOMS[midi % 12] + (Math.floor(midi / 12) - 1);
export const frequence = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** Lit une valeur tapée pour un paramètre. Renvoie { v } ou { erreur } (message pour la personne). */
export function lireValeur(param, texte) {
  const def = PARAMS[param];
  const t = texte.trim();
  if (def.genre === "resume") return { erreur: "Cette ligne montre ce que jouent les pistes du groupe : écris dans leurs cases." };
  if (def.genre === "note") {
    const v = lireNote(t);
    return v === null
      ? { erreur: `« ${t} » n'est pas une note. Écris une lettre de A à G puis l'octave, comme A2 ou C#4.` }
      : { v };
  }
  if (def.genre === "onde") {
    const bas = t.toLowerCase();
    const o = ONDES.find((x) => x.id === bas || x.nom === bas || x.touche === bas || x.nom.startsWith(bas));
    return o && bas ? { v: o.id } : { erreur: `« ${t} » n'est pas une onde. Tape s, t, c, d ou b.` };
  }
  const n = Number(t.replace(",", "."));
  if (t === "" || !Number.isFinite(n)) {
    return { erreur: `« ${t} » n'est pas un nombre. ${def.nom} : de ${def.min} à ${def.max}.` };
  }
  return { v: borner(Math.round(n), def.min, def.max) };
}

export const borner = (x, a, b) => Math.min(b, Math.max(a, x));

/** Texte affiché dans une case. */
export function texteValeur(param, v) {
  if (v === null || v === undefined) return "";
  const genre = PARAMS[param].genre;
  if (genre === "note") return nomNote(v);
  if (genre === "onde") return ONDES.find((o) => o.id === v)?.nom ?? "";
  return String(v);
}

// ——— création ———

export const caseVide = (l = 1) => ({ l, p: [{ v: null, w: 1 }] });
export const ligneVide = (pas, param) => ({
  mode: /** @type {"glisse"|"escalier"} */ (param === "note" || param === "onde" ? "escalier" : "glisse"),
  cases: Array.from({ length: pas }, () => caseVide()),
});

/** @param {Projet} projet */
export function nouvellePiste(projet, nom) {
  const prises = projet.pistes.map((p) => p.couleur);
  const libre = [...Array(PALETTE).keys()].find((c) => !prises.includes(c));
  const n = projet.pistes.length + 1;
  /** @type {Piste} */
  const piste = {
    id: idLibre(projet),
    nom: nom || `Piste ${n}`,
    couleur: libre ?? projet.pistes.length % PALETTE,
    volume: 80,
    muet: false,
    solo: false,
    ouverte: true,
    params: [...OBLIGATOIRES],
    lignes: {},
    verrous: [],
  };
  for (const p of piste.params) piste.lignes[p] = ligneVide(projet.pas, p);
  return piste;
}

/** Un groupe suit ses membres pistes dans projet.pistes : il porte des effets appliqués à leur mélange. */
export function nouveauGroupe(projet, membres, nom) {
  const g = nouvellePiste(projet, nom || `Groupe ${projet.pistes.filter(estGroupe).length + 1}`);
  return { ...g, volume: 100, params: [], lignes: {}, membres };
}

function idLibre(projet) {
  let i = 1;
  while (projet.pistes.some((p) => p.id === `p${i}`)) i++;
  return `p${i}`;
}

/** @returns {Projet} */
export function nouveauProjet() {
  const projet = { v: 2, tempo: 112, pas: 16, temps: 4, pistes: [] };
  projet.pistes.push(nouvellePiste(projet, "Kick"));
  return projet;
}

export function ajouterParam(projet, piste, param) {
  if (piste.params.includes(param)) return;
  piste.lignes[param] = ligneVide(projet.pas, param);
  piste.params = ORDRE.filter((p) => piste.params.includes(p) || p === param);
}

// ——— cases et parties ———

const somme = (parts) => parts.reduce((s, x) => s + x.w, 0);
const normaliser = (parts) => {
  const s = somme(parts);
  return parts.map((x) => ({ v: x.v, w: x.w / s }));
};
export const estVide = (k) => k.p.every((x) => x.v === null);

/** Les fentes d'une ligne : une par partie, avec ses bords en colonnes (fractionnaires). */
export function fentes(ligne) {
  const out = [];
  let debut = 0;
  ligne.cases.forEach((k, ci) => {
    const s = somme(k.p);
    let x = debut;
    k.p.forEach((part, pi) => {
      const fin = x + (part.w / s) * k.l;
      out.push({ debut: x, fin, ci, pi, v: part.v, caseDebut: debut, caseFin: debut + k.l });
      x = fin;
    });
    debut += k.l;
  });
  return out;
}

export const fenteA = (ligne, t) => {
  const fs = fentes(ligne);
  return fs.find((f) => t >= f.debut - 1e-9 && t < f.fin - 1e-9) ?? fs[fs.length - 1];
};

export function debutCase(ligne, ci) {
  let d = 0;
  for (let i = 0; i < ci; i++) d += ligne.cases[i].l;
  return d;
}

/** Coupe la case qui chevauche la colonne c en deux cases ; chaque partie garde sa place dans le temps. */
export function couper(ligne, c) {
  let debut = 0;
  for (let i = 0; i < ligne.cases.length; i++) {
    const k = ligne.cases[i];
    const fin = debut + k.l;
    if (c <= debut) return;
    if (c < fin) {
      ligne.cases.splice(i, 1, morceau(k, debut, debut, c), morceau(k, debut, c, fin));
      return;
    }
    debut = fin;
  }
}

function morceau(k, debut, a, b) {
  const s = somme(k.p);
  const p = [];
  let x = debut;
  for (const part of k.p) {
    const pa = x;
    x += (part.w / s) * k.l;
    const recouvre = Math.min(b, x) - Math.max(a, pa);
    if (recouvre > 1e-9) p.push({ v: part.v, w: recouvre });
  }
  return { l: b - a, p: normaliser(p) };
}

/** Index des cases entières comprises entre les colonnes c0 et c1, après découpe. */
function plage(ligne, c0, c1) {
  couper(ligne, c0);
  couper(ligne, c1);
  let debut = 0;
  let i0 = -1;
  let i1 = -1;
  ligne.cases.forEach((k, i) => {
    if (debut === c0) i0 = i;
    debut += k.l;
    if (debut === c1) i1 = i + 1;
  });
  return [i0, i1];
}

/** Copie profonde des cases entre c0 et c1. */
export function extraire(ligne, c0, c1) {
  const copie = structuredClone(ligne);
  const [i0, i1] = plage(copie, c0, c1);
  return copie.cases.slice(i0, i1);
}

/** Remplace les colonnes c0… par les cases données (tronquées au bord de la boucle). */
export function remplacer(ligne, c0, cases, pas) {
  let l = 0;
  const gardees = [];
  for (const k of cases) {
    if (c0 + l >= pas) break;
    const reste = pas - c0 - l;
    gardees.push(k.l > reste ? morceau(k, 0, 0, reste) : structuredClone(k));
    l += Math.min(k.l, reste);
  }
  const [i0, i1] = plage(ligne, c0, c0 + l);
  ligne.cases.splice(i0, i1 - i0, ...gardees);
}

export function vider(ligne, c0, c1) {
  const [i0, i1] = plage(ligne, c0, c1);
  for (let i = i0; i < i1; i++) ligne.cases[i] = caseVide(ligne.cases[i].l);
}

/** Fusionne les cases entre c0 et c1 en une seule : chaque valeur garde sa place et sa durée, et un vide
 *  prolonge la valeur d'avant (celle d'après s'il ouvre la case) ; la note s'allonge sans que rien ne glisse. */
export function fusionner(ligne, c0, c1) {
  const [i0, i1] = plage(ligne, c0, c1);
  const tout = ligne.cases.slice(i0, i1).flatMap((k) => k.p.map((x) => ({ v: x.v, w: (x.w / somme(k.p)) * k.l })));
  let v = tout.find((x) => x.v !== null)?.v ?? null;
  const parts = [];
  for (const x of tout) {
    v = x.v ?? v;
    const prec = parts[parts.length - 1];
    if (prec && prec.v === v) prec.w += x.w;
    else parts.push({ v, w: x.w });
  }
  ligne.cases.splice(i0, i1 - i0, { l: c1 - c0, p: normaliser(parts) });
}

/** Défait une fusion : une case par colonne, chaque partie garde sa place dans le temps. */
export function defusionner(ligne, ci) {
  const debut = debutCase(ligne, ci);
  const fin = debut + ligne.cases[ci].l;
  for (let c = debut + 1; c < fin; c++) couper(ligne, c);
}

/** Réunit les parties d'une case en une seule, qui garde la première valeur posée. */
export function reunir(ligne, ci) {
  const k = ligne.cases[ci];
  k.p = [{ v: k.p.find((x) => x.v !== null)?.v ?? null, w: 1 }];
}

/** Coupe la partie pi en deux moitiés de même valeur. Renvoie false au-delà de MAX_PARTIES. */
export function splitter(ligne, ci, pi) {
  const k = ligne.cases[ci];
  if (k.p.length >= MAX_PARTIES) return false;
  const s = somme(k.p);
  const x = k.p[pi];
  k.p.splice(pi, 1, { v: x.v, w: x.w / s / 2 }, { v: x.v, w: x.w / s / 2 });
  k.p = normaliser(k.p);
  return true;
}

// ——— groupes ———

export const estGroupe = (piste) => piste.membres !== undefined;

/** Un groupe précède ses pistes dans projet.pistes : `membres` = le nombre d'entrées qui le suivent et en font
 *  partie. Prévu pour des groupes dans des groupes (le plus proche qui couvre une piste est son groupe). */
export function membresDe(projet, groupe) {
  const j = projet.pistes.indexOf(groupe);
  return projet.pistes.slice(j + 1, j + 1 + groupe.membres).filter((p) => groupeDe(projet, p) === groupe);
}

export function groupeDe(projet, piste) {
  const i = projet.pistes.indexOf(piste);
  for (let j = i - 1; j >= 0; j--) {
    const g = projet.pistes[j];
    if (estGroupe(g) && j + g.membres >= i) return g;
  }
  return null;
}

/** S'entend-elle ? Coupée, ou son groupe coupé : non. Une isolation laisse passer le groupe et ses pistes. */
export function audible(projet, piste) {
  if (piste.muet) return false;
  const groupe = estGroupe(piste) ? null : groupeDe(projet, piste);
  if (groupe?.muet) return false;
  if (!projet.pistes.some((p) => p.solo)) return true;
  if (estGroupe(piste)) return piste.solo || membresDe(projet, piste).some((p) => p.solo);
  return piste.solo || Boolean(groupe?.solo);
}

/** Les lignes affichées, dans l'ordre, avec leur branche d'arbre (comme `tree -F`) : un groupe, puis ses pistes,
 *  puis ses effets ; une piste, sa note puis ses paramètres si elle est dépliée. */
export function arbre(projet) {
  const out = [];
  const ligne = (piste, ip, param, branche) => out.push({ piste, ip, param, branche });
  const noeud = (ip, avant, dernier, racine) => {
    const piste = projet.pistes[ip];
    const branche = racine ? "" : avant + (dernier ? "└─ " : "├─ ");
    const suite = racine ? "" : avant + (dernier ? "   " : "│  ");
    const tete = estGroupe(piste) ? "resume" : "note";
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

// ——— sons et verrous ———

/** Les sons d'une piste : les cases non vides de la ligne note. Un groupe : toute la boucle, un seul « son »
 *  qui borne les courbes de ses effets. */
export function sons(piste) {
  if (estGroupe(piste)) {
    const l = piste.lignes[piste.params[0]];
    return l ? [{ debut: 0, fin: l.cases.reduce((n, k) => n + k.l, 0), ci: -1 }] : [];
  }
  const out = [];
  let debut = 0;
  piste.lignes.note.cases.forEach((k, ci) => {
    if (!estVide(k)) out.push({ debut, fin: debut + k.l, ci });
    debut += k.l;
  });
  return out;
}

export const sonA = (piste, t) => sons(piste).find((s) => t >= s.debut && t < s.fin) ?? null;

/** Le verrou qui couvre ce paramètre à l'instant t (colonnes), ou null. */
export const verrouA = (piste, param, t) =>
  piste.verrous.find((v) => v.params.includes(param) && t >= v.debut - 1e-9 && t < v.fin - 1e-9) ?? null;

/** Change le nombre de colonnes : ajoute des cases vides ou tronque. */
export function changerLongueur(projet, pas) {
  for (const piste of projet.pistes) {
    for (const p of piste.params) {
      const ligne = piste.lignes[p];
      if (pas > projet.pas) {
        for (let i = projet.pas; i < pas; i++) ligne.cases.push(caseVide());
      } else {
        const [i0] = plage(ligne, pas, projet.pas);
        ligne.cases.splice(i0);
      }
    }
    piste.verrous = piste.verrous
      .filter((v) => v.debut < pas)
      .map((v) => ({ ...v, fin: Math.min(v.fin, pas) }));
  }
  projet.pas = pas;
}
