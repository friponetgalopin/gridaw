"""La page entière, pilotée au clavier et à la souris comme une vraie personne (STACK.md §10)."""

from playwright.sync_api import sync_playwright

from app.tasks import _browser, _server


def test_accueil_decaler_une_case_fusionnee_et_subdivisions():
    with _server() as url, sync_playwright() as p:
        navigateur = _browser(p)
        page = navigateur.new_page()
        page.goto(url + "/")
        # première visite : l'accueil s'ouvre ; Échap le ferme, sur une feuille vide (mode libre)
        assert page.locator("#accueil").is_visible()
        page.keyboard.press("Escape")
        assert not page.locator("#accueil").is_visible()
        # une case fusionnée sur deux colonnes, décalée deux fois : le curseur reste dessus
        for touche in ["Alt+ArrowUp", "Shift+ArrowRight", "Alt+f", "Alt+ArrowRight", "Alt+ArrowRight"]:
            page.keyboard.press(touche)
        page.wait_for_timeout(100)  # l'adresse se met à jour à l'image suivante
        assert page.text_content("#adresse") == "Piste 1!onde 3"  # la case des colonnes 3 et 4
        # subdivisions : un nombre libre de colonnes par temps
        page.fill("#temps", "6")
        page.keyboard.press("Enter")
        assert page.text_content("#message") == "6 colonnes par temps."
        page.wait_for_timeout(100)
        assert page.locator(".col.temps").count() == 3  # colonnes 1, 7, 13 sur 16
        navigateur.close()
