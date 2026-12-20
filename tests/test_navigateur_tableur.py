"""Logique de la feuille (modules JS sans DOM), vérifiée dans un vrai navigateur (STACK.md §10)."""

import pytest
from playwright.sync_api import sync_playwright

from app.tasks import _browser, _server


@pytest.fixture(scope="module")
def page():
    with _server() as url, sync_playwright() as p:
        navigateur = _browser(p)
        page = navigateur.new_page()
        page.goto(url + "/healthz")  # même origine que /static
        yield page
        navigateur.close()


MODULES = """
    const m = await import("/static/js/tableur/modele.js");
    const c = await import("/static/js/tableur/courbes.js");
    const s = await import("/static/js/tableur/partage.js");
    const e = await import("/static/js/tableur/exemple.js");
    const gr = await import("/static/js/tableur/groupes.js");
"""


def js(page, corps):
    """Exécute corps avec m (modele), c (courbes), s (partage), e (exemple) ; renvoie son return."""
    return page.evaluate(f"async () => {{ {MODULES} {corps} }}")


def test_notes(page):
    assert js(page, 'return ["A4", "c#4", "Eb3", "sol2", "do0", "H3", "C9", "A"].map(m.lireNote)') == [
        69,
        61,
        51,
        43,
        12,
        None,
        None,
        None,
    ]
    assert js(page, "return [m.nomNote(69), m.nomNote(61), m.nomNote(12)]") == ["A4", "C#4", "C0"]


def test_valeurs_bornees_et_messages(page):
    assert js(page, 'return m.lireValeur("volume", "140").v') == 100
    assert "n'est pas un nombre" in js(page, 'return m.lireValeur("volume", "fort").erreur')
    assert js(page, 'return m.lireValeur("onde", "noise").v') == "bru"


def test_couper_garde_chaque_partie_a_sa_place(page):
    cases = js(
        page,
        """const l = { cases: [{ l: 2, p: [{ v: 100, w: 1 }, { v: 0, w: 1 }] }, m.caseVide(2)] };
        m.couper(l, 1);
        return l.cases.map((k) => [k.l, k.p.map((x) => x.v)]);""",
    )
    assert cases == [[1, [100]], [1, [0]], [2, [None]]]


def test_fusion_et_defusion(page):
    res = js(
        page,
        """const l = m.ligneVide(4, "note");
        l.cases[0].p[0].v = 45; l.cases[2].p[0].v = 47;
        m.fusionner(l, 0, 4);
        const fusion = [l.cases.length, l.cases[0].l, l.cases[0].p.map((x) => x.v)];
        m.defusionner(l, 0);
        return [fusion, l.cases.map((k) => k.p[0].v)];""",
    )
    assert res == [[1, 4, [45, 47]], [45, 45, 47, 47]]


def test_split_puis_fusion_garde_les_durees(page):
    res = js(
        page,
        """const l = m.ligneVide(4, "note");
        l.cases[0].p[0].v = 48; m.splitter(l, 0, 0); l.cases[0].p[1].v = 24;
        const bords = () => m.fentes(l).map((f) => [f.debut, f.fin, f.v]);
        const avant = bords();
        m.fusionner(l, 0, 2);
        const fusion = bords();
        m.defusionner(l, 0);
        return [avant, fusion, bords()];""",
    )
    avant, fusion, retour = res
    assert avant[:2] == [[0, 0.5, 48], [0.5, 1, 24]]
    assert fusion == [[0, 0.5, 48], [0.5, 2, 24], [2, 3, None], [3, 4, None]]
    assert retour[:3] == [[0, 0.5, 48], [0.5, 1, 24], [1, 2, 24]]


def test_split_limite(page):
    assert js(page, 'const l = m.ligneVide(1, "note"); let n = 0; while (m.splitter(l, 0, 0)) n++; return n') == 7


def test_une_partie_glisse_deux_parties_sautent(page):
    res = js(
        page,
        """const p = m.nouveauProjet(); const k = p.pistes[0];
        m.ajouterParam(p, k, "volume");
        k.lignes.onde.cases[0] = { l: 2, p: [{ v: "sin", w: 1 }] };
        k.lignes.onde.cases.splice(1, 1);
        k.lignes.volume.cases[0] = { l: 1, p: [{ v: [100, 30, 0], w: 1 }] };
        const son = m.sons(k)[0];
        const f = c.evaluateur(k, "volume", son);
        k.lignes.volume.cases[0] = { l: 1, p: [{ v: 100, w: 0.5 }, { v: 0, w: 0.5 }] };
        const g = c.evaluateur(k, "volume", son);
        return [f(0), f(0.5), f(0.75), f(1), f(1.5), g(0.4), g(0.6)];""",
    )
    # la pente va du début à la fin de sa partie, puis la valeur tient ; deux parties sautent
    assert res == [100, 30, 15, 0, 0, 100, 0]


