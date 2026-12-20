// @ts-check
// Les samples. Sampler une zone fige ce qu'on y entend : le son est calculé une fois, puis gardé en WAV dans ce
// navigateur (stockage.js) et dans le fichier .gdw. Le projet garde aussi les pistes de la zone telles qu'elles
// étaient : le lien, trop petit pour l'audio, n'emporte qu'elles, et le son est recalculé chez qui l'ouvre. Un son
// importé (MP3, WAV…) n'a pas de pistes : seul le .gdw l'emporte. Un sample se joue comme un enregistrement : à son
// tempo d'origine, coupé net au bord de la zone et au bout de sa case.
// Il est enregistré à l'entrée du master (sans son gain ni son compresseur, qu'il retraverse en jouant) : à volume
// 50, il sonne comme la sélection samplée (audio.js, UNITE_SAMPLE).

import { construireGraphe, dureePas, jouerColonne, reglerPistes, tampons } from "./audio.js";
import { ancetres, descendants } from "./groupes.js";
import { evaluateur, lectures } from "./courbes.js";
import { MAX_SAMPLES, changerLongueur, estGroupe, nouvellePiste, sons } from "./modele.js";
import { MAX_PISTES } from "./pistes.js";
import { garder, lire, wav } from "./stockage.js";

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
  const nom = nomLibre(projet);
  projet.samples.push({ nom, cle: nouvelleCle(), source });
  const piste = nouvellePiste(projet, nom);
  piste.lignes.onde.cases.splice(debut, fin - debut, { l: fin - debut, p: [{ v: nom, w: 1 }] });
  projet.pistes.push(piste);
  const secondes = ((fin - debut) * dureePas(projet)).toFixed(2).replace(".", ",");
  return `${nom} enregistré : ${secondes} s, posé sur une nouvelle piste. Alt+↑ sur une case d'onde le choisit ailleurs.`;
}

const nomLibre = (projet) => `S${Math.max(0, ...projet.samples.map((s) => Number(s.nom.slice(1)))) + 1}`;
export const nouvelleCle = () => Math.random().toString(36).slice(2, 10);
export const decoderSon = (octets) => new OfflineAudioContext(2, 1, TAUX).decodeAudioData(octets.slice(0));

/** Pose un son importé (déjà décodé) comme sample, sur une nouvelle piste au nom du fichier, à partir de la colonne
 *  c, sur autant de colonnes qu'il dure (coupé à la fin de la boucle). Renvoie le message de la barre d'état. */
export function poserSon(projet, fichier, cle, buf, c) {
  if (projet.samples.length >= MAX_SAMPLES) return `${MAX_SAMPLES} samples au plus dans une feuille.`;
  if (projet.pistes.filter((p) => !estGroupe(p)).length >= MAX_PISTES) {
    return `${MAX_PISTES} pistes au plus : supprime-en une, le son se pose sur une nouvelle piste.`;
  }
  const nom = nomLibre(projet);
  projet.samples.push({ nom, cle, fichier, tempo: projet.tempo, temps: projet.temps }); // sa grille : celle de la feuille
  tampons.set(cle, buf);
  enCours.set(cle, Promise.resolve(buf));
  const voulu = Math.max(1, Math.ceil(buf.duration / dureePas(projet)));
  const l = Math.min(voulu, projet.pas - c);
  const piste = nouvellePiste(projet, fichier.replace(/\.[^.]*$/, "").trim().slice(0, 24) || nom);
  piste.lignes.onde.cases.splice(c, l, { l, p: [{ v: nom, w: 1 }] });
  projet.pistes.push(piste);
  const secondes = buf.duration.toFixed(2).replace(".", ",");
  const coupe = l < voulu ? `, coupé à la fin de la boucle (il lui faudrait ${voulu} colonnes)` : "";
  return `${nom} importé : ${fichier}, ${secondes} s, posé sur une nouvelle piste colonnes ${c + 1} à ${c + l}${coupe}.`;
}

/** Décode un son venu d'un fichier (.gdw ou import) et le prend pour le sample de cette clé. */
export async function charger(cle, octets) {
  const buf = await decoderSon(octets);
  tampons.set(cle, buf);
  enCours.set(cle, Promise.resolve(buf));
  return buf;
}

