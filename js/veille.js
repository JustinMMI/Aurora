// Veille / dernière alerte
// Un bandeau en haut de chaque page qui charge ce script (statut du signal + lien vers le rapport).
//
// Réglages sur la balise <script> :
//   data-api      : chemin vers rapports.php depuis la page
//   data-rapports : chemin vers missions.html depuis la page (le bandeau ouvre la fiche de l'alerte)
// L'activation et l'alerte sélectionnée viennent de la base; le titre est censuré en mode confidentiel.
(() => {
  const script = document.currentScript;
  const API = script?.dataset.api || "missions/rapports.php";
  const API_BANDEAU = API + (API.includes("?") ? "&" : "?") + "action=bandeau";
  const RAPPORTS = script?.dataset.rapports || "missions/missions.html";
  const ACTUALISATION = 60 * 1000; // on revérifie toutes les minutes

  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const bandeau = document.createElement("a");
  bandeau.className = "veille-bandeau";
  bandeau.hidden = true;
  bandeau.href = RAPPORTS;
  bandeau.setAttribute("aria-live", "polite");
  const ancre = document.querySelector("[data-site-header]");
  if (ancre) ancre.before(bandeau); else document.body.prepend(bandeau);

  function etat() {
    return {
      etat: "alerte",
      statut: "SIGNAL ANORMAL DÉTECTÉ · ANALYSE EN COURS",
    };
  }

  function rendreBandeau(alerte) {
    if (!alerte) {
      bandeau.hidden = true;
      return;
    }
    const e = etat();
    // Un clic ouvre directement la fiche de l'alerte
    bandeau.href = RAPPORTS + "#" + encodeURIComponent(alerte.reference);
    bandeau.dataset.etat = e.etat;
    bandeau.hidden = false;
    bandeau.innerHTML = `
      <span class="veille-pulse" aria-hidden="true"></span>
      <span class="mono vb-label">DERNIÈRE ALERTE</span>
      <span class="mono vb-statut">${e.statut}</span>
      <span class="vb-titre">${esc(alerte.titre)}</span>
      <span class="mono vb-voir" aria-hidden="true">→</span>`;
  }

  let dejaRendu = false;
  async function actualiser() {
    try {
      const rep = await fetch(API_BANDEAU, { cache: "no-store" });
      if (!rep.ok) throw new Error(rep.status);
      const resultat = await rep.json();
      rendreBandeau(resultat.alerte);
      dejaRendu = true;
    } catch {
      if (!dejaRendu) bandeau.hidden = true;
    }
  }

  actualiser();
  setInterval(actualiser, ACTUALISATION);
  // La page des rapports demande une relecture du réglage en base après un changement.
  addEventListener("veille:actualiser", actualiser);
})();
