// @ts-check
// Le projet vit dans l'adresse (#…, compressé) et dans le localStorage : pas de compte, pas de serveur. Une adresse
// partagée vient d'ailleurs : tout ce qui en sort est revalidé ici avant d'entrer dans la feuille.

import { segmentsOnde } from "./courbes.js";
import { EFFETS_GROUPE, MAX_COLONNES, MAX_TEMPO, MIN_TEMPO, arrondir, arrondirTempo, MAX_PARTIES, MAX_SAMPLES, MAX_VALEURS, ONDES, OBLIGATOIRES, ORDRE, PALETTE, PARAMS, borner } from "./modele.js";

const CLE = "gridaw:projet";

const b64 = (octets) => btoa(String.fromCharCode(...octets)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function transformer(octets, flux) {
  const sortie = new Blob([octets]).stream().pipeThrough(flux);
  return new Uint8Array(await new Response(sortie).arrayBuffer());
}

export async function encoder(projet) {
  const json = new TextEncoder().encode(JSON.stringify(projet));
  return b64(await transformer(json, new CompressionStream("deflate-raw")));
}

export async function decoder(texte) {
  const octets = await transformer(deb64(texte), new DecompressionStream("deflate-raw"));
  return valider(JSON.parse(new TextDecoder().decode(octets)));
}

export function sauverLocal(projet) {
  try {
    localStorage.setItem(CLE, JSON.stringify(projet));
  } catch {
    // stockage plein ou refusé : l'adresse garde quand même le projet
  }
}

export function lireLocal() {
  try {
    const brut = localStorage.getItem(CLE);
    return brut ? valider(JSON.parse(brut)) : null;
  } catch {
    return null;
  }
}

// ——— validation ———

const echec = (quoi) => {
  throw new Error(`projet invalide : ${quoi}`);
};
const entier = (x, a, b) => (Number.isInteger(x) && x >= a && x <= b ? x : echec(`${x} hors de [${a}, ${b}]`));

function valeur(param, v, noms) {
  if (v === null) return null;
  const def = PARAMS[param];
  if (Array.isArray(v) && def.genre !== "onde") {
    return v.length >= 2 && v.length <= MAX_VALEURS ? v.map((x) => valeur(param, x, noms)) : echec("liste de valeurs");
  }
  if (def.genre === "note") return entier(v, def.min, def.max);
  if (def.genre === "onde") return ONDES.some((o) => o.id === v) || noms.includes(v) ? v : echec(`onde ${v}`);
  return typeof v === "number" && Number.isFinite(v) ? borner(arrondir(def, v), def.min, def.max) : echec(`nombre ${v}`);
}

/** Avant la v5, une ligne glissait d'une partie à l'autre (sauf en « escalier ») : les parties posées d'une case
 *  deviennent une seule partie qui glisse par toutes leurs valeurs. Les glissés d'une case à l'autre sont perdus. */
function fondre(k) {
  const vs = k.p.map((x) => x.v).filter((v) => v !== null);
  return vs.length >= 2 ? { l: k.l, p: [{ v: vs.slice(0, MAX_VALEURS), w: 1 }] } : k;
}

function ligne(param, brut, pas, noms, version) {
  if (!brut || !Array.isArray(brut.cases)) echec("ligne");
  const cases = brut.cases.map((k) => {
    const l = entier(k?.l, 1, pas);
    if (!Array.isArray(k.p) || !k.p.length || k.p.length > MAX_PARTIES) echec("parties");
    const p = k.p.map((x) => {
      const w = typeof x?.w === "number" && x.w > 0 && Number.isFinite(x.w) ? x.w : echec("poids");
      return { v: valeur(param, x.v ?? null, noms), w };
    });
    return { l, p };
  });
  if (cases.reduce((s, k) => s + k.l, 0) !== pas) echec("longueur de ligne");
  const glissait = version < 5 && brut.mode !== "escalier" && PARAMS[param].genre !== "onde";
  return { cases: glissait ? cases.map(fondre) : cases };
}

/** v1 (le premier jour des groupes) : un groupe suivait ses pistes ; depuis la v2, il les précède. */
function remonterGroupes(brut) {
  const out = [...brut];
  for (const g of brut) {
    if (g?.membres === undefined) continue;
    const k = out.indexOf(g);
    out.splice(k, 1);
    out.splice(Math.max(0, k - entier(g.membres, 1, k)), 0, g);
  }
  return out;
}

/** Avant la v4, la ligne note découpait les sons. L'onde prend ses cases, chacune avec l'onde qu'elle jouait :
 *  la feuille sonne pareil. */
function ondeDepuisNote(lignes) {
  let debut = 0;
  const cases = lignes.note.cases.map((k) => {
    const son = { debut, fin: debut + k.l };
    debut += k.l;
    if (k.p.every((x) => x.v === null)) return { l: k.l, p: [{ v: null, w: 1 }] };
    const segments = segmentsOnde({ lignes }, son).slice(0, MAX_PARTIES);
    return { l: k.l, p: segments.map((x) => ({ v: x.onde, w: (x.fin - x.debut) / k.l })) };
  });
  lignes.onde = { cases };
}

/** Les samples, dans l'ordre : chacun ne peut jouer que ceux d'avant lui. Remplit noms au passage. */
function samples(bruts, noms, version, grille) {
  if (bruts.length > MAX_SAMPLES) echec("trop de samples");
  const cles = [];
  return bruts.map((s) => {
    const nom = typeof s?.nom === "string" && /^S\d{1,3}$/.test(s.nom) && !noms.includes(s.nom) ? s.nom : echec("nom de sample");
    const cle = typeof s.cle === "string" && /^[a-z0-9]{1,16}$/.test(s.cle) && !cles.includes(s.cle) ? s.cle : echec("clé de sample");
    if (s.source === undefined) {
      // un son importé : seul son nom de fichier voyage, l'audio est dans le .gdw
      const fichier = typeof s.fichier === "string" && s.fichier.trim() ? s.fichier.trim().slice(0, 80) : echec("fichier de sample");
      // sa grille (la colonne de la ligne start) : celle de la feuille à l'import ; celle du projet s'il n'en a pas
      const tempo = s.tempo >= MIN_TEMPO && s.tempo <= MAX_TEMPO ? arrondirTempo(s.tempo) : grille.tempo;
      const temps = Number.isInteger(s.temps) && s.temps >= 1 && s.temps <= 16 ? s.temps : grille.temps;
      noms.push(nom);
      cles.push(cle);
      return { nom, cle, fichier, tempo, temps };
    }
    const { tempo, temps, pas, pistes } = valider(s.source, [...noms], version);
    const fin = entier(s.source.fin, 1, pas);
    const debut = entier(s.source.debut, 0, fin - 1);
    noms.push(nom);
    cles.push(cle);
    return { nom, cle, source: { tempo, temps, pas, debut, fin, pistes } };
  });
}

/** Reconstruit un projet propre à partir d'un objet venu de l'extérieur ; lève une erreur s'il est incohérent.
 *  noms : pour la source d'un sample, les samples qu'elle peut jouer ; version : celle du lien qui la contient. */
export function valider(brut, noms = null, version = brut?.v ?? 1) {
  if (!brut || typeof brut !== "object" || !Array.isArray(brut.pistes)) echec("racine");
  const pas = entier(brut.pas, 1, MAX_COLONNES);
  // colonnes par temps ; absent des liens d'avant le ternaire
  const temps = Number.isInteger(brut.temps) && brut.temps >= 1 && brut.temps <= 16 ? brut.temps : 4;
  const tempo = typeof brut.tempo === "number" && brut.tempo >= MIN_TEMPO && brut.tempo <= MAX_TEMPO
    ? arrondirTempo(brut.tempo)
    : echec(`tempo ${brut.tempo}`);
  if (brut.pistes.length > 32) echec("trop de pistes");
  const source = version >= 2 ? brut.pistes : remonterGroupes(brut.pistes);
  const permisSamples = noms ?? [];
  const liste = noms ? [] : samples(Array.isArray(brut.samples) ? brut.samples : [], permisSamples, version, { tempo, temps });
  const fins = []; // fins des groupes ouverts : un groupe tient entièrement dans celui qui le contient
  const pistes = source.map((p, i) => {
    while (fins.length && fins[fins.length - 1] < i) fins.pop();
    const groupe = p?.membres !== undefined;
    if (groupe) {
      const fin = i + entier(p.membres, 1, source.length - 1 - i);
      if (fins.length && fin > fins[fins.length - 1]) echec("groupe à cheval");
      fins.push(fin);
    }
    const permis = groupe ? EFFETS_GROUPE : ORDRE;
    const params = permis.filter((x) => (!groupe && OBLIGATOIRES.includes(x)) || (Array.isArray(p.params) && p.params.includes(x)));
    const lignes = {};
    for (const x of params) lignes[x] = ligne(x, p.lignes?.[x], pas, permisSamples, version);
    if (version < 4 && lignes.note) ondeDepuisNote(lignes);
    const piste = {
      id: `p${i + 1}`,
      nom: typeof p.nom === "string" && p.nom.trim() ? p.nom.trim().slice(0, 24) : `Piste ${i + 1}`,
      couleur: entier(p.couleur, 0, PALETTE - 1),
      volume: entier(p.volume, 0, 100),
      ouverte: p.ouverte !== false,
      params,
      lignes,
    }; // les blocs figés, « couper » et « isoler » des liens d'avant sont ignorés
    return groupe ? { ...piste, membres: p.membres } : piste;
  });
  const n = pistes.filter((p) => !("membres" in p)).length;
  if (n < 1 || n > 16 || pistes.length - n > 16) echec("nombre de pistes ou de groupes");
  return { v: 5, tempo, pas, temps, pistes, samples: liste };
}