def test_plusieurs_valeurs_dans_une_case(page):
    res = js(
        page,
        """return [m.lireValeur("volume", "100 30  0").v, m.lireValeur("note", "B3 G1").v,
        "erreur" in m.lireValeur("onde", "sine saw"), "erreur" in m.lireValeur("volume", "100 fort"),
        m.texteValeur("note", [59, 31])];""",
    )
    assert res == [[100, 30, 0], [59, 31], True, True, "B3 G1"]


def test_couper_une_pente_ne_change_pas_le_son(page):
    res = js(
        page,
        """const l = { cases: [{ l: 2, p: [{ v: [100, 0], w: 1 }] }, m.caseVide(2)] };
        m.couper(l, 1);
        const coupe = l.cases.slice(0, 2).map((k) => k.p[0].v);
        const sp = { cases: [{ l: 1, p: [{ v: [100, 30, 0], w: 1 }] }] };
        m.splitter(sp, 0, 0);
        const f = { cases: [{ l: 1, p: [{ v: [100, 0], w: 1 }] }, m.caseVide(1)] };
        m.fusionner(f, 0, 2);
        return [coupe, sp.cases[0].p.map((x) => x.v), f.cases[0].p.map((x) => x.v)];""",
    )
    assert res == [[[100, 50], [50, 0]], [[100, 30], [30, 0]], [[100, 0], 0]]


def test_ancien_lien_glisse_devient_une_pente(page):
    res = js(
        page,
        """const p = m.nouveauProjet(); const k = p.pistes[0];
        m.ajouterParam(p, k, "volume"); m.ajouterParam(p, k, "note");
        const deux = (a, b) => ({ l: 1, p: [{ v: a, w: 0.5 }, { v: b, w: 0.5 }] });
        k.lignes.volume = { mode: "glisse", cases: [deux(100, 0), ...k.lignes.volume.cases.slice(1)] };
        k.lignes.note = { mode: "escalier", cases: [deux(48, 24), ...k.lignes.note.cases.slice(1)] };
        const v = s.valider({ ...p, v: 4 }).pistes[0].lignes;
        return [v.volume.cases[0].p.map((x) => x.v), v.note.cases[0].p.map((x) => x.v), "mode" in v.volume];""",
    )
    assert res == [[[100, 0]], [48, 24], False]


def test_valeur_neutre_sans_ligne(page):
    res = js(
        page,
        """const p = m.nouveauProjet(); const k = p.pistes[0];
        k.lignes.onde.cases[0].p[0].v = "sin";
        return c.evaluateur(k, "filtre", m.sons(k)[0])(0.5);""",
    )
    assert res == 100


def test_lien_de_partage_aller_retour(page):
    res = js(
        page,
        """const p = await e.boucleExemple();
        const lien = await s.encoder(p);
        const relu = await s.decoder(lien);
        return [JSON.stringify(relu) === JSON.stringify(s.valider(p)), lien.length < 3000];""",
    )
    assert res == [True, True]


def test_ternaire_et_colonnes_libres(page):
    res = js(
        page,
        """const p = m.nouveauProjet();
        m.changerLongueur(p, 12); p.temps = 3;
        const relu = s.valider(JSON.parse(JSON.stringify(p)));
        const ancien = s.valider({ ...JSON.parse(JSON.stringify(p)), temps: undefined });
        return [relu.pas, relu.temps, ancien.temps, relu.pistes[0].lignes.onde.cases.length];""",
    )
    assert res == [12, 3, 4, 12]


def test_lien_refuse_les_donnees_incoherentes(page):
    erreurs = js(
        page,
        """const bon = s.valider(await e.boucleExemple());
        const essais = [
          (p) => (p.pas = 17),
          (p) => (p.pas = 513),
          (p) => (p.pistes[5].lignes.note.cases[0].l = 5),
          (p) => (p.pistes[5].lignes.note.cases[0].p[0].v = 500),
          (p) => (p.pistes[1].lignes.onde.cases[0].p[0].v = "<img>"),
          (p) => (p.pistes = "x"),
        ];
        return essais.map((f) => {
          const p = structuredClone(bon); f(p);
          try { s.valider(p); return false; } catch { return true; }
        });""",
    )
    assert erreurs == [True] * 6
    nom = 'const p = await e.boucleExemple(); p.pistes[0].nom = "x".repeat(99); return s.valider(p).pistes[0].nom'
    assert len(js(page, nom)) == 24


