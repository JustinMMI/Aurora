// Veille / dernière alerte : bandeau qui affiche l'état du signal le plus récent.
// Réutilisable sur n'importe quelle page :
//   <section class="veille" data-veille data-api="missions/rapports.php" data-lien="missions/missions.html"></section>
// Le texte vient de l'API : tant que l'alerte est « confidentielle », seule la version censurée est envoyée.
// Passer l'alerte en « public » (fiche du rapport, avec le code) suffit à mettre le bandeau à jour.
(() => {
  const el = document.querySelector("[data-veille]");
  if (!el) return;

  const API = el.dataset.api || "missions/rapports.php";
  const LIEN = el.dataset.lien || "missions/missions.html";
  const ACTUALISATION = 60 * 1000; // on revérifie toutes les minutes

  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const quand = (iso) => {
    const d = new Date(iso);
    return isNaN(d) ? "—" : d.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
  };
  const court = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t);

  // Barres de l'onde du signal (animées en CSS)
  const onde = Array.from({ length: 28 }, (_, i) => `<span style="--i:${i}"></span>`).join("");

  function rendre(alerte) {
    // Pas d'alerte : veille calme
    if (!alerte) {
      el.dataset.etat = "calme";
      el.dataset.niveau = "public";
      el.innerHTML = `
        <div class="veille-head">
          <span class="veille-pulse" aria-hidden="true"></span>
          <p class="mono veille-label">VEILLE CCA // DERNIÈRE ALERTE</p>
        </div>
        <div class="veille-body">
          <div class="veille-info">
            <p class="mono veille-statut">AUCUN SIGNAL ANORMAL · VEILLE ACTIVE</p>
            <p class="veille-texte">Les antennes du CCA surveillent en continu les transmissions de l'Odyssey IV.</p>
          </div>
          <div class="veille-onde" aria-hidden="true">${onde}</div>
        </div>`;
      return;
    }

    const enCours = alerte.statut !== "Résolu";
    const confidentiel = alerte.niveau !== "public";
    el.dataset.etat = enCours ? "alerte" : "stable";
    el.dataset.niveau = confidentiel ? "confidentiel" : "public";

    const majs = (alerte.historique || []).slice().reverse().slice(0, 4);
    const texte = confidentiel
      ? "Informations classifiées. Le CCA communiquera dès la levée de la confidentialité."
      : court(alerte.description || "", 280);

    el.innerHTML = `
      <div class="veille-head">
        <span class="veille-pulse" aria-hidden="true"></span>
        <p class="mono veille-label">VEILLE CCA // DERNIÈRE ALERTE</p>
        <span class="veille-badge mono">${confidentiel ? "CONFIDENTIEL" : "PUBLIC"}</span>
      </div>
      <div class="veille-body">
        <div class="veille-info">
          <p class="mono veille-statut">${enCours ? "SIGNAL ANORMAL DÉTECTÉ · ANALYSE EN COURS" : "SIGNAL STABILISÉ · SITUATION MAÎTRISÉE"}</p>
          <h2 class="veille-titre">${esc(alerte.titre)}</h2>
          <p class="veille-texte">${esc(texte)}</p>
          <p class="mono veille-meta">${esc(alerte.reference)} · DÉTECTÉ LE ${quand(alerte.date)}</p>
          <div class="veille-onde" aria-hidden="true">${onde}</div>
        </div>
        <div class="veille-majs">
          <h3 class="mono">Mises à jour</h3>
          <ol>
            ${majs.map((h) => `<li><span class="mono">${quand(h.date)}</span>${esc(h.note)}</li>`).join("")}
            ${enCours ? `<li class="a-venir"><span class="mono">À VENIR</span>Prochaine mise à jour en attente de confirmation…</li>` : ""}
          </ol>
          <a class="btn btn-sm btn-ghost" href="${esc(LIEN)}">Voir les rapports</a>
        </div>
      </div>`;
  }

  async function actualiser() {
    try {
      const rep = await fetch(API, { cache: "no-store" });
      if (!rep.ok) throw new Error(rep.status);
      const rapports = await rep.json();
      const alertes = (Array.isArray(rapports) ? rapports : []).filter((r) => r.alerte);
      alertes.sort((a, b) => new Date(b.date) - new Date(a.date));
      rendre(alertes[0]);
    } catch {
      if (!el.dataset.etat) rendre(null);
    }
  }

  actualiser();
  setInterval(actualiser, ACTUALISATION);
})();
