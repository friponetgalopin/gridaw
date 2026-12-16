// @ts-check
// Synthèse et lecture. Un son = des sources (une par plage d'onde) → volume → filtre → passe-haut → distorsion
// → panoramique → bus de la piste → master, avec deux envois (réverb, écho). Chaque paramètre suit sa courbe,
// échantillonnée et passée à setValueCurveAtTime. Le même graphe sert à la lecture et à l'export (OfflineAudioContext).

import { evaluateur, segmentsOnde } from "./courbes.js";
import { frequence, sons } from "./modele.js";

const RESOLUTION = 400; // points de courbe par seconde
const AVANCE = 0.12; // secondes planifiées à l'avance
const TYPES = { sin: "sine", tri: "triangle", car: "square", sci: "sawtooth" };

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

  return { ctx, master, reverb, echo, bruit: bufferBruit(ctx), bus: new Map(), voix: new Set() };
}

const gainPiste = (piste, projet) => {
  const solo = projet.pistes.some((p) => p.solo);
  return piste.muet || (solo && !piste.solo) ? 0 : (piste.volume / 100) ** 2;
};

function bus(g, piste, projet) {
  let b = g.bus.get(piste.id);
  if (!b) {
    b = g.ctx.createGain();
    b.gain.value = gainPiste(piste, projet);
    b.connect(g.master);
    g.bus.set(piste.id, b);
  }
  return b;
}

/** Volume, couper, isoler : appliqué tout de suite, sans toucher aux cases. */
export function reglerPistes(g, projet) {
  for (const piste of projet.pistes) bus(g, piste, projet).gain.setTargetAtTime(gainPiste(piste, projet), 0, 0.02);
  g.echo.delayTime.setTargetAtTime(dureePas(projet) * 3, 0, 0.05);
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

export function jouerSon(g, projet, piste, son, quand, sortie = bus(g, piste, projet)) {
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
    piloter(filtre.frequency, sur("filtre", (v) => 40 * 2 ** ((v / 100) * 9)), quand, duree);
    piloter(filtre.Q, sur("resonance", (v) => 0.7 + (v / 100) * 18), quand, duree);
    fin = fin.connect(filtre);
  }
  if (a("passehaut")) {
    // passe-haut : 0 laisse tout passer (20 Hz), 100 ne garde que l'extrême aigu ; un charleston vers 70
    const passeHaut = ctx.createBiquadFilter();
    passeHaut.type = "highpass";
    piloter(passeHaut.frequency, sur("passehaut", (v) => 20 * 2 ** ((v / 100) * 10)), quand, duree);
    fin = fin.connect(passeHaut);
  }
  if (a("distorsion")) {
    const forme = ctx.createWaveShaper();
    const k = new Float32Array(1024).map((_, i) => Math.tanh(((i / 1023) * 2 - 1) * 8));
    forme.curve = k;
    const sec = ctx.createGain();
    const mouille = ctx.createGain();
    piloter(sec.gain, sur("distorsion", (v) => 1 - v / 140), quand, duree);
    piloter(mouille.gain, sur("distorsion", (v) => (v / 100) * 0.35), quand, duree);
    const somme = ctx.createGain();
    fin.connect(sec).connect(somme);
    fin.connect(forme).connect(mouille).connect(somme);
    fin = somme;
  }
  const pan = ctx.createStereoPanner();
  if (a("pan")) piloter(pan.pan, sur("pan", (v) => v / 100), quand, duree);
  fin.connect(pan).connect(sortie);
  const envois = [];
  for (const [param, cible, k] of [
    ["reverb", g.reverb, 0.9],
    ["echo", g.echo, 0.8],
  ]) {
    if (!a(param)) continue;
    const envoi = ctx.createGain();
    piloter(envoi.gain, sur(param, (v) => (v / 100) * k), quand, duree);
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
    } else {
      src = ctx.createOscillator();
      src.type = TYPES[seg.onde] ?? "triangle";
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
  }

  planifier() {
    const projet = this.lireProjet();
    const pas = dureePas(projet);
    while (this.prochain < this.ctx.currentTime + AVANCE) {
      const c = this.colonne % projet.pas;
      for (const piste of projet.pistes) {
        for (const son of sons(piste)) if (son.debut === c) jouerSon(this.g, projet, piste, son, this.prochain);
      }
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
    jouerSon(g, projet, piste, son, g.ctx.currentTime + 0.03, sortie);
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
  for (let b = 0; b < tours; b++) {
    for (const piste of projet.pistes) {
      for (const son of sons(piste)) jouerSon(g, projet, piste, son, b * boucle + son.debut * pas);
    }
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
