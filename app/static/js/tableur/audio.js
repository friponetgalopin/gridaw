// @ts-check
// Synthèse et lecture. Un son = des sources (une par plage d'onde, cinq avec l'unison) → volume → filtre →
// passe-haut → distorsion → bitcrush → sidechain → panoramique → bus de la piste → circuit de son groupe (bus.js) ou master, avec deux envois (réverb, écho).
// Chaque paramètre suit sa courbe, échantillonnée et passée à setValueCurveAtTime. Le même graphe sert à la
// lecture et à l'export (OfflineAudioContext).

import { CONV, arreterGroupes, automatiser, broyeur, chaine, courbeDistorsion, parallele, pompe } from "./bus.js";
import { evaluateur, lectures } from "./courbes.js";
import { PARAMS, estGroupe, frequence, sons } from "./modele.js";
import { groupeDe } from "./groupes.js";

/** Branche un nœud sur le circuit du groupe de la piste, ou sur le master ; rebranche s'il a changé. La sonde de
 *  la piste (l'oscilloscope du panneau) l'écoute aussi. */
function brancher(g, projet, piste, noeud) {
  const groupe = groupeDe(projet, piste);
  const vers = groupe ? chaine(g, groupe).entree : g.master;
  if (noeud.vers === vers) return;
  noeud.disconnect();
  noeud.connect(vers);
  noeud.connect(sonde(g, piste.id));
  noeud.vers = vers;
}

/** L'analyseur d'une piste ou d'un groupe : il ne sort nulle part, le panneau y lit la forme d'onde. */
export function sonde(g, id) {
  let a = g.sondes.get(id);
  if (!a) {
    a = g.ctx.createAnalyser();
    a.fftSize = 2048;
    g.sondes.set(id, a);
  }
  return a;
}

const RESOLUTION = 400; // points de courbe par seconde
const AVANCE = 0.12; // secondes planifiées à l'avance
const TYPES = { sin: "sine", tri: "triangle", car: "square", sci: "sawtooth" };
/** Le son calculé de chaque sample (samples.js), par sa clé. */
export const tampons = new Map();

// une colonne = une double-croche (4 par temps) ou une croche de triolet (3 par temps, ternaire)
export const dureePas = (projet) => 60 / projet.tempo / projet.temps;

// ——— graphe commun ———

function bufferBruit(ctx) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function reponseReverb(ctx) {
  const n = Math.floor(ctx.sampleRate * 2.2);
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-3.2 * i) / n) * (1 - i / n);
  }
  return buf;
}

/** @param {BaseAudioContext} ctx */
export function construireGraphe(ctx, projet) {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.ratio.value = 4;
  comp.connect(ctx.destination);
  const master = ctx.createGain();
  master.gain.value = 1.5;
  master.connect(comp);

  const reverb = ctx.createConvolver();
  reverb.buffer = reponseReverb(ctx);
  const retourReverb = ctx.createGain();
  retourReverb.gain.value = 0.55;
  reverb.connect(retourReverb).connect(master);

  const echo = ctx.createDelay(2);
  echo.delayTime.value = dureePas(projet) * 3;
  const assourdi = ctx.createBiquadFilter();
  assourdi.frequency.value = 3200;
  const reinjection = ctx.createGain();
  reinjection.gain.value = 0.42;
  echo.connect(assourdi).connect(reinjection).connect(echo);
  const retourEcho = ctx.createGain();
  retourEcho.gain.value = 0.7;
  assourdi.connect(retourEcho).connect(master);

  const g = { ctx, master, comp, reverb, echo, bruit: bufferBruit(ctx), bus: new Map(), envois: new Map(), groupes: new Map(), sondes: new Map(), voix: new Set() };
  return Object.assign(g, { temps: projet.temps });
}

const gainPiste = (piste) => (piste.volume / 100) ** 2;
const NIVEAU = 0.38; // un son à volume 100 : sa crête avant le bus de piste
// Un sample est enregistré à l'entrée du master. Ce gain le rend tel quel quand il joue à volume neutre (50) sur
// une piste à son volume de départ (80) : la sélection samplée et le sample sonnent pareil.
const UNITE_SAMPLE = 1 / ((PARAMS.volume.defaut / 100) ** 2 * NIVEAU * gainPiste({ volume: 80 }));

