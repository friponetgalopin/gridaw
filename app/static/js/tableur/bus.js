// @ts-check
// Le circuit d'un groupe : ses pistes (et ses groupes) y arrivent mélangées, passent par ses effets (filtre,
// passe-haut, distorsion, bitcrush, sidechain, panoramique, envois réverb et écho), puis vont au circuit de son propre groupe, ou au
// master. Les nœuds durent toute la session ; leurs réglages suivent les courbes du groupe, planifiées tour de
// boucle après tour de boucle.

import { evaluateur } from "./courbes.js";
import { PARAMS } from "./modele.js";

/** Valeur d'un paramètre (0-100, -100-100 pour le pan) → réglage du nœud Web Audio. Partagé avec les sons. */
export const CONV = {
  filtre: (v) => 40 * 2 ** ((v / 100) * 9),
  resonance: (v) => 0.7 + (v / 100) * 18,
  passehaut: (v) => 20 * 2 ** ((v / 100) * 10), // 0 laisse tout passer (20 Hz), 100 ne garde que l'extrême aigu
  sec: (v) => 1 - v / 120,
  mouille: (v) => (v / 100) * 0.6,
  crushSec: (v) => 1 - v / 100,
  crushMouille: (v) => v / 100,
  pan: (v) => v / 100,
  reverb: (v) => (v / 100) * 0.9,
  echo: (v) => (v / 100) * 0.8,
};
const POINTS = 200; // points de courbe par seconde : assez pour le creux du sidechain à chaque temps

// attaque 3,5 fois plus fort qu'avant le 2026-12-20 (×8 → ×28) : la saturation arrive plus tôt et plus dure
export const courbeDistorsion = () => new Float32Array(1024).map((_, i) => Math.tanh(((i / 1023) * 2 - 1) * 28));
// 64 paliers sur ±0,5 (le niveau d'un son) : le signal se pose en escalier, comme sur une vieille machine 6 bits
export const courbeCrush = () => new Float32Array(4096).map((_, i) => Math.round(((i / 4095) * 2 - 1) * 64) / 64);
/** Sidechain : à chaque temps le gain plonge de v % puis remonte sur 70 % du temps. x = colonne dans la boucle. */
export function pompe(v, x, temps) {
  if (!v) return 1;
  const phase = (x % temps) / temps;
  return 1 - (v / 100) * Math.max(0, 1 - phase / 0.7) ** 2;
}

/** dry + effet, dosés par deux gains : distorsion et bitcrush. Renvoie le nœud de sortie et ses deux gains. */
export function parallele(ctx, entree, effet) {
  const sec = ctx.createGain();
  const mouille = ctx.createGain();
  const somme = ctx.createGain();
  entree.connect(sec).connect(somme);
  entree.connect(effet).connect(mouille).connect(somme);
  return { somme, sec, mouille };
}

/** Les nœuds du groupe, créés une fois. reglages : [paramètre du groupe, AudioParam, conversion]. */
export function chaine(g, groupe) {
  let c = g.groupes.get(groupe.id);
  if (c) return c;
  const ctx = g.ctx;
  const entree = ctx.createGain();
  const filtre = ctx.createBiquadFilter();
  const passeHaut = ctx.createBiquadFilter();
  passeHaut.type = "highpass";
  const forme = ctx.createWaveShaper();
  forme.curve = courbeDistorsion();
  const broie = ctx.createWaveShaper();
  broie.curve = courbeCrush();
  const pan = ctx.createStereoPanner();
  entree.connect(filtre).connect(passeHaut);
  const dist = parallele(ctx, passeHaut, forme);
  const crush = parallele(ctx, dist.somme, broie);
  const pompeGain = ctx.createGain();
  const sortie = ctx.createGain(); // branchée par audio.js sur le groupe parent ou le master
  crush.somme.connect(pompeGain).connect(pan).connect(sortie);
  const reverb = ctx.createGain();
  const echo = ctx.createGain();
  pan.connect(reverb).connect(g.reverb);
  pan.connect(echo).connect(g.echo);
  c = {
    entree,
    sortie,
    reglages: [
      ["filtre", filtre.frequency, CONV.filtre],
      ["resonance", filtre.Q, CONV.resonance],
      ["passehaut", passeHaut.frequency, CONV.passehaut],
      ["distorsion", dist.sec.gain, CONV.sec],
      ["distorsion", dist.mouille.gain, CONV.mouille],
      ["crush", crush.sec.gain, CONV.crushSec],
      ["crush", crush.mouille.gain, CONV.crushMouille],
      ["pompe", pompeGain.gain, (v, x) => pompe(v, x, g.temps)],
      ["pan", pan.pan, CONV.pan],
      ["reverb", reverb.gain, CONV.reverb],
      ["echo", echo.gain, CONV.echo],
    ],
  };
  for (const [param, audio, conv] of c.reglages) audio.value = conv(PARAMS[param].defaut);
  g.groupes.set(groupe.id, c);
  return c;
}

/** Planifie un tour de boucle des effets du groupe, à partir de quand (secondes), sur colonnes × pas secondes. */
export function automatiser(g, groupe, quand, colonnes, pas) {
  const duree = colonnes * pas;
  const n = Math.max(2, Math.ceil(duree * POINTS));
  const son = { debut: 0, fin: colonnes };
  for (const [param, audio, conv] of chaine(g, groupe).reglages) {
    if (!groupe.params.includes(param)) {
      audio.setValueAtTime(conv(PARAMS[param].defaut), quand);
      continue;
    }
    const f = evaluateur(groupe, param, son);
    audio.setValueAtTime(conv(f(0), 0), quand);
    for (let i = 1; i <= n; i++) {
      const x = (colonnes * i) / n;
      audio.linearRampToValueAtTime(conv(f(x), x), quand + (duree * i) / n);
    }
  }
}

/** À l'arrêt : oublie les tours planifiés, revient au neutre. */
export function arreterGroupes(g, t) {
  for (const c of g.groupes.values()) {
    for (const [param, audio, conv] of c.reglages) {
      audio.cancelScheduledValues(t);
      audio.setValueAtTime(conv(PARAMS[param].defaut), t);
    }
  }
}
