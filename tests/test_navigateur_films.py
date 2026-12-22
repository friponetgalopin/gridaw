"""Importer une vidéo : son son devient un sample, son image passe dans la fenêtre vidéo au rythme du sample."""

import json

from playwright.sync_api import sync_playwright

from app.tasks import _browser, _server

# une vidéo WEBM de 1,5 s faite dans le navigateur : rouge pendant 0,75 s, puis verte, sur un son continu
FILMER = """async () => {
    const c = Object.assign(document.createElement("canvas"), { width: 320, height: 180 });
    const g = c.getContext("2d");
    const ac = new AudioContext();
    const o = ac.createOscillator();
    const d = ac.createMediaStreamDestination();
    o.connect(d);
    o.start();
    const flux = new MediaStream([...c.captureStream(30).getTracks(), ...d.stream.getTracks()]);
    const rec = new MediaRecorder(flux, { mimeType: "video/webm" });
    const morceaux = [];
    rec.ondataavailable = (e) => morceaux.push(e.data);
    const t0 = performance.now();
    const peindre = () => {
        g.fillStyle = performance.now() - t0 < 750 ? "#ff0000" : "#00ff00";
        g.fillRect(0, 0, 320, 180);
        if (rec.state === "recording") requestAnimationFrame(peindre);
    };
    rec.start();
    peindre();
    await new Promise((r) => setTimeout(r, 1500));
    rec.stop();
    await new Promise((r) => (rec.onstop = r));
    const octets = new Uint8Array(await new Blob(morceaux).arrayBuffer());
    return Array.from(octets);
}"""

# la couleur qui domine dans l'image de la fenêtre vidéo
COULEUR = """() => {
    const c = document.getElementById("video-image");
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let rouge = 0, vert = 0;
    for (let i = 0; i < d.length; i += 16) {
        if (d[i] > 200 && d[i + 1] < 60 && d[i + 2] < 60) rouge++;
        if (d[i + 1] > 200 && d[i] < 60 && d[i + 2] < 60) vert++;
    }
    return rouge > 1000 ? "rouge" : vert > 1000 ? "vert" : "";
}"""


# chaque coin de l'image est rouge : la fenêtre couvre tout, sans cadre, sans marge, sans arrondi
PLEIN = """() => {
    const c = document.getElementById("video-image");
    const g = c.getContext("2d");
    return [[1, 1], [c.width - 2, 1], [1, c.height - 2], [c.width - 2, c.height - 2]].every(([x, y]) => {
        const [r, v, b] = g.getImageData(x, y, 1, 1).data;
        return r > 200 && v < 60 && b < 60;
    });
}"""


def _voir(page, couleur):
    page.wait_for_function(f"() => ({COULEUR})() === '{couleur}'", timeout=4000)


