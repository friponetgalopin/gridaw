// @ts-check
// Les sons gardés dans ce navigateur : une base IndexedDB « gridaw », un enregistrement { type, octets } par clé de
// sample. Un sample calculé y est gardé en WAV (figé : il ne se recalcule plus), un son importé tel quel. Si la
// base est refusée (navigation privée…), tout marche quand même, mais les sons ne survivent pas au rechargement.

/** @type {Promise<IDBDatabase> | null} */
let base = null;

function requete(mode, faire) {
  base ??= new Promise((ok, ko) => {
    const r = indexedDB.open("gridaw", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("sons");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
  return base.then(
    (db) =>
      new Promise((ok, ko) => {
        const r = faire(db.transaction("sons", mode).objectStore("sons"));
        r.onsuccess = () => ok(r.result);
        r.onerror = () => ko(r.error);
      }),
  );
}

/** @returns {Promise<{ type: string, octets: ArrayBuffer } | undefined>} */
export const lire = (cle) => requete("readonly", (s) => s.get(cle)).catch(() => undefined);
export const garder = (cle, type, octets) => requete("readwrite", (s) => s.put({ type, octets }, cle)).catch(() => undefined);

/** Un AudioBuffer en fichier WAV 16 bits. */
export function wav(buf) {
  const canaux = buf.numberOfChannels;
  const n = buf.length;
  const vue = new DataView(new ArrayBuffer(44 + n * canaux * 2));
  const texte = (i, s) => [...s].forEach((c, k) => vue.setUint8(i + k, c.charCodeAt(0)));
  texte(0, "RIFF");
  vue.setUint32(4, 36 + n * canaux * 2, true);
  texte(8, "WAVEfmt ");
  vue.setUint32(16, 16, true);
  vue.setUint16(20, 1, true); // PCM
  vue.setUint16(22, canaux, true);
  vue.setUint32(24, buf.sampleRate, true);
  vue.setUint32(28, buf.sampleRate * canaux * 2, true);
  vue.setUint16(32, canaux * 2, true);
  vue.setUint16(34, 16, true);
  texte(36, "data");
  vue.setUint32(40, n * canaux * 2, true);
  const donnees = Array.from({ length: canaux }, (_, c) => buf.getChannelData(c));
  for (let i = 0, o = 44; i < n; i++) {
    for (let c = 0; c < canaux; c++, o += 2) vue.setInt16(o, Math.max(-1, Math.min(1, donnees[c][i])) * 0x7fff, true);
  }
  return vue.buffer;
}
