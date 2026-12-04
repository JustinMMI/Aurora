// Veille / dernière alerte
// Un bandeau en haut de chaque page qui charge ce script (statut du signal + lien vers le rapport).
//
// Réglages sur la balise <script> :
//   data-api      : chemin vers rapports.php depuis la page
//   data-rapports : chemin vers missions.html depuis la page (le bandeau ouvre la fiche de l'alerte)
// Le texte vient de l'API : tant qu'une alerte est « confidentielle », seule la version censurée est envoyée.
// Une alerte rendue « publique » (fiche du rapport, avec le code) retire le bandeau.
(() => {
  const script = document.currentScript;
  const API = script?.dataset.api || "missions/rapports.php";
  const RAPPORTS = script?.dataset.rapports || "missions/missions.html";
  const ACTUALISATION = 60 * 1000; // on revérifie toutes les minutes

  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const bandeau = document.createElement("a");
  bandeau.className = "veille-bandeau";
  bandeau.href = RAPPORTS;
  bandeau.setAttribute("aria-live", "polite");
  const ancre = document.querySelector("[data-site-header]");
  if (ancre) ancre.before(bandeau); else document.body.prepend(bandeau);

  function etat(alerte) {
    if (!alerte) return { etat: "calme", niveau: "public", statut: "AUCUN SIGNAL ANORMAL · VEILLE ACTIVE" };
    const enCours = alerte.statut !== "Résolu";
    return {
      etat: enCours ? "alerte" : "stable",
      niveau: alerte.niveau === "public" ? "public" : "confidentiel",
      statut: enCours ? "SIGNAL ANORMAL DÉTECTÉ · ANALYSE EN COURS" : "SIGNAL STABILISÉ · SITUATION MAÎTRISÉE",
    };
  }

  function rendreBandeau(alerte) {
    const e = etat(alerte);
    // Une alerte rendue publique n'a plus sa place dans le bandeau : on le retire
    bandeau.hidden = !!alerte && e.niveau === "public";
    // Un clic ouvre directement la fiche de l'alerte
    bandeau.href = alerte ? RAPPORTS + "#" + encodeURIComponent(alerte.reference) : RAPPORTS;
    bandeau.dataset.etat = e.etat;
    bandeau.dataset.niveau = e.niveau;
    bandeau.innerHTML = `
      <span class="veille-pulse" aria-hidden="true"></span>
      <span class="mono vb-label">DERNIÈRE ALERTE</span>
      <span class="mono vb-statut">${e.statut}</span>
      ${alerte ? `<span class="vb-titre">${esc(alerte.titre)}</span>
      <span class="veille-badge mono">${e.niveau === "public" ? "PUBLIC" : "CONFIDENTIEL"}</span>` : ""}
      <span class="mono vb-voir" aria-hidden="true">→</span>`;
  }

  let dejaRendu = false;
  async function actualiser() {
    try {
      const rep = await fetch(API, { cache: "no-store" });
      if (!rep.ok) throw new Error(rep.status);
      const rapports = await rep.json();
      const alertes = (Array.isArray(rapports) ? rapports : []).filter((r) => r.alerte);
      alertes.sort((a, b) => new Date(b.date) - new Date(a.date));
      rendreBandeau(alertes[0]);
      dejaRendu = true;
    } catch {
      if (!dejaRendu) rendreBandeau(null);
    }
  }

  actualiser();
  setInterval(actualiser, ACTUALISATION);
  // La page des rapports prévient quand le niveau d'une alerte change
  addEventListener("veille:actualiser", actualiser);
})();
