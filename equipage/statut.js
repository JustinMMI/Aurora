(() => {
  const FICHIER = new URL("statut.json", document.currentScript.src);
  const ACTUALISATION = 60 * 1000;

  const STATUTS = {
    repos: { texte: "Au repos", couleur: "bleu" },
    mission: { texte: "En mission", couleur: "vert" },
    eva: { texte: "En sortie extravéhiculaire (EVA)", couleur: "orange" },
    communication: { texte: "En communication avec la Terre", couleur: "blanc" },
  };

  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  function formatDate(iso) {
    const [jour, heure] = String(iso).split("T");
    const [annee, mois, j] = jour.split("-");
    return `${j}/${mois}/${annee} à ${(heure || "").slice(0, 5)}`;
  }

  function carteHTML(a) {
    const s = STATUTS[a.statut] || { texte: a.statut, couleur: "blanc" };
    const mort = a.vie === "mort";
    return `
      <p class="statut-nom">${esc(a.nom)} <span>· ${esc(a.role)}</span></p>
      <p class="statut-badge ${s.couleur}">${esc(s.texte)}</p>
      <div class="statut-oscillo${mort ? " mort" : ""}">
        <header><span class="mono">SIGNE DE VIE</span><span class="mono">${mort ? "AUCUN SIGNAL" : "SIGNAL REÇU"}</span></header>
        <canvas aria-hidden="true"></canvas>
      </div>
      <p class="statut-heure mono">Dernier signe de vie : <time datetime="${esc(a.dernierSigneDeVie)}">${esc(formatDate(a.dernierSigneDeVie))}</time></p>
      ${a.message ? `<p class="statut-message">« ${esc(a.message)} »</p>` : ""}`;
  }

  function afficher(donnees) {
    const equipage = donnees.equipage || [];

    document.querySelectorAll("[data-statut-equipage]").forEach((liste) => {
      if (liste.children.length) return;
      equipage.forEach((a) => {
        const carte = document.createElement("article");
        carte.className = "statut-carte";
        carte.dataset.statutId = a.id;
        liste.appendChild(carte);
      });
    });

    equipage.forEach((a) => {
      document.querySelectorAll(`[data-statut-id="${a.id}"]`).forEach((carte) => {
        carte.innerHTML = carteHTML(a);
      });
    });

    document.querySelectorAll("[data-statut-maj]").forEach((el) => {
      el.textContent = formatDate(donnees.miseAJour);
    });
  }

  async function charger() {
    try {
      const reponse = await fetch(FICHIER, { cache: "no-store" });
      if (!reponse.ok) throw new Error(reponse.status);
      afficher(await reponse.json());
    } catch (erreur) {
      console.error("Statut de l'équipage indisponible.", erreur);
    }
  }

  const immobile = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function dessiner(temps) {
    document.querySelectorAll(".statut-oscillo canvas").forEach((canvas, numero) => {
      const largeur = canvas.clientWidth;
      const hauteur = canvas.clientHeight;
      if (!largeur || !hauteur) return;
      if (canvas.width !== largeur || canvas.height !== hauteur) {
        canvas.width = largeur;
        canvas.height = hauteur;
      }

      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#02091e";
      ctx.fillRect(0, 0, largeur, hauteur);
      const mort = canvas.closest(".mort");
      ctx.strokeStyle = mort ? "#ff4d5a" : "#86fff6";
      ctx.lineWidth = 1.5;
      ctx.beginPath();

      const decalage = immobile ? 0 : temps / 20 + numero * 37;
      for (let x = 0; x <= largeur; x += 1) {
        const phase = ((x + decalage) % 140) / 140;
        const pic = Math.exp(-(((phase - 0.5) * 30) ** 2));
        const petitPic = 0.25 * Math.exp(-(((phase - 0.62) * 25) ** 2));
        const y = mort ? hauteur / 2 : hauteur / 2 - (pic + petitPic) * hauteur * 0.38;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });
    requestAnimationFrame(dessiner);
  }

  charger();
  setInterval(charger, ACTUALISATION);
  requestAnimationFrame(dessiner);
})();