def test_video_importee(tmp_path):
    with _server() as url, sync_playwright() as p:
        navigateur = _browser(p)
        page = navigateur.new_page(accept_downloads=True)
        page.goto(url + "/")
        page.keyboard.press("Escape")
        film = bytes(page.evaluate(FILMER))
        page.set_input_files("#fichier-son", files=[{"name": "clip.webm", "mimeType": "video/webm", "buffer": film}])
        page.wait_for_function("() => document.getElementById('message').textContent.includes('importé')", timeout=8000)
        assert page.text_content("#message").startswith("S1 importé : clip.webm")
        assert page.evaluate(
            """async () => {
                const { films } = await import("/static/js/tableur/films.js");
                return [...films.values()].map((f) => [f.fps, f.largeur, f.hauteur, f.images.length > 10]);
            }"""
        ) == [[24, 320, 180, True]]

        # note = vitesse (do 4 : deux fois plus vite), start = où commencer (colonnes du sample)
        assert page.evaluate(
            """async () => {
                const { instant } = await import("/static/js/tableur/samples.js");
                const { dureePas } = await import("/static/js/tableur/audio.js");
                const { app } = await import("/static/js/tableur/main.js");
                const s = app.projet.samples[0];
                const pas = dureePas(app.projet);
                const ecart = (x, y) => Math.abs(x - y) < 1e-9;
                return ecart(instant(app.projet, s, { debut: 2, depart: 1 }, () => 60, 6), 8 * pas)
                    && ecart(instant(app.projet, s, { debut: 0, depart: 3 }, () => 48, 1), 3 * pas);
            }"""
        )

        # la fenêtre suit le sample : rouge au début, puis verte
        page.click("#video-ouvrir")
        _voir(page, "rouge")
        _voir(page, "vert")
        _voir(page, "")  # colonnes 13 à 16 : la piste ne joue plus, sa fenêtre est refermée
        page.click("#video-fermer")
        page.wait_for_timeout(100)  # l'événement close rend la main à la feuille un peu après

        # le .gdw emporte les images ; un navigateur vierge les retrouve
        with page.expect_download() as tele:
            page.keyboard.press("Control+s")
        chemin = tmp_path / "clip.gdw"
        tele.value.save_as(chemin)
        gdw = json.loads(chemin.read_text())
        assert [len(f["images"]) > 10 for f in gdw["films"].values()] == [True]
        autre = navigateur.new_context().new_page()
        autre.goto(url + "/")
        autre.keyboard.press("Escape")
        # réglages pour qu'une vidéo prenne toute l'image ; une valeur hors bornes est ramenée dedans
        autre.evaluate(
            """() => localStorage.setItem("gridaw:video", JSON.stringify({ cadrage: "remplir", taille: 100,
                marge: 0, arrondi: -5, ecart: 0, saut: 0, cadre: false }))"""
        )
        autre.set_input_files("#fichier-gdw", str(chemin))
        autre.wait_for_timeout(500)
        assert autre.text_content("#message").startswith("clip.gdw ouvert.")
        autre.click("#video-ouvrir")
        _voir(autre, "rouge")
        assert autre.input_value("#video-arrondi") == "0"
        assert autre.evaluate(PLEIN), "la vidéo couvre toute l'image"
        navigateur.close()


def test_exporter_video(tmp_path):
    with _server() as url, sync_playwright() as p:
        navigateur = _browser(p)
        page = navigateur.new_page(accept_downloads=True)
        page.goto(url + "/")
        page.keyboard.press("Escape")
        # fenêtre fermée pendant un silence de plus de « pause » colonnes, rouverte à la note suivante
        assert page.evaluate(
            """async () => {
                const { plages } = await import("/static/js/tableur/video.js");
                const sons = [{ debut: 0, fin: 2 }, { debut: 4, fin: 6 }, { debut: 6, fin: 8 }, { debut: 12, fin: 13 }];
                const bornes = (pause) => plages(sons, pause).map((p) => [p.debut, p.fin]);
                return [bornes(2), bornes(1), bornes(0), bornes(Infinity)];
            }"""
        ) == [[[0, 8], [12, 13]], [[0, 2], [4, 8], [12, 13]], [[0, 2], [4, 8], [12, 13]], [[0, 13]]]
        page.click("#video-ouvrir")
        page.check("#video-seules")
        page.wait_for_timeout(
            100
        )  # redessiné à l'image suivante ; la feuille neuve n'a aucune vidéo : l'écran vide le dit
        assert page.text_content("#video-vide").startswith("Aucune piste ne joue de vidéo.")
        page.uncheck("#video-seules")
        with page.expect_download(timeout=15000) as tele:
            page.click("#video-exporter")
            page.wait_for_timeout(300)
            assert page.text_content("#video-exporter") == "Annuler l'export"
            assert page.is_disabled("#video-format")
            assert page.text_content("#video-etat").startswith("Enregistrement :")
        nom = tele.value.suggested_filename
        assert nom.endswith((".mp4", ".webm"))
        tele.value.save_as(tmp_path / nom)
        assert (tmp_path / nom).stat().st_size > 1000
        page.wait_for_timeout(100)
        assert page.text_content("#video-etat").startswith(f"{nom} enregistré : 2 tours de boucle")
        assert not page.is_disabled("#video-format")
        # annuler : rien n'est téléchargé
        page.click("#video-exporter")
        page.wait_for_timeout(300)
        page.click("#video-exporter")
        assert page.text_content("#video-etat") == "Export annulé : rien n'a été enregistré."
        navigateur.close()
