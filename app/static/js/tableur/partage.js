// @ts-check
// Le projet vit dans l'adresse (#…, compressé) et dans le localStorage : pas de compte, pas de serveur. Une adresse
// partagée vient d'ailleurs : tout ce qui en sort est revalidé ici avant d'entrer dans la feuille.

import { EFFETS_GROUPE, MAX_COLONNES, MAX_PARTIES, ONDES, OBLIGATOIRES, ORDRE, PALETTE, PARAMS, borner } from "./modele.js";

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

function valeur(param, v) {
  if (v === null) return null;
  const def = PARAMS[param];
  if (def.genre === "note") return entier(v, def.min, def.max);
  if (def.genre === "onde") return ONDES.some((o) => o.id === v) ? v : echec(`onde ${v}`);
  return typeof v === "number" && Number.isFinite(v) ? borner(Math.round(v), def.min, def.max) : echec(`nombre ${v}`);
}

function ligne(param, brut, pas) {
  if (!brut || !Array.isArray(brut.cases)) echec("ligne");
  const cases = brut.cases.map((k) => {
    const l = entier(k?.l, 1, pas);
    if (!Array.isArray(k.p) || !k.p.length || k.p.length > MAX_PARTIES) echec("parties");
    const p = k.p.map((x) => {
      const w = typeof x?.w === "number" && x.w > 0 && Number.isFinite(x.w) ? x.w : echec("poids");
      return { v: valeur(param, x.v ?? null), w };
    });
    return { l, p };
  });
  if (cases.reduce((s, k) => s + k.l, 0) !== pas) echec("longueur de ligne");
  return { mode: brut.mode === "escalier" ? "escalier" : "glisse", cases };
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

/** Reconstruit un projet propre à partir d'un objet venu de l'extérieur ; lève une erreur s'il est incohérent. */
export function valider(brut) {
  if (!brut || typeof brut !== "object" || !Array.isArray(brut.pistes)) echec("racine");
  const pas = entier(brut.pas, 1, MAX_COLONNES);
  const temps = brut.temps === 3 ? 3 : 4; // absent des liens d'avant le ternaire
  const tempo = entier(brut.tempo, 40, 240);
  if (brut.pistes.length > 32) echec("trop de pistes");
  const source = brut.v === 2 ? brut.pistes : remonterGroupes(brut.pistes);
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
    for (const x of params) lignes[x] = ligne(x, p.lignes?.[x], pas);
    const verrous = (Array.isArray(p.verrous) ? p.verrous : []).map((v) => {
      const debut = entier(v?.debut, 0, pas - 1);
      const fin = entier(v.fin, debut + 1, pas);
      const vp = (Array.isArray(v.params) ? v.params : []).filter((x) => x !== "note" && params.includes(x));
      return vp.length ? { params: vp, debut, fin } : echec("verrou");
    });
    const piste = {
      id: `p${i + 1}`,
      nom: typeof p.nom === "string" && p.nom.trim() ? p.nom.trim().slice(0, 24) : `Piste ${i + 1}`,
      couleur: entier(p.couleur, 0, PALETTE - 1),
      volume: entier(p.volume, 0, 100),
      muet: p.muet === true,
      solo: p.solo === true,
      ouverte: p.ouverte !== false,
      params,
      lignes,
      verrous,
    };
    return groupe ? { ...piste, membres: p.membres } : piste;
  });
  const n = pistes.filter((p) => !("membres" in p)).length;
  if (n < 1 || n > 16 || pistes.length - n > 16) echec("nombre de pistes ou de groupes");
  return { v: 2, tempo, pas, temps, pistes };
}
