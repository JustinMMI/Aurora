
(() => {
  const html = document.documentElement;
  const CLE = "aurora-mode-degrade";
  const reduireAnimations = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // --- état initial (avant l'affichage de la page) ---
  const param = new URLSearchParams(location.search).get("degrade");
  let actif;
  if (param === "on" || param === "off") {
    actif = param === "on";
    try { localStorage.setItem(CLE, actif ? "on" : "off"); } catch {}
  } else {
    let memo = null;
    try { memo = localStorage.getItem(CLE); } catch {}
    actif = memo !== "off"; // activé par défaut
  }
  html.classList.toggle("mode-degrade", actif);

  // texture de bruit générée une seule fois
  const toile = document.createElement("canvas");
  toile.width = toile.height = 160;
  const c = toile.getContext("2d");
  const pixels = c.createImageData(160, 160);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const v = Math.random() * 255;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v;
    pixels.data[i + 3] = 255;
  }
  c.putImageData(pixels, 0, 0);
  html.style.setProperty("--bruit", `url(${toile.toDataURL()})`);

  let minuteries = [];

  document.addEventListener("DOMContentLoaded", () => {

      const bandeau = document.createElement("div");
    bandeau.className = "alerte-tempete";
    bandeau.setAttribute("role", "status");
    bandeau.innerHTML = `
      <div class="at-gauche">
        <span class="at-titre">ALERTE · TEMPÊTE SOLAIRE EN COURS</span>
        <span class="at-statut">LIAISON ODYSSEY IV : <b id="at-etat">DÉGRADÉE</b></span>
        <span class="at-signal">SIGNAL <span class="at-barres" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span> <b id="at-force">--%</b></span>
        <span class="at-paquets">PAQUETS PERDUS : <b id="at-pertes">--%</b></span>
      </div>
      <button class="at-bouton" type="button" id="at-retablir">Rétablir la liaison</button>`;
      
    document.body.prepend(bandeau);

    const dechirure = document.createElement("div");
    dechirure.className = "dechirure";
    dechirure.setAttribute("aria-hidden", "true");
    document.body.appendChild(dechirure);

    const relancer = document.createElement("button");
    relancer.className = "tempete-relancer";
    relancer.type = "button";
    relancer.textContent = "Tempête";
    document.body.appendChild(relancer);

    // le menu collant se place sous le bandeau
    const nav = document.querySelector(".nav");
    const caler = () => {
      if (nav) nav.style.top = html.classList.contains("mode-degrade") ? bandeau.offsetHeight + "px" : "";
    };
    new ResizeObserver(caler).observe(bandeau);

    // titres : on recopie le texte pour l'effet de dédoublement
    // (les titres avec retours à la ligne ou dégradé ont un effet de décalage RGB à la place)
    document.querySelectorAll("h1, main h2").forEach((t) => {
      if (t.children.length === 0) {
        t.classList.add("glitch");
        t.dataset.text = t.textContent.trim();
      } else {
        t.classList.add("glitch-ombre");
      }
    });

    let force = 24;
    function majSignal() {
      force = Math.min(42, Math.max(4, force + (Math.random() - 0.5) * 14));
      const perte = Math.round(100 - force * 1.6 - Math.random() * 8);
      const coupure = force < 9;
      const etat = document.getElementById("at-etat");
      etat.textContent = coupure ? "PERTE DE SIGNAL" : force < 20 ? "INSTABLE" : "DÉGRADÉE";
      etat.classList.toggle("perdu", coupure);
      document.getElementById("at-force").textContent = Math.round(force) + "%";
      document.getElementById("at-pertes").textContent = Math.max(0, perte) + "%";
      const allumees = Math.ceil(force / 20);
      bandeau.querySelectorAll(".at-barres i").forEach((b, i) => b.classList.toggle("on", i < allumees));
    }

    const GLYPHES = "█▓▒░#%&@$§¥Ø∆≠¤";
    const cibles = () =>
      [...document.querySelectorAll("main h1, main h2, main h3, .tag, .lead, .nav .menu a, .tile span, .mono")]
        .filter((el) => !el.closest(".alerte-tempete, input, textarea, select, dialog:not([open])"));

    function corrompre() {
      const liste = cibles().filter((el) => {
        const r = el.getBoundingClientRect();
        return r.bottom > 0 && r.top < innerHeight && !el.dataset.corrompu;
      });
      if (!liste.length) return;
      const el = liste[Math.floor(Math.random() * liste.length)];

      // on prend un morceau de texte de l'élément
      const marcheur = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => n.data.trim().length > 2 ? 1 : 3 });
      const noeud = marcheur.nextNode();
      if (!noeud) return;

      const original = noeud.data;
      const lettres = original.split("");
      const nb = 3 + Math.floor(Math.random() * 6);
      for (let k = 0; k < nb; k++) {
        const i = Math.floor(Math.random() * lettres.length);
        if (lettres[i].trim()) lettres[i] = GLYPHES[Math.floor(Math.random() * GLYPHES.length)];
      }
      const abime = lettres.join("");
      noeud.data = abime;
      el.dataset.corrompu = "1";
      el.classList.add("corrompu");

      setTimeout(() => {
        // on ne remet l'original que si un autre script n'a pas changé le texte entre-temps
        if (noeud.data === abime) noeud.data = original;
        el.classList.remove("corrompu");
        delete el.dataset.corrompu;
      }, 150 + Math.random() * 250);
    }

    // ---------- Secousse d'écran ----------
    function secousse() {
      const coup = () => {
        dechirure.style.top = Math.random() * 90 + "vh";
        html.classList.add("secousse");
        setTimeout(() => html.classList.remove("secousse"), 80 + Math.random() * 140);
      };
      coup();
      if (Math.random() < 0.6) setTimeout(coup, 260 + Math.random() * 200); // second à-coup
      if (Math.random() < 0.3) {
        // micro-coupure du signal
        setTimeout(() => {
          html.classList.add("coupure");
          setTimeout(() => html.classList.remove("coupure"), 70 + Math.random() * 90);
        }, 120);
      }
    }

    // ---------- Boucles ----------
    function demarrer() {
      arreter();
      majSignal();
      minuteries.push(setInterval(majSignal, 250));
      if (!reduireAnimations) {
        const boucleCorruption = () => {
          corrompre();
          if (Math.random() < 0.5) corrompre(); // parfois deux éléments à la fois
          minuteries.push(setTimeout(boucleCorruption, 250 + Math.random() * 450));
        };
        const boucleSecousse = () => {
          secousse();
          minuteries.push(setTimeout(boucleSecousse, 1500 + Math.random() * 3000));
        };
        minuteries.push(setTimeout(boucleCorruption, 800));
        minuteries.push(setTimeout(boucleSecousse, 2500));
      }
    }
    function arreter() {
      minuteries.forEach((m) => { clearTimeout(m); clearInterval(m); });
      minuteries = [];
      html.classList.remove("secousse", "coupure");
    }

    // ---------- Activer / désactiver ----------
    function appliquer(etat) {
      html.classList.toggle("mode-degrade", etat);
      try { localStorage.setItem(CLE, etat ? "on" : "off"); } catch {}
      etat ? demarrer() : arreter();
      caler();
    }

    document.getElementById("at-retablir").addEventListener("click", () => appliquer(false));
    relancer.addEventListener("click", () => appliquer(true));

    window.ModeDegrade = { activer: () => appliquer(true), desactiver: () => appliquer(false) };

    if (html.classList.contains("mode-degrade")) demarrer();
    caler();
  });
})();