def test_groupe_membres_et_lien(page):
    res = js(
        page,
        """const p = await e.boucleExemple();
        const g = p.pistes[0];
        const noms = gr.membresDe(p, g).map((x) => x.nom);
        const dans = [1, 5].map((i) => gr.groupeDe(p, p.pistes[i])?.nom ?? null);
        const relu = s.valider(JSON.parse(JSON.stringify(p)));
        const refus = [
          (q) => (q.pistes[0].membres = 7),
          (q) => q.pistes.splice(2, 0, { ...q.pistes[0], membres: 4 }),
        ].map((f) => {
          const q = JSON.parse(JSON.stringify(p)); f(q);
          try { s.valider(q); return false; } catch { return true; }
        });
        // un lien v1 : le groupe venait après ses pistes
        // (il n'avait pas de samples : ses ondes sont des sine)
        const v1 = JSON.parse(JSON.stringify(p)); v1.v = 1; v1.samples = [];
        for (const k of v1.pistes.flatMap((x) => x.lignes.onde?.cases ?? [])) for (const y of k.p) if (y.v) y.v = "sin";
        v1.pistes.splice(4, 0, v1.pistes.shift());
        const ancien = s.valider(v1).pistes.map((x) => x.nom);
        const tete = (x) => x.param === m.ligneTete(x.piste);
        const branches = gr.arbre(p).map((x) => x.branche + (tete(x) ? x.piste.nom : x.param));
        return [noms, dans, relu.pistes[0].membres, relu.pistes[0].params, refus,
          m.sons(g).map((x) => [x.debut, x.fin]), ancien, branches.slice(0, 7)];""",
    )
    noms, dans, membres, params, refus, sons, ancien, branches = res
    assert noms == ["Kick", "Snare", "Rim", "Hat"]
    assert dans == ["Drums", None]
    assert membres == 4 and params == ["crush", "reverb", "echo"]
    assert refus == [True, True]
    assert sons == [[0, 32]]
    assert ancien == ["Drums", "Kick", "Snare", "Rim", "Hat", "Bass", "Arp"]
    assert branches == [
        "Drums",
        "├─ Kick",
        "├─ Snare",
        "│  └─ distorsion",
        "├─ Rim",
        "├─ Hat",
        "│  └─ volume",
    ]


def test_groupes_de_groupes(page):
    res = js(
        page,
        """const pi = await import("/static/js/tableur/pistes.js");
        const sel = await import("/static/js/tableur/selection.js");
        const p = await e.boucleExemple();
        const lignes = (...ips) => sel.rangs(p).filter((x) => ips.includes(x.ip));
        // Drums (tête) et Bass : groupés ensemble, au niveau de la feuille
        pi.grouper(p, lignes(0, 5));
        const tout = p.pistes[0];
        const tete = (x) => x.param === m.ligneTete(x.piste);
        const branches = gr.arbre(p).map((x) => x.branche + (tete(x) ? x.piste.nom : x.param));
        // Kick et Snare, à l'intérieur de Drums
        pi.grouper(p, lignes(2, 3));
        const noms = p.pistes.map((x) => `${x.nom}${x.membres ? ":" + x.membres : ""}`);
        const kick = p.pistes.find((x) => x.nom === "Kick");
        const relu = s.valider(JSON.parse(JSON.stringify(p))).pistes.map((x) => x.membres ?? "-");
        // supprimer Kick puis Snare vide le petit groupe, qui disparaît
        pi.supprimerPiste(p, kick);
        pi.supprimerPiste(p, p.pistes.find((x) => x.nom === "Snare"));
        const apres = p.pistes.map((x) => `${x.nom}${x.membres ? ":" + x.membres : ""}`);
        return [tout.nom, branches.slice(0, 9), noms, relu, apres];""",
    )
    tout, branches, noms, relu, apres = res
    assert tout == "Groupe 2"
    assert branches == [
        "Groupe 2",
        "├─ Drums",
        "│  ├─ Kick",
        "│  ├─ Snare",
        "│  │  └─ distorsion",
        "│  ├─ Rim",
        "│  ├─ Hat",
        "│  │  └─ volume",
        "│  ├─ crush",
    ]
    assert noms == ["Groupe 2:7", "Drums:5", "Groupe 3:2", "Kick", "Snare", "Rim", "Hat", "Bass", "Arp"]
    assert relu == [7, 5, 2, "-", "-", "-", "-", "-", "-"]
    assert apres == ["Groupe 2:4", "Drums:2", "Rim", "Hat", "Bass", "Arp"]


