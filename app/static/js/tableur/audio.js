// @ts-check
// Synthèse et lecture. Un son = des sources (une par plage d'onde) → volume → filtre → passe-haut → distorsion
// → panoramique → bus de la piste → circuit de son groupe (bus.js) ou master, avec deux envois (réverb, écho).
// Chaque paramètre suit sa courbe, échantillonnée et passée à setValueCurveAtTime. Le même graphe sert à la
// lecture et à l'export (OfflineAudioContext).

import { CONV, arreterGroupes, automatiser, chaine, courbeDistorsion } from "./bus.js";
import { evaluateur, segmentsOnde } from "./courbes.js";
import { estGroupe, frequence, sons } from "./modele.js";
import { audible, groupeDe } from "./groupes.js";

/** Branche un nœud sur le circuit du groupe de la piste, ou sur le master ; rebranche s'il a changé. */
function brancher(g, projet, piste, noeud) {
  const groupe = groupeDe(projet, piste);
  const vers = groupe ? chaine(g, groupe).entree : g.master;
  if (noeud.vers === vers) return;
  noeud.disconnect();
  noeud.connect(vers);
  noeud.vers = vers;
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

  return { ctx, master, reverb, echo, bruit: bufferBruit(ctx), bus: new Map(), envois: new Map(), groupes: new Map(), voix: new Set() };
}

const gainPiste = (piste, projet) => (audible(projet, piste) ? (piste.volume / 100) ** 2 : 0);

/** Le bus d'une piste, branché sur le circuit de son groupe ou sur le master (rebranché s'il change). */
function bus(g, piste, projet) {
  let b = g.bus.get(piste.id);
  if (!b) {
    b = g.ctx.createGain();
    b.gain.value = gainPiste(piste, projet);
    g.bus.set(piste.id, b);
  }
  brancher(g, projet, piste, b);
  return b;
}

/** Les envois d'une piste vers la réverb et l'écho, au niveau de son bus : coupée, elle n'a plus d'écho non plus. */
function envoisPiste(g, piste, projet) {
  let e = g.envois.get(piste.id);
  if (!e) {
    e = { reverb: g.ctx.createGain(), echo: g.ctx.createGain() };
    e.reverb.connect(g.reverb);
    e.echo.connect(g.echo);
    for (const n of [e.reverb, e.echo]) n.gain.value = gainPiste(piste, projet);
    g.envois.set(piste.id, e);
  }
  return e;
}

