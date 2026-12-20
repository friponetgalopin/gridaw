"""Les effets, rendus hors ligne dans un vrai navigateur (OfflineAudioContext), mesurés sur une saw de 4 colonnes."""

from playwright.sync_api import sync_playwright

from app.tasks import _browser, _server

MESURE = """async (cas) => {
    const m = await import("/static/js/tableur/modele.js");
    const a = await import("/static/js/tableur/audio.js");
    const s = await import("/static/js/tableur/partage.js");
    const rendre = async (params) => {
      const q = m.nouveauProjet();
      const k = q.pistes[0];
      k.lignes.onde.cases.splice(0, 4, { l: 4, p: [{ v: "sci", w: 1 }] });
      for (const [param, v] of Object.entries(params)) {
        m.ajouterParam(q, k, param);
        k.lignes[param].cases.splice(0, 4, { l: 4, p: [{ v, w: 1 }] });
      }
      s.valider(JSON.parse(JSON.stringify(q))); // le lien accepte la ligne
      const pas = a.dureePas(q);
      const ctx = new OfflineAudioContext(2, Math.ceil(4 * pas * 44100), 44100);
      const g = a.construireGraphe(ctx, q);
      a.reglerPistes(g, q);
      a.jouerColonne(g, q, 0, 0);
      const buf = await ctx.startRendering();
      const L = buf.getChannelData(0), R = buf.getChannelData(1);
      const rms = (d) => Math.sqrt(d.reduce((x, y) => x + y * y, 0) / d.length);
      const quart = L.length / 4;
      gauche[JSON.stringify(params)] = L;
      // le niveau, l'écart gauche-droite, le début et la fin du premier temps
      return [rms(L), rms(L.map((x, i) => x - R[i])), rms(L.slice(500, quart / 4)), rms(L.slice(quart * 3, quart * 4))];
    };
    const gauche = {};
    const out = {};
    for (const [nom, params] of Object.entries(cas)) out[nom] = await rendre(params);
    // écart entre le son bitcrushé et le son sec, rapporté au son sec
    const sec = gauche["{}"], broye = gauche['{"crush":100}'];
    const ecart = broye.reduce((x, y, i) => x + (y - sec[i]) ** 2, 0);
    out.ecartCrush = Math.sqrt(ecart / sec.reduce((x, y) => x + y * y, 0));
    out.groupe = m.EFFETS_GROUPE;
    return out;
}"""


def test_effets():
    with _server() as url, sync_playwright() as p:
        navigateur = _browser(p)
        page = navigateur.new_page()
        page.goto(url + "/healthz")
        r = page.evaluate(
            MESURE,
            {
                "sec": {},
                "dist": {"distorsion": 100},
                "unison": {"unisson": 60},
                "pompe": {"pompe": 100},
                "crush": {"crush": 100},
                "vibrato": {"vibrato": 100},
            },
        )
        navigateur.close()
    # distorsion à fond : bien plus fort que le son sec (×2,9 avant le 2026-12-20, ×3,4 de plus maintenant)
    assert r["dist"][0] > 8 * r["sec"][0]
    # unison : la stéréo s'ouvre ; un son sec est identique à gauche et à droite
    assert r["sec"][1] < 1e-6 and r["unison"][1] > 0.3 * r["unison"][0]
    # sidechain : quasi muet au début du temps, plein à la fin
    assert r["pompe"][2] < 0.2 * r["pompe"][3]
    # bitcrush à fond : le son est déformé de plus de moitié (environ 0,1 avant le 2026-12-20)
    assert r["ecartCrush"] > 0.5
    # bitcrush et vibrato sonnent (rien de cassé dans le graphe)
    assert r["crush"][0] > 0.5 * r["sec"][0] and r["vibrato"][0] > 0.5 * r["sec"][0]
    # unison et vibrato touchent chaque voix : pas sur un groupe ; sidechain et bitcrush oui
    assert "unisson" not in r["groupe"] and "vibrato" not in r["groupe"]
    assert "pompe" in r["groupe"] and "crush" in r["groupe"]