def test_sample_se_joue_comme_un_enregistrement(page):
    """La snare samplée (colonnes 1 à 8) rejouée sur 8 colonnes : en C3 elle tombe en colonne 5, en C4 deux fois
    plus tôt ; sur 2 colonnes, le sample est coupé avant elle."""
    res = page.evaluate(
        """async () => {
            const m = await import("/static/js/tableur/modele.js");
            const a = await import("/static/js/tableur/audio.js");
            const e = await import("/static/js/tableur/exemple.js");
            const sp = await import("/static/js/tableur/samples.js");
            const s = await import("/static/js/tableur/partage.js");
            const p = await e.boucleExemple();
            const snare = p.pistes.find((x) => x.nom === "Snare");
            const message = sp.sampler(p, [{ piste: snare }], 0, 8);
            const posee = p.pistes.at(-1);
            await sp.preparer(p);
            const rendu = async (q) => {
              const pas = a.dureePas(q);
              const ctx = new OfflineAudioContext(2, Math.ceil(pas * q.pas * 44100), 44100);
              const g = a.construireGraphe(ctx, q);
              a.reglerPistes(g, q);
              for (let c = 0; c < q.pas; c++) a.jouerColonne(g, q, c, c * pas);
              return (await ctx.startRendering()).getChannelData(0);
            };
            const lecture = async (note, l) => {
              const q = structuredClone(p);
              const k = m.nouvellePiste(q, "Échantillon");
              for (const x of ["note", "volume"]) m.ajouterParam(q, k, x);
              for (const [param, v] of [["note", note], ["onde", posee.nom], ["volume", 100]]) {
                k.lignes[param].cases.splice(0, l, { l, p: [{ v, w: 1 }] });
              }
              q.pistes = [k]; // seule
              const d = await rendu(q);
              let max = 0, quand = 0;
              for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > max) [max, quand] = [Math.abs(d[i]), i / 44100];
              return [Math.round(quand * 100) / 100, max];
            };
            const c3 = await lecture(48, 8);
            const c4 = await lecture(60, 8);
            const court = await lecture(48, 2);
            const q = JSON.parse(JSON.stringify(p));
            q.samples[0].source.pistes[1].lignes.onde.cases[0].p[0].v = "S1"; // un sample qui se jouerait lui-même
            let refus = "";
            try { s.valider(q); } catch (err) { refus = err.message; }
            return { message, posee: [posee.nom, posee.lignes.onde.cases[0]],
              c3: c3[0], c4: c4[0], fort: c3[1], court: court[1],
              relu: s.valider(JSON.parse(JSON.stringify(p))).samples.map((x) => x.nom), refus };
        }"""
    )
    assert res["message"].startswith("S5 enregistré : 1,09 s, posé sur une nouvelle piste")
    assert res["posee"] == ["S5", {"l": 8, "p": [{"v": "S5", "w": 1}]}]
    # crête ramenée à celle d'une onde : à volume 100, aussi fort qu'un sinus (0,38 × gain de piste 0,64)
    assert abs(res["c3"] - 0.54) <= 0.06 and abs(res["c4"] - 0.27) <= 0.04 and res["fort"] > 0.2
    assert res["court"] < 0.001
    assert res["relu"] == ["S1", "S2", "S3", "S4", "S5"] and "onde S1" in res["refus"]


