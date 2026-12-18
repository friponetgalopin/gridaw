// @ts-check
// Les samples. Sampler une zone fige ce qu'on y entend. Le projet garde les pistes de la zone telles qu'elles
// étaient (l'audio serait trop lourd pour le lien) et le son est recalculé une fois au chargement. Ensuite, un
// sample se joue comme un enregistrement : à son tempo d'origine, coupé net au bord de la zone et au bout de sa case.
// Sa crête est ramenée à celle d'une onde : à volume égal, il sonne aussi fort qu'un sinus.

import { construireGraphe, dureePas, jouerColonne, reglerPistes, tampons } from "./audio.js";
import { ancetres, descendants } from "./groupes.js";
import { MAX_SAMPLES, changerLongueur, estGroupe, nouvellePiste, sons } from "./modele.js";
import { MAX_PISTES } from "./pistes.js";

const TAUX = 44100;
/** @type {Map<string, Promise<AudioBuffer | null>>} */
const enCours = new Map();

/** Fige ce que jouent les lignes données entre les colonnes debut et fin, et le pose sur une nouvelle piste, au
 *  même endroit. Renvoie le message de la barre d'état. */
export function sampler(projet, lignes, debut, fin) {
  if (projet.samples.length >= MAX_SAMPLES) return `${MAX_SAMPLES} samples au plus dans une feuille.`;
  if (projet.pistes.filter((p) => !estGroupe(p)).length >= MAX_PISTES) {
    return `${MAX_PISTES} pistes au plus : supprime-en une, le sample se pose sur une nouvelle piste.`;
  }
  const touchees = new Set(lignes.map((l) => l.piste).flatMap((p) => (estGroupe(p) ? descendants(projet, p) : [p])));
  const jouees = [...touchees].filter(
    (p) => !estGroupe(p) && sons(p).some((s) => s.debut < fin && s.fin > debut),
  );
  if (!jouees.length) return "Rien ne joue dans cette zone : sélectionne des cases où il y a des sons, puis Alt+A.";
  // les pistes entendues, et les groupes qui les contiennent : leurs effets font partie du son
  const gardees = new Set(jouees.flatMap((p) => [p, ...ancetres(projet, p)]));
  const pistes = projet.pistes
    .filter((p) => gardees.has(p))
    .map((p) => {
      const copie = structuredClone(p);
      if (estGroupe(p)) copie.membres = descendants(projet, p).filter((d) => gardees.has(d)).length;
      return copie;
    });
  const source = { tempo: projet.tempo, temps: projet.temps, pas: projet.pas, debut, fin, pistes };
  changerLongueur(source, fin); // ce qui suit la zone ne s'entend pas dedans
  const n = Math.max(0, ...projet.samples.map((s) => Number(s.nom.slice(1)))) + 1;
  const nom = `S${n}`;
  projet.samples.push({ nom, cle: Math.random().toString(36).slice(2, 10), source });
  const piste = nouvellePiste(projet, nom);
  piste.lignes.onde.cases.splice(debut, fin - debut, { l: fin - debut, p: [{ v: nom, w: 1 }] });
  projet.pistes.push(piste);
  const secondes = ((fin - debut) * dureePas(projet)).toFixed(2).replace(".", ",");
  return `${nom} enregistré : ${secondes} s, posé sur une nouvelle piste. Alt+↑ sur une case d'onde le choisit ailleurs.`;
}

/** Calcule le son des samples qui ne l'ont pas encore. Résout à true si un nouveau son est prêt. */
export async function preparer(projet) {
  const nouveaux = projet.samples.filter((s) => !enCours.has(s.cle));
  await Promise.all(projet.samples.map((s) => rendre(s, projet.samples)));
  return nouveaux.length > 0;
}

function rendre(sample, samples) {
  if (!enCours.has(sample.cle)) enCours.set(sample.cle, calculer(sample, samples).catch(() => null));
  return /** @type {Promise<AudioBuffer | null>} */ (enCours.get(sample.cle));
}

async function calculer(sample, samples) {
  // un sample peut jouer ceux d'avant lui (jamais lui-même ni un plus récent : pas de boucle possible)
  const avant = samples.slice(0, samples.indexOf(sample));
  await Promise.all(avant.map((s) => rendre(s, samples)));
  const { source } = sample;
  const projet = { ...source, samples: avant };
  const pas = dureePas(projet);
  // on joue depuis la colonne 1 pour entendre ce qui sonne encore au début de la zone, puis on coupe
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(source.fin * pas * TAUX)), TAUX);
  const g = construireGraphe(ctx, projet);
  reglerPistes(g, projet);
  for (let c = 0; c < source.fin; c++) jouerColonne(g, projet, c, c * pas);
  const tout = await ctx.startRendering();
  const d0 = Math.min(tout.length - 1, Math.floor(source.debut * pas * TAUX));
  const buf = new AudioBuffer({ numberOfChannels: 2, length: tout.length - d0, sampleRate: TAUX });
  const voies = [0, 1].map((ch) => tout.getChannelData(ch).subarray(d0));
  let crete = 0;
  for (const v of voies) for (let i = 0; i < v.length; i++) crete = Math.max(crete, Math.abs(v[i]));
  voies.forEach((v, ch) => buf.copyToChannel(crete > 0 ? v.map((x) => x / crete) : v, ch));
  tampons.set(sample.cle, buf);
  return buf;
}

const cretes = new WeakMap();
/** n crêtes entre 0 et 1, pour dessiner la forme du sample dans ses cases ; null tant qu'il n'est pas calculé. */
export function forme(projet, nom, n = 11) {
  const buf = tampons.get(projet.samples.find((s) => s.nom === nom)?.cle);
  if (!buf) return null;
  if (!cretes.has(buf)) {
    const d = buf.getChannelData(0);
    const out = Array.from({ length: n }, (_, i) => {
      let m = 0;
      for (let j = Math.floor((i * d.length) / n); j < Math.floor(((i + 1) * d.length) / n); j++) m = Math.max(m, Math.abs(d[j]));
      return m;
    });
    const max = Math.max(1e-6, ...out);
    cretes.set(buf, out.map((x) => x / max));
  }
  return cretes.get(buf);
}