/** Les sons importés que ce navigateur n'a pas (projet venu d'un lien) : ils restent muets. */
export const manquants = (projet) => projet.samples.filter((s) => s.fichier && !tampons.has(s.cle) && enCours.has(s.cle));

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
  // déjà gardé dans ce navigateur (calculé avant, importé, ou venu d'un .gdw) : relu tel quel, sans recalcul
  const garde = await lire(sample.cle);
  if (garde) return charger(sample.cle, garde.octets);
  if (!sample.source) return null; // un son importé ailleurs : seul son .gdw l'apporte
  // un sample peut jouer ceux d'avant lui (jamais lui-même ni un plus récent : pas de boucle possible)
  const avant = samples.slice(0, samples.indexOf(sample));
  const prets = await Promise.all(avant.map((s) => rendre(s, samples)));
  const { source } = sample;
  const projet = { ...source, samples: avant };
  const pas = dureePas(projet);
  // on joue depuis la colonne 1 pour entendre ce qui sonne encore au début de la zone, puis on coupe
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(source.fin * pas * TAUX)), TAUX);
  const g = construireGraphe(ctx, projet);
  g.master.disconnect();
  g.master.gain.value = 1;
  g.master.connect(ctx.destination);
  reglerPistes(g, projet);
  for (let c = 0; c < source.fin; c++) jouerColonne(g, projet, c, c * pas);
  const tout = await ctx.startRendering();
  const d0 = Math.min(tout.length - 1, Math.floor(source.debut * pas * TAUX));
  const buf = new AudioBuffer({ numberOfChannels: 2, length: tout.length - d0, sampleRate: TAUX });
  for (let ch = 0; ch < 2; ch++) buf.copyToChannel(tout.getChannelData(ch).subarray(d0), ch);
  tampons.set(sample.cle, buf);
  // figé seulement s'il a tout entendu : sans un son importé absent, il sera recalculé à la prochaine ouverture
  if (prets.every(Boolean)) garder(sample.cle, "audio/wav", wav(buf));
  return buf;
}

/** Où en est la lecture l (lectures, courbes.js) de ce sample à la colonne c, en secondes depuis le début du
 *  sample : son départ (ligne start), plus le temps écoulé à la vitesse de la note (do 3 = vitesse d'origine), qui
 *  peut glisser pendant la lecture. Comme le son (audio.js) ; partagé par le dessin des cases et la vidéo. */
export function instant(projet, sample, l, note, c) {
  const n = Math.min(64, Math.max(1, Math.ceil((c - l.debut) * 4)));
  const h = (c - l.debut) / n;
  let s = 0;
  for (let i = 0; i < n; i++) s += 2 ** ((note(l.debut + (i + 0.5) * h) - 48) / 12);
  return (l.depart - 1) * dureePas(sample.source ?? sample) + s * h * dureePas(projet);
}

const BLOC = 256; // échantillons par crête de la table
const tables = new WeakMap();
/** Crêtes du son par blocs de BLOC échantillons, ramenées entre 0 et 1 : de quoi dessiner n'importe quel morceau. */
function table(buf) {
  if (!tables.has(buf)) {
    const canaux = Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c));
    const t = new Float32Array(Math.ceil(buf.length / BLOC));
    for (let b = 0; b < t.length; b++) {
      let m = 0;
      for (const d of canaux) for (let j = b * BLOC; j < Math.min(d.length, (b + 1) * BLOC); j++) m = Math.max(m, Math.abs(d[j]));
      t[b] = m;
    }
    const max = Math.max(1e-6, ...t);
    tables.set(buf, t.map((x) => x / max));
  }
  return tables.get(buf);
}

/** Ce que joue le son entre les colonnes debut et fin, en n barres : la crête (0 à 1) du morceau de sample lu sous
 *  chaque barre, d'après les lectures (ligne start comprise) et la note au début de chacune ; null où rien du
 *  sample ne sonne (après sa fin, ou une onde). null en entier tant qu'un des sons n'est pas calculé. */
export function apercu(projet, piste, son, debut, fin, n) {
  const note = evaluateur(piste, "note", son);
  const morceaux = lectures(piste, son).filter((l) => l.fin > debut && l.debut < fin);
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = debut + (i / n) * (fin - debut);
    const b = debut + ((i + 1) / n) * (fin - debut);
    const l = morceaux.find((m) => m.debut <= (a + b) / 2 && (a + b) / 2 < m.fin);
    const sample = l && projet.samples.find((s) => s.nom === l.onde);
    if (!sample) {
      out.push(null);
      continue;
    }
    const buf = tampons.get(sample.cle);
    if (!buf) return null;
    const temps = (c) => instant(projet, sample, l, note, c);
    const t = table(buf);
    const b0 = Math.floor((temps(a) * buf.sampleRate) / BLOC);
    const b1 = Math.max(b0 + 1, Math.ceil((temps(b) * buf.sampleRate) / BLOC));
    if (b0 >= t.length) {
      out.push(null);
      continue;
    }
    let m = 0;
    for (let j = b0; j < Math.min(b1, t.length); j++) m = Math.max(m, t[j]);
    out.push(m);
  }
  return out;
}