def test_note_facultative(page):
    res = js(
        page,
        """const pi = await import("/static/js/tableur/pistes.js");
        const bornes = (x) => m.sons(x).map((son) => `${son.debut}-${son.fin}`).join(" ");
        const p = await e.boucleExemple();
        const ch = p.pistes.find((x) => x.nom === "Bass");
        const avant = bornes(ch);
        const message = pi.supprimerParam(ch, "note");
        const neutre = c.evaluateur(ch, "note", m.sons(ch)[0])(2.5);
        // un lien d'avant la v4 : la note découpait les sons, l'onde n'était posée qu'en colonne 1
        const v3 = JSON.parse(JSON.stringify(await e.boucleExemple()));
        v3.v = 3;
        v3.pistes.find((x) => x.nom === "Bass").lignes.onde.cases = [
          { l: 1, p: [{ v: "sci", w: 1 }] }, { l: 31, p: [{ v: null, w: 1 }] }];
        const basse = s.valider(v3).pistes.find((x) => x.nom === "Bass");
        const ondes = basse.lignes.onde.cases.filter((k) => !m.estVide(k)).map((k) => k.p[0].v);
        return [avant === bornes(ch), message, neutre, gr.arbre(p).find((x) => x.piste === ch).param,
          bornes(basse), ondes, pi.supprimerParam(ch, "onde")];""",
    )
    assert res[0] and "jouent en C3" in res[1] and res[2] == 48 and res[3] == "onde"
    assert res[4] == "0-4 10-14 26-30"
    assert res[5] == ["sci", "tri", "tri"] and "obligatoire" in res[6]


def test_decaler_dupliquer_et_onde_au_clavier(page):
    """Alt+→ décale les colonnes sélectionnées (contenu écrasé à l'arrivée, vide au départ) ; Alt+↑ sur une case
    d'onde vide y pose un son ; Alt+↑ sur une onde passe à la suivante."""
    res = js(
        page,
        """const ed = await import("/static/js/tableur/edition.js");
        const sel = await import("/static/js/tableur/selection.js");
        const p = m.nouveauProjet();
        const rs = sel.rangs(p);
        const pos = (r, t) => ({ r, t: t + 0.5 });
        const x = (r, t0, t1 = t0) => ({ projet: p, rs, sel: sel.selection(rs, pos(r, t0), pos(r, t1)) });
        const onde = () => m.fentes(p.pistes[0].lignes.onde).map((f) => f.v ?? "-").join(" ");
        ed.incrementer(x(0, 0), 1, false);
        const pose = onde();
        const decale = ed.decaler(x(0, 0, 1), 1);
        const apres = onde();
        const bord = ed.decaler(x(0, 15), 1);
        ed.incrementer(x(0, 1), 1, false);
        const fin = onde();
        const dup = [ed.dupliquer(x(0, 0, 3)), ed.dupliquer(x(0, 10, 13)), ed.dupliquer(x(0, 12, 15))];
        return [pose, decale, apres, bord, fin, dup, onde()];""",
    )
    pose, decale, apres, bord, fin, dup, duplique = res
    assert pose.split()[:3] == ["tri", "-", "-"]
    assert decale == "Décalé d'une colonne vers la droite."
    assert apres.split()[:3] == ["-", "tri", "-"]
    assert bord == "Déjà contre la dernière colonne."
    assert fin.split()[:3] == ["-", "car", "-"]
    # Alt+D : les colonnes 1 à 4 recopiées en 5 à 8 ; 11 à 14 coupées au bord ; rien après la dernière colonne
    assert dup == [
        "Dupliqué vers la droite.",
        "Dupliqué vers la droite, coupé au bord de la feuille.",
        "Déjà contre la dernière colonne : rien à droite où dupliquer.",
    ]
    assert duplique.split()[4:8] == ["-", "car", "-", "-"]


def test_sample_au_meme_volume_que_la_selection(page):
    """Un sine samplé, rejoué à volume neutre (50) sur sa nouvelle piste, sort au même niveau que l'original."""
    res = page.evaluate(
        """async () => {
            const m = await import("/static/js/tableur/modele.js");
            const a = await import("/static/js/tableur/audio.js");
            const sp = await import("/static/js/tableur/samples.js");
            const p = m.nouveauProjet();
            const k = p.pistes[0];
            k.lignes.onde.cases.splice(0, 2, { l: 2, p: [{ v: "sin", w: 1 }] });
            sp.sampler(p, [{ piste: k }], 0, 4);
            await sp.preparer(p);
            const niveau = async (pistes) => {
              const q = { ...structuredClone(p), pistes };
              const pas = a.dureePas(q);
              const ctx = new OfflineAudioContext(2, Math.ceil(4 * pas * 44100), 44100);
              const g = a.construireGraphe(ctx, q);
              a.reglerPistes(g, q);
              for (let c = 0; c < 4; c++) a.jouerColonne(g, q, c, c * pas);
              const d = (await ctx.startRendering()).getChannelData(0);
              return Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length);
            };
            return [await niveau([p.pistes[0]]), await niveau([p.pistes[1]]), p.pistes[1].nom];
        }"""
    )
    original, sample, nom = res
    assert nom == "S1" and original > 0.01
    assert abs(sample / original - 1) < 0.03