/** Le bus d'une piste, branché sur le circuit de son groupe ou sur le master (rebranché s'il change). */
function bus(g, piste, projet) {
  let b = g.bus.get(piste.id);
  if (!b) {
    b = g.ctx.createGain();
    b.gain.value = gainPiste(piste);
    g.bus.set(piste.id, b);
  }
  brancher(g, projet, piste, b);
  return b;
}

/** Les envois d'une piste vers la réverb et l'écho, au niveau de son bus : son volume les règle aussi. */
function envoisPiste(g, piste, projet) {
  let e = g.envois.get(piste.id);
  if (!e) {
    e = { reverb: g.ctx.createGain(), echo: g.ctx.createGain() };
    e.reverb.connect(g.reverb);
    e.echo.connect(g.echo);
    for (const n of [e.reverb, e.echo]) n.gain.value = gainPiste(piste);
    g.envois.set(piste.id, e);
  }
  return e;
}

/** Volumes et groupes : appliqué tout de suite, sans toucher aux cases. */
export function reglerPistes(g, projet) {
  for (const piste of projet.pistes) {
    if (estGroupe(piste)) brancher(g, projet, piste, chaine(g, piste).sortie);
    const noeud = estGroupe(piste) ? chaine(g, piste).entree : bus(g, piste, projet);
    noeud.gain.setTargetAtTime(gainPiste(piste), 0, 0.02);
    for (const n of Object.values(g.envois.get(piste.id) ?? {})) n.gain.setTargetAtTime(gainPiste(piste), 0, 0.02);
  }
  g.echo.delayTime.setTargetAtTime(dureePas(projet) * 3, 0, 0.05);
  g.temps = projet.temps;
}

/** Joue un tour de boucle à partir de quand : les sons qui commencent à la colonne c (toutes si c est null),
 *  et, au début du tour, les courbes des groupes. */
export function jouerColonne(g, projet, c, quand) {
  const pas = dureePas(projet);
  for (const piste of projet.pistes) {
    if (estGroupe(piste)) {
      if (c === 0) automatiser(g, piste, quand, projet.pas, pas);
      continue;
    }
    for (const son of sons(piste)) if (son.debut === c) jouerSon(g, projet, piste, son, quand);
  }
}

// ——— un son ———

/** Courbe de la fonction f entre les colonnes a et b, transformée par conv, prête pour setValueCurveAtTime. */
function courbe(f, a, b, secondes, conv) {
  const n = Math.max(2, Math.ceil(secondes * RESOLUTION));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = conv(f(a + ((b - a) * i) / (n - 1)), (secondes * i) / (n - 1));
  return out;
}

const piloter = (param, valeurs, quand, duree) => {
  param.value = valeurs[0];
  param.setValueCurveAtTime(valeurs, quand, duree);
};

