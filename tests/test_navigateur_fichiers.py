"""Importer un son, l'emporter dans un .gdw et le rouvrir dans un navigateur qui ne l'a jamais vu."""

import io
import json
import math
import struct
import wave

from playwright.sync_api import sync_playwright

from app.tasks import _browser, _server


def _wav(secondes=0.5):
    tampon = io.BytesIO()
    with wave.open(tampon, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(44100)
        n = int(44100 * secondes)
        w.writeframes(b"".join(struct.pack("<h", int(12000 * math.sin(i / 20))) for i in range(n)))
    return tampon.getvalue()


def test_importer_enregistrer_ouvrir(tmp_path):
    with _server() as url, sync_playwright() as p:
        navigateur = _browser(p)
        page = navigateur.new_page(accept_downloads=True)
        page.goto(url + "/")
        page.keyboard.press("Escape")
        page.set_input_files("#fichier-son", files=[{"name": "faux.mp3", "mimeType": "audio/mpeg", "buffer": b"rien"}])
        page.wait_for_timeout(200)
        assert "ne se lit pas comme un son" in page.text_content("#message")
        page.set_input_files("#fichier-son", files=[{"name": "bip.wav", "mimeType": "audio/wav", "buffer": _wav()}])
        page.wait_for_timeout(200)
        # 0,5 s à 112 battements par minute, 4 colonnes par temps : 4 colonnes
        assert page.text_content("#message").startswith("S1 importé : bip.wav, 0,50 s")
        assert page.text_content("#adresse") == "bip!onde 1"  # la case fusionnée des colonnes 1 à 4
        # toute la boucle samplée : le lien reste valide (la dernière case n'est plus perdue)
        page.keyboard.press("Control+a")
        page.keyboard.press("Alt+a")
        page.wait_for_timeout(300)
        with page.expect_download() as tele:
            page.keyboard.press("Control+s")
        chemin = tmp_path / "boucle.gdw"
        tele.value.save_as(chemin)
        gdw = json.loads(chemin.read_text())
        assert [s.get("fichier") for s in gdw["projet"]["samples"]] == ["bip.wav", None]
        assert sorted(v["type"] for v in gdw["sons"].values()) == ["audio/wav", "audio/wav"]

        # un navigateur vierge : le lien seul n'a pas le son importé ; le .gdw l'apporte
        autre = navigateur.new_context().new_page()
        autre.goto(page.url)
        autre.wait_for_timeout(500)
        assert "absents de ce navigateur : S1 (bip.wav)" in autre.text_content("#message")
        autre.set_input_files("#fichier-gdw", str(chemin))
        autre.wait_for_timeout(500)
        assert autre.text_content("#message").startswith("boucle.gdw ouvert.")
        durees = autre.evaluate(
            """async () => {
                const a = await import("/static/js/tableur/audio.js");
                const { app } = await import("/static/js/tableur/main.js");
                return app.projet.samples.map((s) => Math.round((a.tampons.get(s.cle)?.duration ?? 0) * 100));
            }"""
        )
        assert durees[0] == 50 and durees[1] > 0
        navigateur.close()
