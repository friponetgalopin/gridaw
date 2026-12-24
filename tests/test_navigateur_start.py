"""La ligne start : où lire un sample, en colonnes du sample, décimales permises."""

from playwright.sync_api import sync_playwright

from app.tasks import _browser, _server

SCRIPT = """async () => {
    const m = await import("/static/js/tableur/modele.js");
    const a = await import("/static/js/tableur/audio.js");
    const c = await import("/static/js/tableur/courbes.js");
    const s = await import("/static/js/tableur/partage.js");
    // un son importé d'une colonne : un sinus plein, puis plus rien
    const q = m.nouveauProjet();
    const pas = a.dureePas(q);
    const buf = new AudioBuffer({ numberOfChannels: 1, length: Math.round(pas * 44100), sampleRate: 44100 });
    buf.getChannelData(0).forEach((_, i, d) => (d[i] = 0.5 * Math.sin(i / 10)));
    q.samples.push({ nom: "S1", cle: "test", fichier: "bip.wav", tempo: q.tempo, temps: q.temps });
    a.tampons.set("test", buf);
    const k = q.pistes[0];
    k.lignes.onde.cases.splice(0, 4, { l: 4, p: [{ v: "S1", w: 1 }] });
    m.ajouterParam(q, k, "start");
    const son = m.sons(k)[0];
    const poser = (cases) => {
      const reste = q.pas - cases.reduce((x, y) => x + y.l, 0);
      k.lignes.start = { cases: [...cases, ...m.ligneVide(reste).cases] };
    };
    // une partie en colonne 3 : un saut au milieu du son
    poser([{ l: 2, p: [{ v: null, w: 1 }] }, { l: 1, p: [{ v: 1.5, w: 1 }] }]);
    const sauts = c.lectures(k, son).map((l) => [l.debut, l.fin, l.depart]);
    const rendre = async () => {
      const ctx = new OfflineAudioContext(2, Math.ceil(4 * pas * 44100), 44100);
      const g = a.construireGraphe(ctx, q);
      a.reglerPistes(g, q);
      a.jouerColonne(g, q, 0, 0);
      const d = (await ctx.startRendering()).getChannelData(0).slice(0, Math.round(pas * 44100 * 0.9));
      return Math.sqrt(d.reduce((x, y) => x + y * y, 0) / d.length);
    };
    poser([{ l: 1, p: [{ v: 1, w: 1 }] }]);
    const depuis1 = await rendre();
    poser([{ l: 1, p: [{ v: 2, w: 1 }] }]); // après la fin du sample : la première colonne se tait
    const depuis2 = await rendre();
    poser([{ l: 1, p: [{ v: 1.25, w: 1 }] }]);
    const relu = s.valider(JSON.parse(JSON.stringify(q))).pistes[0].lignes.start.cases[0].p[0].v;
    return { sauts, depuis1, depuis2, relu, lu: m.lireValeur("start", "2,75").v, texte: m.texteValeur("start", 2.75) };
}"""


def test_start():
    with _server() as url, sync_playwright() as p:
        navigateur = _browser(p)
        page = navigateur.new_page()
        page.goto(url + "/healthz")
        r = page.evaluate(SCRIPT)
        navigateur.close()
    # sans valeur au début : lu depuis 1 ; la partie de la colonne 3 saute à 1,5
    assert r["sauts"] == [[0, 2, 1], [2, 4, 1.5]]
    # start 1 : le sinus sonne ; start 2 : on lit après sa fin, la première colonne se tait
    assert r["depuis1"] > 0.01 and r["depuis2"] < r["depuis1"] / 50
    # les décimales passent la saisie, le lien et l'affichage
    assert r["relu"] == 1.25 and r["lu"] == 2.75 and r["texte"] == "2,75"


def test_tempo_lent_a_virgule():
    with _server() as url, sync_playwright() as p:
        navigateur = _browser(p)
        page = navigateur.new_page()
        page.goto(url + "/")
        page.keyboard.press("Escape")
        page.fill("#tempo", "19")
        page.keyboard.press("Enter")
        assert "Le tempo va de 20 à 240" in page.text_content("#message")
        page.wait_for_timeout(100)  # la feuille remet l'ancien tempo dans le champ, juste après le message
        page.fill("#tempo", "33,333")  # la virgule comme le point
        page.keyboard.press("Enter")
        assert page.text_content("#message").startswith("Tempo : 33,33.")
        page.click("#tempo")
        page.keyboard.press("ArrowUp")
        assert page.input_value("#tempo") == "34,33"
        page.keyboard.press("ArrowDown")
        page.fill("#tempo", "33.33")
        page.keyboard.press("Enter")
        # le lien garde le tempo à décimales
        page.wait_for_timeout(300)
        page.reload()
        page.wait_for_timeout(300)
        assert page.input_value("#tempo") == "33,33"
        assert page.evaluate(
            """async () => {
                const s = await import("/static/js/tableur/partage.js");
                const m = await import("/static/js/tableur/modele.js");
                const q = m.nouveauProjet();
                const t = (x) => { try { return s.valider({ ...q, tempo: x }).tempo; } catch { return null; } };
                return [t(20), t(27.456), t(19.99), t(241), t("30")];
            }"""
        ) == [20, 27.46, None, None, None]
        navigateur.close()