export function jouerSon(g, projet, piste, son, quand, sortie = bus(g, piste, projet), vers = envoisPiste(g, piste, projet)) {
  const ctx = g.ctx;
  const pas = dureePas(projet);
  const duree = (son.fin - son.debut) * pas;
  const f = (param) => evaluateur(piste, param, son);
  const sur = (param, conv) => courbe(f(param), son.debut, son.fin, duree, conv);
  const a = piste.params.includes.bind(piste.params);

  // volume, avec des bords de quelques millisecondes pour éviter les clics
  const vca = ctx.createGain();
  piloter(
    vca.gain,
    sur("volume", (v, t) => (v / 100) ** 2 * NIVEAU * Math.min(1, t / 0.003, (duree - t) / 0.006)),
    quand,
    duree,
  );
  let fin = /** @type {AudioNode} */ (vca);

  if (a("filtre") || a("resonance")) {
    const filtre = ctx.createBiquadFilter();
    piloter(filtre.frequency, sur("filtre", CONV.filtre), quand, duree);
    piloter(filtre.Q, sur("resonance", CONV.resonance), quand, duree);
    fin = fin.connect(filtre);
  }
  if (a("passehaut")) {
    const passeHaut = ctx.createBiquadFilter();
    passeHaut.type = "highpass";
    piloter(passeHaut.frequency, sur("passehaut", CONV.passehaut), quand, duree);
    fin = fin.connect(passeHaut);
  }
  for (const [param, effet, convSec, convMouille] of [
    ["distorsion", () => Object.assign(ctx.createWaveShaper(), { curve: courbeDistorsion() }), CONV.sec, CONV.mouille],
    ["crush", () => broyeur(ctx, quand, quand + duree + 0.02), CONV.crushSec, CONV.crushMouille],
  ]) {
    if (!a(param)) continue;
    const p = parallele(ctx, fin, effet());
    piloter(p.sec.gain, sur(param, convSec), quand, duree);
    piloter(p.mouille.gain, sur(param, convMouille), quand, duree);
    fin = p.somme;
  }
  if (a("pompe")) {
    const creux = ctx.createGain();
    const fp = f("pompe");
    piloter(creux.gain, courbe((x) => pompe(fp(x), x, projet.temps), son.debut, son.fin, duree, (v) => v), quand, duree);
    fin = fin.connect(creux);
  }
  const pan = ctx.createStereoPanner();
  if (a("pan")) piloter(pan.pan, sur("pan", CONV.pan), quand, duree);
  fin.connect(pan).connect(sortie);
  const envois = [];
  for (const [param, cible] of [
    ["reverb", vers.reverb],
    ["echo", vers.echo],
  ]) {
    if (!a(param)) continue;
    const envoi = ctx.createGain();
    piloter(envoi.gain, sur(param, CONV[param]), quand, duree);
    pan.connect(envoi).connect(cible);
    envois.push(envoi);
  }

  // vibrato : un oscillateur lent, un cycle par colonne, branché sur le désaccord de chaque source
  let vibrato = null;
  if (a("vibrato")) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 1 / pas;
    vibrato = ctx.createGain();
    piloter(vibrato.gain, sur("vibrato", (v) => v), quand, duree); // v cents : 100 = un demi-ton
    lfo.connect(vibrato);
    lfo.start(quand);
    lfo.stop(quand + duree + 0.02);
  }

  // une source par plage d'onde constante, cinq avec l'unison (pas sur le bruit : cinq copies du même bruit
  // font un filtre en peigne, pas un son plus large)
  const note = f("note");
  const unisson = f("unisson");
  const voix = { sources: [], vca, pan };
  for (const seg of lectures(piste, son)) {
    const t0 = quand + (seg.debut - son.debut) * pas;
    const d = (seg.fin - seg.debut) * pas;
    const porte = ctx.createGain();
    porte.gain.setValueAtTime(0, t0);
    porte.gain.linearRampToValueAtTime(1, t0 + 0.002);
    porte.gain.setValueAtTime(1, t0 + d - 0.002);
    porte.gain.linearRampToValueAtTime(0, t0 + d);
    porte.connect(vca);
    const decalages = a("unisson") && seg.onde !== "bru" ? [-1, -0.5, 0, 0.5, 1] : [0];
    for (const o of decalages) {
      const { src, sortie, decalage } = source(g, projet, seg, note, t0, d);
      if (decalages.length > 1) {
        // chaque voix : désaccordée de o × 50 cents à 100, placée en o dans la stéréo ; le niveau baisse avec
        // le nombre de voix (1/5 quand elles sont à l'unisson, 1/√5 quand elles se décalent)
        const n = decalages.length;
        const place = ctx.createStereoPanner();
        const niveau = ctx.createGain();
        piloter(src.detune, courbe(unisson, seg.debut, seg.fin, d, (v) => o * v * 0.5), t0, d);
        piloter(place.pan, courbe(unisson, seg.debut, seg.fin, d, (v) => (o * v) / 100), t0, d);
        piloter(niveau.gain, courbe(unisson, seg.debut, seg.fin, d, (v) => 1 / n + (1 / Math.sqrt(n) - 1 / n) * Math.min(1, v / 15)), t0, d);
        sortie.connect(niveau).connect(place).connect(porte);
      } else sortie.connect(porte);
      vibrato?.connect(src.detune);
      src.start(t0, decalage);
      src.stop(t0 + d + 0.01);
      voix.sources.push(src);
    }
  }
  const derniere = voix.sources[voix.sources.length - 1];
  g.voix.add(voix);
  derniere.onended = () => {
    g.voix.delete(voix);
    pan.disconnect();
    for (const e of envois) e.disconnect();
  };
}