/** Volume, couper, isoler, groupes : appliqué tout de suite, sans toucher aux cases. */
export function reglerPistes(g, projet) {
  for (const piste of projet.pistes) {
    if (estGroupe(piste)) brancher(g, projet, piste, chaine(g, piste).sortie);
    const noeud = estGroupe(piste) ? chaine(g, piste).entree : bus(g, piste, projet);
    noeud.gain.setTargetAtTime(gainPiste(piste, projet), 0, 0.02);
    for (const n of Object.values(g.envois.get(piste.id) ?? {})) n.gain.setTargetAtTime(gainPiste(piste, projet), 0, 0.02);
  }
  g.echo.delayTime.setTargetAtTime(dureePas(projet) * 3, 0, 0.05);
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
    sur("volume", (v, t) => (v / 100) ** 2 * 0.38 * Math.min(1, t / 0.003, (duree - t) / 0.006)),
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
  if (a("distorsion")) {
    const forme = ctx.createWaveShaper();
    forme.curve = courbeDistorsion();
    const sec = ctx.createGain();
    const mouille = ctx.createGain();
    piloter(sec.gain, sur("distorsion", CONV.sec), quand, duree);
    piloter(mouille.gain, sur("distorsion", CONV.mouille), quand, duree);
    const somme = ctx.createGain();
    fin.connect(sec).connect(somme);
    fin.connect(forme).connect(mouille).connect(somme);
    fin = somme;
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

  // une source par plage d'onde constante
  const note = f("note");
  const voix = { sources: [], vca, pan };
  for (const seg of segmentsOnde(piste, son)) {
    const t0 = quand + (seg.debut - son.debut) * pas;
    const d = (seg.fin - seg.debut) * pas;
    const porte = ctx.createGain();
    porte.gain.setValueAtTime(0, t0);
    porte.gain.linearRampToValueAtTime(1, t0 + 0.002);
    porte.gain.setValueAtTime(1, t0 + d - 0.002);
    porte.gain.linearRampToValueAtTime(0, t0 + d);
    porte.connect(vca);
    let src;
    if (seg.onde === "bru") {
      // bruit : la note règle sa couleur (vitesse de lecture) et un passe-haut qui la suit
      src = ctx.createBufferSource();
      src.buffer = g.bruit;
      src.loop = true;
      const passeHaut = ctx.createBiquadFilter();
      passeHaut.type = "highpass";
      piloter(src.playbackRate, courbe(note, seg.debut, seg.fin, d, (m) => 2 ** ((m - 69) / 24)), t0, d);
      piloter(passeHaut.frequency, courbe(note, seg.debut, seg.fin, d, (m) => frequence(m) / 2), t0, d);
      src.connect(passeHaut).connect(porte);
    } else if (!TYPES[seg.onde]) {
      // un sample : lu tel quel en C3, plus vite ou plus lentement sinon ; il s'arrête net au bout de la case
      src = ctx.createBufferSource();
      src.buffer = tampons.get(projet.samples?.find((s) => s.nom === seg.onde)?.cle) ?? null;
      piloter(src.playbackRate, courbe(note, seg.debut, seg.fin, d, (m) => 2 ** ((m - 48) / 12)), t0, d);
      src.connect(porte);
    } else {
      src = ctx.createOscillator();
      src.type = TYPES[seg.onde];
      piloter(src.frequency, courbe(note, seg.debut, seg.fin, d, frequence), t0, d);
      src.connect(porte);
    }
    src.start(t0);
    src.stop(t0 + d + 0.01);
    voix.sources.push(src);
  }
  const derniere = voix.sources[voix.sources.length - 1];
  g.voix.add(voix);
  derniere.onended = () => {
    g.voix.delete(voix);
    pan.disconnect();
    for (const e of envois) e.disconnect();
  };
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

  /** Colonne (fractionnaire) entendue maintenant, ou null à l'arrêt. */
  position() {
    if (!this.joue || !this.ctx) return null;
    const now = this.ctx.currentTime - (this.ctx.outputLatency || 0);
    let r = null;
    for (const x of this.reperes) if (x.t <= now) r = x;
    return r ? r.c + Math.min(1, (now - r.t) / r.pas) : null;
  }

  /** Écoute un son seul, même si la piste est coupée. */
  ecouter(piste, son) {
    const g = this.assurer();
    const projet = this.lireProjet();
    const sortie = g.ctx.createGain();
    sortie.gain.value = (piste.volume / 100) ** 2;
    sortie.connect(g.master);
    jouerSon(g, projet, piste, son, g.ctx.currentTime + 0.03, sortie, { reverb: g.reverb, echo: g.echo });
  }

  regler() {
    if (this.g) reglerPistes(this.g, this.lireProjet());
  }
}

// ——— export ———

/** Rend deux tours de boucle et la queue de réverb dans un fichier WAV 16 bits stéréo. */
export async function exporter(projet, tours = 2) {
  const pas = dureePas(projet);
  const boucle = pas * projet.pas;
  const taux = 44100;
  const ctx = new OfflineAudioContext(2, Math.ceil((boucle * tours + 2.5) * taux), taux);
  const g = construireGraphe(ctx, projet);
  reglerPistes(g, projet);
  for (let b = 0; b < tours; b++) {
    for (let c = 0; c < projet.pas; c++) jouerColonne(g, projet, c, b * boucle + c * pas);
  }
  const rendu = await ctx.startRendering();
  return { blob: wav(rendu), secondes: rendu.duration };
}

function wav(buf) {
  const n = buf.length;
  const vue = new DataView(new ArrayBuffer(44 + n * 4));
  const ecrire = (o, s) => [...s].forEach((ch, i) => vue.setUint8(o + i, ch.charCodeAt(0)));
  ecrire(0, "RIFF");
  vue.setUint32(4, 36 + n * 4, true);
  ecrire(8, "WAVEfmt ");
  vue.setUint32(16, 16, true);
  vue.setUint16(20, 1, true);
  vue.setUint16(22, 2, true);
  vue.setUint32(24, buf.sampleRate, true);
  vue.setUint32(28, buf.sampleRate * 4, true);
  vue.setUint16(32, 4, true);
  vue.setUint16(34, 16, true);
  ecrire(36, "data");
  vue.setUint32(40, n * 4, true);
  const g = buf.getChannelData(0);
  const d = buf.getChannelData(1);
  for (let i = 0; i < n; i++) {
    vue.setInt16(44 + i * 4, Math.max(-1, Math.min(1, g[i])) * 0x7fff, true);
    vue.setInt16(46 + i * 4, Math.max(-1, Math.min(1, d[i])) * 0x7fff, true);
  }
  return new Blob([vue], { type: "audio/wav" });
}