/** Une source pour une plage d'onde : oscillateur, bruit ou sample. sortie : ce qu'on branche ensuite. */
function source(g, projet, seg, note, t0, d) {
  const ctx = g.ctx;
  if (seg.onde === "bru") {
    // bruit : la note règle sa couleur (vitesse de lecture) et un passe-haut qui la suit
    const src = ctx.createBufferSource();
    src.buffer = g.bruit;
    src.loop = true;
    const passeHaut = ctx.createBiquadFilter();
    passeHaut.type = "highpass";
    piloter(src.playbackRate, courbe(note, seg.debut, seg.fin, d, (m) => 2 ** ((m - 69) / 24)), t0, d);
    piloter(passeHaut.frequency, courbe(note, seg.debut, seg.fin, d, (m) => frequence(m) / 2), t0, d);
    src.connect(passeHaut);
    return { src, sortie: passeHaut };
  }
  if (!TYPES[seg.onde]) {
    // un sample : lu tel quel en C3, plus vite ou plus lentement sinon, à partir de sa colonne start (dans sa
    // propre grille : le tempo de sa zone, ou de la feuille à l'import) ; il s'arrête net au bout de la case
    const src = ctx.createBufferSource();
    const sample = projet.samples?.find((s) => s.nom === seg.onde);
    src.buffer = tampons.get(sample?.cle) ?? null;
    const grille = sample?.source ?? sample;
    piloter(src.playbackRate, courbe(note, seg.debut, seg.fin, d, (m) => 2 ** ((m - 48) / 12)), t0, d);
    const unite = ctx.createGain();
    unite.gain.value = UNITE_SAMPLE;
    src.connect(unite);
    return { src, sortie: unite, decalage: grille?.tempo ? (seg.depart - 1) * dureePas(grille) : 0 };
  }
  const src = ctx.createOscillator();
  src.type = TYPES[seg.onde];
  piloter(src.frequency, courbe(note, seg.debut, seg.fin, d, frequence), t0, d);
  return { src, sortie: src };
}

// ——— lecture en boucle ———

export class Lecteur {
  constructor(lireProjet) {
    this.lireProjet = lireProjet;
    /** @type {AudioContext | null} */
    this.ctx = null;
    this.g = null;
    this.joue = false;
    this.reperes = [];
  }

  assurer() {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: "interactive" });
      this.g = construireGraphe(this.ctx, this.lireProjet());
      reglerPistes(this.g, this.lireProjet());
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
    return this.g;
  }

  demarrer() {
    this.assurer();
    this.joue = true;
    this.colonne = 0;
    this.prochain = this.ctx.currentTime + 0.05;
    this.reperes = [];
    this.minuteur = setInterval(() => this.planifier(), 25);
    this.planifier();
  }

  arreter() {
    this.joue = false;
    clearInterval(this.minuteur);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const v of this.g.voix) {
      v.vca.gain.cancelScheduledValues(t);
      v.vca.gain.setTargetAtTime(0, t, 0.01);
      for (const s of v.sources) s.stop(t + 0.06);
    }
    arreterGroupes(this.g, t);
  }

  planifier() {
    const projet = this.lireProjet();
    const pas = dureePas(projet);
    while (this.prochain < this.ctx.currentTime + AVANCE) {
      const c = this.colonne % projet.pas;
      jouerColonne(this.g, projet, c, this.prochain);
      this.reperes.push({ t: this.prochain, c, pas });
      if (this.reperes.length > 64) this.reperes.shift();
      this.colonne = c + 1;
      this.prochain += pas;
    }
  }

  /** Colonne (fractionnaire) entendue maintenant, ou null à l'arrêt. brut : celle qui sort du graphe, sans le
   *  retard de la carte son (ce qu'enregistre l'export vidéo). */
  position(brut = false) {
    if (!this.joue || !this.ctx) return null;
    const now = this.ctx.currentTime - (brut ? 0 : this.ctx.outputLatency || 0);
    let r = null;
    for (const x of this.reperes) if (x.t <= now) r = x;
    return r ? r.c + Math.min(1, (now - r.t) / r.pas) : null;
  }

  regler() {
    if (this.g) reglerPistes(this.g, this.lireProjet());
  }
}
